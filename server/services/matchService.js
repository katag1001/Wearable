// server/services/matchService.js
//
// Finds the best new outfits a newly added/updated clothing item can be
// part of, given the rest of the user's wardrobe, and saves them.
//
// Outer outers (coats, the denim and leather jacket - constants/
// outerLayers.js) are never part of this search. Outfits are found
// without them, then every outer outer is tried over each one
// (outerMatchService.js). A new outer outer runs no search at all: it's
// tried over the user's saved outfits. addOutersToOutfit does the same for
// an outfit the user has just made. Scores: autoOutfitScore.js.
//
// This always builds each candidate outfit fresh from the current wardrobe
// (anchored on the new item) rather than incrementally extending
// previously-saved matches - every candidate is assembled and validated as
// a complete whole before anything is saved.
//
// Every check used for pruning here (fixed compatibility, mismatches, the lowest pair
// score, colour, pattern, tags) is monotonic: once violated by a partial item-set, it can never
// be satisfied again by adding more items. That's what makes it safe to
// check all of them as early as possible, incrementally, during the search
// itself - not just after a full candidate is assembled:
//   0. Pattern partners: before the search, every wardrobe item whose
//      pattern can never be worn with the new item's (patternRules.js, at
//      the user's pattern level) is dropped from the pools - at "min", a
//      patterned new item drops every other patterned item.
//   1. Shape-level early exit: if the new item can't fill its slot in a
//      shape (it requires layering but the shape has one slot for its role,
//      or it requires a top but the shape has none), the whole shape is
//      skipped before any search work starts.
//   2. Per-candidate shape check: a pool candidate that can't fill its slot
//      for the same reasons is skipped the moment it's considered.
//   3. Incremental compatibility + proportion blocks + lowest pair score +
//      pattern + tag + colour checks: every time a candidate is added, the growing
//      partial item-set is re-checked; a dead branch is abandoned
//      immediately. Pattern goes first and colour last, so the cheap checks
//      cut a branch before the palette search runs. A pair below MIN_PAIR_SCORE (constants/scoring.js) can
//      never leave the set again, so it ends the branch like an
//      incompatible pair does.
// Temperature and seasons never reject a candidate - every outfit's range
// is worked out from its subtypes (presetTemperatureService.js) and its
// season flags from its fabrics, colours and range
// (seasonalityService.js) once it's chosen.
// validateOutfit is still called on each survivor as a cheap final safety
// net, even though by construction it should always pass.
//
// Choosing what to save: every item-set the search finds is scored the
// moment it's complete. One whose pair blend is below MIN_TYPE_SCORE, or
// whose colour score or final score is below MIN_AUTO_SCORE
// (constants/scoring.js, outfitScoreService.js), is dropped there and then -
// adding items can raise either score, so neither can prune a partial set.
// A onepiece on its
// own has no pairs and isn't checked. Only the best
// MAX_NEW_MATCHES_PER_ITEM that aren't already saved are kept.
//
// Search limits: the search stops after MAX_COMBINATIONS_EXPLORED candidate
// considerations or SEARCH_TIME_LIMIT_MS, whichever comes first, shared
// across every shape in one run. When a limit is hit, the best outfits
// found so far are still kept.
//
// The search limits are sized so the search is complete (every valid
// outfit found) for a wardrobe of ~330 items - 4x an 83-item test
// wardrobe, whose worst single item needed ~1.7M considerations, ~5s of
// search and ~90,000 outfits. Only the best MAX_NEW_MATCHES_PER_ITEM of
// those are saved. Matching runs after the response, kept alive with
// waitUntil (allControllers.js), inside Vercel Hobby's 300s function
// limit; SEARCH_TIME_LIMIT_MS leaves most of that for scoring and saving.
//
// Vercel deadline: the search also stops SAVE_RESERVE_MS before the
// invocation's actual deadline (utils/functionDeadline.js), however much
// of the function's time the request itself used. Matches are then saved
// best first in chunks of INSERT_CHUNK_SIZE, stopping INSERT_STOP_MARGIN_MS
// before the deadline - so a run that's short of time still keeps its best
// outfits instead of being cut off mid-write.
//
// Duplicates: each match's clothesKey is unique per user (models/
// AllModels.js), so if two runs overlap and both try to save the same
// outfit, the database rejects the second copy and it's skipped here.

