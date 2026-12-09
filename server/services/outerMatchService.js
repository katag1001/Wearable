// server/services/outerMatchService.js
//
// Putting outer outers (constants/outerLayers.js - coats, the denim and
// leather jacket...) over finished outfits. Pure - no DB access; the
// callers in matchService.js load and save. The outer outer is never part
// of the main outfit search: an outfit is found (or saved, or made by the
// user) first, then each outer outer is tried over it. So an outer outer
// can never make an outfit pass - the pieces under it already do.
//
// When it runs (matchService.js):
//  - a new top/bottom/onepiece/inner outer: over each new outfit the search
//    finds for it (findCandidateMatches);
//  - a new outer outer: over the user's SAVED outfits without one - so an
//    outfit the user deleted doesn't come back wearing a coat
//    (processMatches);
//  - the user makes an outfit, or a pencil edit makes one user-made: over
//    that outfit (addOutersToOutfit).
//
// The outer outer over an outfit the APP made has to pass what any
// automatic outfit passes - shape, compatibility and layering, no
// mismatch, every proportion block and the lowest pair score against the
// pieces it can see, pattern, high-low, a shared occasion, colour (a
// neutral outer outer is let through, capped: outerLayerService.js) and the
// minimum scores (autoOutfitScore.scoreItemSet).
//
// Over an outfit the USER made, the user's pieces are trusted - only the
// outer outer is judged:
//  - against the pieces it can see: compatibility, mismatches, proportion
//    blocks, lowest pair score, and its pairs average at least
//    MIN_TYPE_SCORE;
//  - the whole-outfit rules (pattern, high-low, colour, one colour + one
//    fabric) only where the user's outfit passes them on its own - the
//    outer outer mustn't be what breaks them. Where the outfit already
//    breaks the colour rules, only a neutral outer outer goes; where it
//    breaks the pattern rules, only a plain one.
// The result is an ordinary automatic outfit (not user-made), with its
// real score and `basedOn` pointing at the user's outfit.
//
// Never two outer outers: an outfit that has one gets no other.

const { OUTFIT_SHAPES, ROLES } = require("../constants/outfitShapes.js");
const { MIN_PAIR_SCORE, MIN_TYPE_SCORE } = require("../constants/scoring.js");
const { isCompatible, isCliqueValid } = require("./matrixService.js");
const { areMismatched } = require("./mismatchRules.js");
const { pairBlock, outfitBlock } = require("./proportionRules.js");
const { getItemPairScore } = require("./outfitScoreService.js");
const { passesPatternCheck, passesColorCheck } = require("./styleColorService.js");
const { passesHighLow } = require("./highLowService.js");
const { hasSharedTag } = require("./helpers.js");
const { describeOutfit, validateOutfit } = require("./outfitEvaluator.js");
const { isOuterOuter, hasOuterOuter, coveredTops } = require("./layerVisibility.js");
const { isNeutralOuter, passesOuterColourCheck } = require("./outerLayerService.js");
const { scoreItemSet, scoreWithoutMinimums } = require("./autoOutfitScore.js");
const { clothesKey } = require("../utils/clothesKey.js");

const isPlain = (item) => !item.pattern || item.pattern === "Plain";

function hasOutfitShape(items) {
  const counts = Object.fromEntries(ROLES.map((role) => [role, 0]));

  for (const item of items) {
    if (!ROLES.includes(item.type)) return false;
    counts[item.type] += 1;
  }

  return OUTFIT_SHAPES.some((shape) => ROLES.every((role) => shape[role] === counts[role]));
}

// The outer outer against the pieces of `base` it can see (and every piece
// for compatibility and mismatches). The scores of the visible pairs, or
// null when any pair rules it out.
function visiblePairScores(base, outer, context) {
  const covered = coveredTops([...base, outer]);
  const scores = [];

  for (const piece of base) {
    if (!isCompatible(context.baselineMatrix, piece, outer) || areMismatched(piece, outer)) return null;
    if (covered.has(piece)) continue;
    if (pairBlock(piece, outer)) return null;

    const score = getItemPairScore(context.baselineMatrix, context.adjustments, piece, outer);

    if (score === undefined) continue;
    if (score < MIN_PAIR_SCORE) return null;
    scores.push(score);
  }

  return scores;
}

const describe = (items, context, isUserMade) =>
  describeOutfit(items, {
    isUserMade,
    temperaturePreference: context.temperaturePreference,
    gender: context.gender,
    colorRules: context.colorRules,
    formalityMixing: context.formalityMixing,
  });

