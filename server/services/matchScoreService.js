// server/services/matchScoreService.js
//
// Reads and writes a user's personal score adjustments, and resolves which
// baseline matrix/colour palettes a user is on. Storage is sparse: a
// MatchScore document only exists for a subtype pair once the user has
// built, claimed or favourited an outfit containing it, or marked it as a
// mismatch. A pair's score is always baseline + learned part (see
// outfitScoreService.js), so the baseline matrix stays the single source
// of truth.
//
// Adjustments only ever change scores. They are never stored for a pair
// that can't be matched, and compatibility never reads them.

const { MatchScore, Preferences } = require("../models/AllModels.js");
const { matchScoreBaseline } = require("../constants/matchScoreBaseline.js");
const { LEARNING_DELTAS, MIN_PAIR_SCORE } = require("../constants/scoring.js");
const { canonicalPairKey, pairKey, isCompatible } = require("./matrixService.js");
const { clampAdjustment } = require("./outfitScoreService.js");
const { DEFAULT_SEASONALITY } = require("../constants/seasonality.js");
const { DEFAULT_TRENDS_LEVEL } = require("../constants/trends.js");

const DEFAULT_GENDER = "unisex";

// Single source for every Preferences-derived matching setting (gender,
// colour level, pattern level, temperature, favourite colour families,
// seasonality, trends) - one Preferences fetch per call, reused by
// every caller that needs any of these, rather than each resolving its own.
async function getUserMatchingPreferences(userId) {
  const preferences = await Preferences.findOne({ userId });

  const gender = preferences?.gender || DEFAULT_GENDER;
  const colour = preferences?.colour || null;
  const pattern = preferences?.pattern || null;
  const temperature = preferences?.temperature || null;
  const favouriteColourFamilies = preferences?.favouriteColourFamilies || [];
  const seasonality = preferences?.seasonality || DEFAULT_SEASONALITY;
  const trends = preferences?.trends || DEFAULT_TRENDS_LEVEL;
  // High-low mixing (constants/highLow.js); null = the default level.
  const formalityMixing = preferences?.formalityMixing || null;

  return { gender, colour, pattern, temperature, favouriteColourFamilies, seasonality, trends, formalityMixing };
}

function getBaselineMatrix(gender) {
  return matchScoreBaseline[gender] || matchScoreBaseline[DEFAULT_GENDER];
}

async function getBaselineMatrixForUser(userId) {
  const { gender } = await getUserMatchingPreferences(userId);
  return getBaselineMatrix(gender);
}

async function loadUserAdjustments(userId) {
  const docs = await MatchScore.find({ userId });

  const adjustments = new Map();

  // Pairs blocked with "Always mismatch" - no proportion bonuses while
  // they're under the gate (outfitScoreService.getItemPairScore).
  adjustments.blockedPairs = new Set();

  // The learned part (the pair's score clamps the total to 0-100 -
  // outfitScoreService.getPairScore).
  docs.forEach((doc) => {
    const key = pairKey(doc.subtypeA, doc.subtypeB);
    adjustments.set(key, doc.adjustment || 0);

    if (doc.blocked) adjustments.blockedPairs.add(key);
  });

  return adjustments;
}

// Every two-item pair in `items`, as the items themselves. This includes
// two physically different items that share a subtype (e.g. two puffer
// coats) - such a pair is never compatible, so it is simply skipped when
// adjusting.
function pairsForItems(items) {
  const pairs = [];

  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      pairs.push([items[i], items[j]]);
    }
  }

  return pairs;
}