const { Clothes, Match } = require("../models/AllModels.js");
const { OUTFIT_SHAPES, ROLES } = require("../constants/outfitShapes.js");
const { getLayeringRules } = require("../constants/requiresLayering.js");
const { getColorRules } = require("../utils/colorPalettes.js");
const { isCompatible, fitsShape } = require("./matrixService.js");
const { areMismatched } = require("./mismatchRules.js");
const { getItemPairScore } = require("./outfitScoreService.js");
const { passesPatternCheck, passesColorCheck } = require("./styleColorService.js");
const { resolvePatternLevel } = require("./patternLevelService.js");
const { describeOutfit, validateOutfit } = require("./outfitEvaluator.js");
const { pairBlock } = require("./proportionRules.js");
const { hasSharedTag } = require("./helpers.js");
const { passesHighLow, resolveFormalityMixing } = require("./highLowService.js");
const { scoreItemSet } = require("./autoOutfitScore.js");
const { isOuterOuter } = require("./layerVisibility.js");
const { outersOverOutfits, savedOutfitBases } = require("./outerMatchService.js");
const { clothesKey } = require("../utils/clothesKey.js");
const { insertStoredMatches } = require("../utils/storedMatch.js");
const { msUntilDeadline } = require("../utils/functionDeadline.js");
const { MIN_PAIR_SCORE, DEFAULT_PATTERN_LEVEL } = require("../constants/scoring.js");
const {
  getUserMatchingPreferences,
  getBaselineMatrix,
  loadUserAdjustments,
} = require("./matchScoreService.js");

const MAX_POOL_SIZE_PER_ROLE = 250;
const MAX_COMBINATIONS_EXPLORED = 2000000;
const SEARCH_TIME_LIMIT_MS = 60000;
const MAX_NEW_MATCHES_PER_ITEM = 2000;
const SAVE_RESERVE_MS = 60000;
const INSERT_CHUNK_SIZE = 5000;
const INSERT_STOP_MARGIN_MS = 15000;
const DUPLICATE_KEY_ERROR = 11000;

function createBudget({
  maxCombinations = MAX_COMBINATIONS_EXPLORED,
  timeLimitMs = SEARCH_TIME_LIMIT_MS,
} = {}) {
  return { remaining: maxCombinations, deadline: Date.now() + timeLimitMs };
}

function isBudgetSpent(budget) {
  return budget.remaining <= 0 || Date.now() > budget.deadline;
}

// The wardrobe by role, for the search. Outer outers are never searched -
// they're put over finished outfits afterwards (outerMatchService.js).
function buildRolePools(allItems, newItem) {
  const pools = { top: [], bottom: [], onepiece: [], outer: [] };
  const newItemId = String(newItem._id);

  allItems.forEach((item) => {
    if (String(item._id) === newItemId || isOuterOuter(item)) return;

    const pool = pools[item.type];

    if (pool && pool.length < MAX_POOL_SIZE_PER_ROLE) {
      pool.push(item);
    }
  });

  return pools;
}

// ITEM-TAGS: the search reads every item's fields millions of times. A
// Mongoose document works out its tag names from the stored codes on every
// read, so the wardrobe is turned into plain objects (names already worked
// out) once, up front - faster than searching documents ever was.
const plainItem = (item) => (typeof item?.toObject === "function" ? item.toObject() : item);

// Everything matching needs for one user, resolved once per run.
function buildMatchingContext({
  gender,
  colour = null,
  pattern = null,
  temperature = null,
  adjustments = new Map(),
  formalityMixing = null,
}) {
  return {
    gender,
    formalityMixing: resolveFormalityMixing(formalityMixing),
    baselineMatrix: getBaselineMatrix(gender),
    adjustments,
    layeringRules: getLayeringRules(gender),
    colorRules: getColorRules(colour),
    patternLevel: resolvePatternLevel(pattern),
    temperaturePreference: temperature,
  };
}

// Whether `candidate` can join `items`: compatible with every one of them,
// not marked as a mismatch with any (mismatchRules.js), not blocked by a
// proportion rule (proportionRules.js pairBlock), and no pair scoring below
// MIN_PAIR_SCORE (with the proportion changes for those two pieces).
function pairsWithAll(items, candidate, { baselineMatrix, adjustments }) {
  return items.every(
    (item) =>
      isCompatible(baselineMatrix, item, candidate) &&
      !areMismatched(item, candidate) &&
      !pairBlock(item, candidate) &&
      getItemPairScore(baselineMatrix, adjustments, item, candidate) >= MIN_PAIR_SCORE
  );
}