// The outfit the app made, with `outer` over it: { described, score } or null.
function overAutomaticOutfit(base, outer, full, context) {
  const mixing = { gender: context.gender, formalityMixing: context.formalityMixing };

  if (
    !passesPatternCheck(full, context.patternLevel) ||
    !passesHighLow(full, mixing.gender, mixing.formalityMixing) ||
    !hasSharedTag(full, mixing) ||
    !passesOuterColourCheck(full, context.colorRules) ||
    !validateOutfit(full, context)
  ) {
    return null;
  }

  const score = scoreItemSet(full, context);
  const described = score === null ? null : describe(full, context, false);

  return described ? { described, score } : null;
}

// The outfit the user made, with `outer` over it: { described, score } or null.
function overUserOutfit(base, outer, full, pairScores, context) {
  const mixing = { gender: context.gender, formalityMixing: context.formalityMixing };
  const level = context.colorRules?.level;
  // The outer outer mustn't be what breaks a rule the user's outfit passes.
  const keeps = (rule) => !rule(base) || rule(full);

  if (pairScores.length && pairScores.reduce((sum, s) => sum + s, 0) / pairScores.length < MIN_TYPE_SCORE) {
    return null;
  }

  const colourOk = passesColorCheck(base, context.colorRules)
    ? passesOuterColourCheck(full, context.colorRules)
    : isNeutralOuter(outer);
  const patternOk = passesPatternCheck(base, context.patternLevel)
    ? passesPatternCheck(full, context.patternLevel)
    : isPlain(outer);

  if (
    !colourOk ||
    !patternOk ||
    !keeps((items) => passesHighLow(items, mixing.gender, mixing.formalityMixing)) ||
    !keeps((items) => !outfitBlock(items, level))
  ) {
    return null;
  }

  return { described: describe(full, context, true), score: scoreWithoutMinimums(full, context) };
}

// `outer` over the outfit `base` (its clothing items): a saveable match
// description, or null when it can't go. `userMade`: the user made `base`.
function outerOverOutfit(base, outer, context, { userMade = false } = {}) {
  if (!isOuterOuter(outer) || hasOuterOuter(base)) return null;

  const full = [...base, outer];
  const valid = (items) => isCliqueValid(items, context.baselineMatrix, context.layeringRules);

  // A user's outfit may break a layering rule on its own; the outer outer
  // just mustn't be what breaks it.
  if (!hasOutfitShape(full) || (userMade ? valid(base) && !valid(full) : !valid(full))) {
    return null;
  }

  const pairScores = visiblePairScores(base, outer, context);

  if (!pairScores) return null;

  const result = userMade
    ? overUserOutfit(base, outer, full, pairScores, context)
    : overAutomaticOutfit(base, outer, full, context);

  if (!result) return null;

  return {
    ...result.described,
    score: result.score,
    userId: outer.userId,
    userMade: false,
    favourite: false,
    lastWornDate: null,
  };
}

// Every outer in `outers` over every outfit in `bases` ({ items, userMade,
// matchId }), skipping outfits in `seenKeys` (added to as it goes), best
// score first, at most `limit`.
function outersOverOutfits(bases, outers, context, { seenKeys = new Set(), limit = Infinity } = {}) {
  const found = [];

  for (const base of bases) {
    for (const outer of outers) {
      const match = outerOverOutfit(base.items, outer, context, { userMade: !!base.userMade });

      if (!match) continue;

      const key = clothesKey(match.clothes);

      if (seenKeys.has(key)) continue;

      seenKeys.add(key);
      found.push(base.userMade && base.matchId ? { ...match, basedOn: base.matchId } : match);
    }
  }

  // Stable sort, so equal scores keep the order they were found in.
  found.sort((a, b) => b.score - a.score);

  return found.slice(0, limit);
}

// The user's saved outfits (lean matches with `clothes`, `userMade`, `_id`)
// as bases: every one whose items are all in `itemsById` and that has no
// outer outer.
function savedOutfitBases(savedMatches, itemsById) {
  return savedMatches
    .map((match) => ({
      items: match.clothes.map((id) => itemsById.get(String(id))),
      userMade: !!match.userMade,
      matchId: match._id,
    }))
    .filter((base) => base.items.length && base.items.every(Boolean) && !hasOuterOuter(base.items));
}

module.exports = {
  outerOverOutfit,
  outersOverOutfits,
  savedOutfitBases,
};