// Adds `delta` to the learned part of every compatible pair in `items`.
// Each new learned part is limited so baseline + it stays between 0 and
// 100. Pairs that
// can't be matched (e.g. two bottoms in a user-built outfit) are skipped,
// so nothing is ever stored for them.
async function adjustScoresForOutfit(userId, items, delta, baselineMatrix) {
  const pairsBySubtypes = new Map();

  pairsForItems(items)
    .filter(([itemA, itemB]) => isCompatible(baselineMatrix, itemA, itemB))
    .forEach(([itemA, itemB]) => {
      const [subtypeA, subtypeB] = canonicalPairKey(itemA.subtype, itemB.subtype);
      pairsBySubtypes.set(pairKey(subtypeA, subtypeB), [subtypeA, subtypeB]);
    });

  if (!pairsBySubtypes.size) {
    return;
  }

  const pairs = [...pairsBySubtypes.values()];

  const existingDocs = await MatchScore.find({
    userId,
    $or: pairs.map(([subtypeA, subtypeB]) => ({ subtypeA, subtypeB })),
  });

  const existingAdjustments = new Map(
    existingDocs.map((doc) => [pairKey(doc.subtypeA, doc.subtypeB), doc.adjustment])
  );

  const operations = pairs.map(([subtypeA, subtypeB]) => {
    const current = existingAdjustments.get(pairKey(subtypeA, subtypeB)) || 0;
    const baseline = baselineMatrix[subtypeA][subtypeB];
    const adjustment = clampAdjustment(baseline, current + delta);

    return {
      updateOne: {
        filter: { userId, subtypeA, subtypeB },
        // Back at the gate, a blocked pair ("Always mismatch") is unblocked.
        update: { $set: { adjustment, ...(isUnblocked(baseline, adjustment) && { blocked: false }) } },
        upsert: true,
      },
    };
  });

  await MatchScore.bulkWrite(operations);
}

async function recordOutfitCreated(userId, items, baselineMatrix) {
  await adjustScoresForOutfit(userId, items, LEARNING_DELTAS.created, baselineMatrix);
}

async function recordOutfitClaimed(userId, items, baselineMatrix) {
  await adjustScoresForOutfit(userId, items, LEARNING_DELTAS.claimed, baselineMatrix);
}

async function recordOutfitFavourited(userId, items, baselineMatrix) {
  await adjustScoresForOutfit(userId, items, LEARNING_DELTAS.favourited, baselineMatrix);
}

// Only the two items marked as a mismatch, so only their subtype pair.
async function recordMismatch(userId, itemA, itemB, baselineMatrix) {
  await adjustScoresForOutfit(userId, [itemA, itemB], LEARNING_DELTAS.mismatched, baselineMatrix);
}

// The learned part that keeps a pair at most `ceiling`: unchanged when the
// pair is already there or lower, otherwise ceiling - baseline.
function cappedAdjustment(baseline, current, ceiling) {
  return baseline + current <= ceiling ? current : clampAdjustment(baseline, ceiling - baseline);
}

// Whether a pair's score is back at the gate, so it's no longer blocked.
function isUnblocked(baseline, adjustment) {
  return baseline + adjustment >= MIN_PAIR_SCORE;
}

// "Always mismatch [these] with [those]": the two items' subtype pair drops
// to at most `ceiling` and is marked blocked - no proportion bonuses lift
// it over the gate until the user's own outfits bring its score back
// (adjustScoresForOutfit). Skipped for a pair that can't be matched.
async function capSubtypePairScore(userId, itemA, itemB, ceiling, baselineMatrix) {
  if (!isCompatible(baselineMatrix, itemA, itemB)) {
    return;
  }

  const [subtypeA, subtypeB] = canonicalPairKey(itemA.subtype, itemB.subtype);
  const existing = await MatchScore.findOne({ userId, subtypeA, subtypeB });
  const current = existing?.adjustment || 0;
  const adjustment = cappedAdjustment(baselineMatrix[subtypeA][subtypeB], current, ceiling);

  await MatchScore.updateOne(
    { userId, subtypeA, subtypeB },
    { $set: { adjustment, blocked: true } },
    { upsert: true }
  );
}

async function wipeUserScores(userId) {
  await MatchScore.deleteMany({ userId });
}

module.exports = {
  getUserMatchingPreferences,
  getBaselineMatrix,
  getBaselineMatrixForUser,
  loadUserAdjustments,
  pairsForItems,
  recordOutfitCreated,
  recordOutfitClaimed,
  recordOutfitFavourited,
  recordMismatch,
  cappedAdjustment,
  isUnblocked,
  capSubtypePairScore,
  wipeUserScores,
};