// A partial (or complete) item-set is still "alive" only if it could still
// end up passing pattern + high-low mixing + tags + colour. They're
// monotonic (see file header and services/highLowService.js), so checking
// them on a growing partial set is equivalent to checking them once at the
// end - just cheaper, since a dead branch stops growing immediately instead
// of being built out in full first. They run cheapest first and stop at the
// first failure; the palette search is last. `mixing`: { gender,
// formalityMixing } from the matching context.
function isStillViable(items, colorRules, patternLevel = DEFAULT_PATTERN_LEVEL, mixing = {}) {
  return (
    passesPatternCheck(items, patternLevel) &&
    passesHighLow(items, mixing.gender, mixing.formalityMixing) &&
    hasSharedTag(items, mixing) &&
    passesColorCheck(items, colorRules)
  );
}

// The pools without any item whose pattern can never be worn with the new
// item's. Such an item would fail the pattern check in every outfit, so it
// never needs to be searched.
function dropPatternClashes(pools, newItem, patternLevel = DEFAULT_PATTERN_LEVEL) {
  const kept = {};

  Object.entries(pools).forEach(([role, pool]) => {
    kept[role] = pool.filter((item) => passesPatternCheck([newItem, item], patternLevel));
  });

  return kept;
}

// Backtracking search across the 4 roles for one shape. Prunes the moment a
// candidate is incompatible with anything chosen so far (including
// newItem), pairs with any of it below MIN_PAIR_SCORE, can't fill its slot
// in the shape, or breaks pattern, season,
// tags or colour - see the file header for why this is safe. `budget` is shared
// across every shape in one processMatches run.
function findShapeCombinations(newItem, shape, pools, context, budget) {
  const { layeringRules, colorRules, patternLevel } = context;
  const mixing = { gender: context.gender, formalityMixing: context.formalityMixing };
  const needed = {};

  for (const role of ROLES) {
    needed[role] = shape[role] - (newItem.type === role ? 1 : 0);

    if (needed[role] < 0) {
      return [];
    }
  }

  // Shape-level early exit: newItem alone can't fill its slot here - no
  // point searching at all.
  if (!fitsShape(newItem, shape, layeringRules)) {
    return [];
  }

  // Some shapes are fully satisfied by newItem alone (0 additional picks
  // needed for every role), so the pick() loop below never runs and never
  // gets a chance to check colour/pattern/season. Check the baseline once,
  // up front - every subsequent incremental check below only ever grows
  // this same set, so this single check covers it for good.
  if (!isStillViable([newItem], colorRules, patternLevel, mixing)) {
    return [];
  }

  const results = [];

  function pickRole(roleIndex, chosenSoFar) {
    if (roleIndex === ROLES.length) {
      // No re-check needed here: everything was already verified
      // incrementally as each item was picked below.
      results.push([newItem, ...chosenSoFar]);
      return;
    }

    const role = ROLES[roleIndex];
    const count = needed[role];

    if (count === 0) {
      pickRole(roleIndex + 1, chosenSoFar);
      return;
    }

    const pool = pools[role];

    function pick(startIndex, remaining, picked) {
      if (remaining === 0) {
        pickRole(roleIndex + 1, [...chosenSoFar, ...picked]);
        return;
      }

      for (let i = startIndex; i < pool.length; i += 1) {
        if (isBudgetSpent(budget)) {
          return;
        }

        budget.remaining -= 1;

        const candidate = pool[i];
        const soFar = [newItem, ...chosenSoFar, ...picked];

        if (!fitsShape(candidate, shape, layeringRules)) {
          continue;
        }

        if (!pairsWithAll(soFar, candidate, context)) {
          continue;
        }

        if (!isStillViable([...soFar, candidate], colorRules, patternLevel, mixing)) {
          continue;
        }

        pick(i + 1, remaining - 1, [...picked, candidate]);
      }
    }

    pick(0, count, []);
  }

  pickRole(0, []);

  return results;
}

const dedupeKey = clothesKey;

// The context without "must be worn with an outer" (REQUIRES_OUTER, e.g.
// ski pants): the search runs without outer outers, so an outfit that
// needs one is still found - then only kept with an outer outer over it.
const withoutOuterRequirement = (context) => ({
  ...context,
  layeringRules: { ...context.layeringRules, requiresOuterSet: new Set() },
});

// A piece in it must be worn with an outer, and it has none.
const needsOuter = (itemSet, context) =>
  itemSet.some((item) => context.layeringRules.requiresOuterSet?.has(item.subtype)) &&
  !itemSet.some((item) => item.type === "outer");

// Searches every shape with a slot for newItem's role, scores every
// item-set found (dropping any scoreItemSet rejects), and returns up to
// `limit` saveable match descriptions, best score first. Item-sets already saved
// (`existingKeys`) are skipped, as is any describeOutfit rejects - the
// next best one takes their place. Then every outer outer in the wardrobe
// is put over each outfit found (outerMatchService.js) - up to `limit`
// more. An outer outer itself finds nothing here: processMatches puts it
// over the saved outfits instead.
function findCandidateMatches(
  newItem,
  allItems,
  context,
  {
    existingKeys = new Set(),
    limit = MAX_NEW_MATCHES_PER_ITEM,
    budget = createBudget(),
  } = {}
) {
  if (isOuterOuter(newItem)) {
    return [];
  }

  const searchContext = withoutOuterRequirement(context);
  const pools = dropPatternClashes(buildRolePools(allItems, newItem), newItem, context.patternLevel);
  const scoredItemSets = [];

  OUTFIT_SHAPES.forEach((shape) => {
    if (!shape[newItem.type]) {
      return;
    }

    findShapeCombinations(newItem, shape, pools, searchContext, budget).forEach((itemSet) => {
      const score = scoreItemSet(itemSet, context);

      if (score !== null) {
        scoredItemSets.push({ itemSet, score });
      }
    });
  });

  // Stable sort, so equal scores keep the order they were found in.
  scoredItemSets.sort((a, b) => b.score - a.score);

  const candidates = [];
  // Every outfit found, for the outer outers - including one that needs
  // an outer and so isn't saved on its own.
  const outfitsFound = [];
  const seenKeys = new Set(existingKeys);

  for (const { itemSet, score } of scoredItemSets) {
    if (candidates.length >= limit) {
      break;
    }

    const key = dedupeKey(itemSet.map((item) => item._id));

    if (seenKeys.has(key)) {
      continue;
    }

    seenKeys.add(key);

    const described = describeOutfit(itemSet, {
      isUserMade: false,
      temperaturePreference: context.temperaturePreference,
      gender: context.gender,
      colorRules: context.colorRules,
      formalityMixing: context.formalityMixing,
    });

    if (!described) {
      continue;
    }

    if (!validateOutfit(itemSet, searchContext)) {
      continue;
    }

    outfitsFound.push({ items: itemSet });

    if (needsOuter(itemSet, context)) {
      continue;
    }

    candidates.push({
      ...described,
      score,
      userId: newItem.userId,
      userMade: false,
      favourite: false,
      lastWornDate: null,
    });
  }

  const outers = allItems.filter(isOuterOuter);
  const withOuters = outers.length
    ? outersOverOutfits(outfitsFound, outers, context, { seenKeys, limit })
    : [];

  // Best first, so a save cut short by the deadline keeps the best.
  return [...candidates, ...withOuters].sort((a, b) => b.score - a.score);
}

// The user's matching context, from their saved preferences.
async function loadMatchingContext(userId) {
  const [{ gender, colour, pattern, temperature, formalityMixing }, adjustments] = await Promise.all([
    getUserMatchingPreferences(userId),
    loadUserAdjustments(userId),
  ]);

  return buildMatchingContext({ gender, colour, pattern, temperature, adjustments, formalityMixing });
}

// `into`: the model the new outfits are saved to - PendingMatch for an
// outfit rebuild (outfitRebuildService.js). `skipKeys`: the clothesKeys
// of the outfits not to find again; by default every outfit already
// saved in Match. A new outer outer is put over the user's saved outfits
// (in Match) instead of a search; `outerBaseFilter` narrows which -
// a rebuild leaves out the outfits it's replacing.
async function processMatches(savedItem, allItems, { into = Match, skipKeys = null, outerBaseFilter = {} } = {}) {
  if (!ROLES.includes(savedItem.type)) {
    return;
  }

  const newItem = plainItem(savedItem);
  const userId = newItem.userId;
  const wardrobe = (allItems || (await Clothes.find({ userId }))).map(plainItem);
  const outer = isOuterOuter(newItem);

  const [context, existingMatches, savedOutfits] = await Promise.all([
    loadMatchingContext(userId),
    skipKeys ? null : Match.find({ userId }).select("clothesKey"),
    outer ? Match.find({ userId, ...outerBaseFilter }).select("clothes userMade").lean() : null,
  ]);

  const existingKeys = skipKeys || new Set(existingMatches.map((match) => match.clothesKey));

  if (outer) {
    const itemsById = new Map(wardrobe.map((item) => [String(item._id), item]));
    const newMatches = outersOverOutfits(savedOutfitBases(savedOutfits, itemsById), [newItem], context, {
      seenKeys: new Set(existingKeys),
      limit: MAX_NEW_MATCHES_PER_ITEM,
    });

    await saveMatchesBestFirst(newMatches, into);
    return;
  }

  const budget = createBudget({
    timeLimitMs: Math.min(SEARCH_TIME_LIMIT_MS, msUntilDeadline() - SAVE_RESERVE_MS),
  });

  const newMatches = findCandidateMatches(newItem, wardrobe, context, { existingKeys, budget });

  await saveMatchesBestFirst(newMatches, into);
}

// Puts the user's outer outers over one of their outfits - one they've just
// made, or turned into their own with the pencil. Each that goes is saved
// as an automatic outfit with `basedOn` pointing at theirs. Nothing when
// the outfit already has an outer outer, or they own none.
async function addOutersToOutfit(userId, matchId) {
  const match = await Match.findOne({ _id: matchId, userId }).select("clothes userMade").lean();

  if (!match) {
    return;
  }

  const wardrobe = (await Clothes.find({ userId })).map(plainItem);
  const outers = wardrobe.filter(isOuterOuter);
  const bases = savedOutfitBases([match], new Map(wardrobe.map((item) => [String(item._id), item])));

  if (!outers.length || !bases.length) {
    return;
  }

  const [context, existingKeys] = await Promise.all([
    loadMatchingContext(userId),
    Match.find({ userId }).distinct("clothesKey"),
  ]);

  const newMatches = outersOverOutfits(bases, outers, context, {
    seenKeys: new Set(existingKeys),
    limit: MAX_NEW_MATCHES_PER_ITEM,
  });

  await saveMatchesBestFirst(newMatches);
}

// Saves in chunks, best first, until done or the Vercel deadline is close.
// A chunk keeps going past an outfit another run already saved (unordered
// insert) and that duplicate is ignored; any other error is thrown.
// OUTFIT-STORAGE: saved without their unused default fields
// (utils/storedMatch.js).
async function saveMatchesBestFirst(matches, model = Match) {
  for (let start = 0; start < matches.length; start += INSERT_CHUNK_SIZE) {
    if (msUntilDeadline() < INSERT_STOP_MARGIN_MS) {
      console.warn(
        `Match saving stopped near the function deadline: ${start} of ${matches.length} saved.`
      );
      return;
    }

    try {
      await insertStoredMatches(matches.slice(start, start + INSERT_CHUNK_SIZE), model);
    } catch (error) {
      if (!isOnlyDuplicateKeyErrors(error)) {
        throw error;
      }
    }
  }
}

function isOnlyDuplicateKeyErrors(error) {
  const writeErrors = error.writeErrors || [error];

  return writeErrors.every((writeError) => (writeError.code ?? writeError.err?.code) === DUPLICATE_KEY_ERROR);
}

module.exports = {
  plainItem,
  MAX_COMBINATIONS_EXPLORED,
  SEARCH_TIME_LIMIT_MS,
  MAX_NEW_MATCHES_PER_ITEM,
  processMatches,
  addOutersToOutfit,
  saveMatchesBestFirst,
  isOnlyDuplicateKeyErrors,
  findCandidateMatches,
  buildMatchingContext,
  buildRolePools,
  scoreItemSet,
  pairsWithAll,
  createBudget,
  findShapeCombinations,
  isStillViable,
  dropPatternClashes,
  dedupeKey,
};
