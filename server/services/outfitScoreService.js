// server/services/outfitScoreService.js
//
// Pure scoring logic: how good is a match? No DB access here.
//
//  - A pair's score is its baseline (matrix file) plus the user's personal
//    adjustment, kept between 0 and 100. Between two actual items it also
//    gets the proportion changes (services/proportionRules.js - cropped
//    top + high rise...).
//  - An automatic outfit's score is a blend of its pair scores, its colour
//    score (colour count, palette tier, bright colours, pattern echo - see
//    constants/scoring.js) and its texture score
//    (services/textureScoreService.js), worked out once when the match is
//    created, capped at JEANS_MISFIT_SCORE_CAP when blue jeans don't fit
//    its colours (jeansScoreCap). Favourite palettes and items don't count here - they only add
//    points on Today (services/todayScoreService.js).
//
// Scores never decide whether items can be matched - that's
// matrixService.isCompatible, which never reads personal adjustments.

const { pairKey } = require("./matrixService.js");
const { visiblePairs } = require("./layerVisibility.js");
const {
  MIN_SCORE,
  MAX_SCORE,
  AVERAGE_PAIR_WEIGHT,
  LOWEST_PAIR_WEIGHT,
  MIN_PAIR_SCORE,
  PAIR_SCORE_WEIGHT,
  COLOUR_SCORE_WEIGHT,
  TEXTURE_SCORE_WEIGHT,
  BLACK_WHITE_SCORE,
  DEFAULT_PATTERN_LEVEL,
  SINGLE_ITEM_SCORE,
  MAX_AUTO_SCORE,
} = require("../constants/scoring.js");
const { colourFit } = require("./colourLevelService.js");
const { computePatternEchoAdjustment, jeansPatternMisfit } = require("./patternLevelService.js");
const { JEANS_MISFIT_SCORE_CAP } = require("../constants/jeansRules.js");
const { pairAdjustments, pairAdjustmentTotal } = require("./proportionRules.js");
const { computeTextureScore } = require("./textureScoreService.js");

function clampScore(value) {
  return Math.min(MAX_SCORE, Math.max(MIN_SCORE, value));
}

// Keeps a stored adjustment within the range that keeps baseline +
// adjustment between 0 and 100, so no hidden "reserve" builds up beyond
// either end. Rounded to 4 decimal places so deltas like 0.1 (not exact in
// binary) don't build up floating-point noise in stored adjustments.
function clampAdjustment(baseline, adjustment) {
  return Math.round((clampScore(baseline + adjustment) - baseline) * 10000) / 10000;
}

// Baseline + personal adjustment, limited to 0-100 again in case a baseline
// has been edited since the adjustment was stored. Undefined for a pair
// with no baseline score (a pair that can't be matched).
function getPairScore(baselineMatrix, adjustments, subtypeA, subtypeB) {
  const baseline = baselineMatrix?.[subtypeA]?.[subtypeB];

  if (typeof baseline !== "number") {
    return undefined;
  }

  const adjustment = adjustments?.get(pairKey(subtypeA, subtypeB)) || 0;

  return clampScore(baseline + adjustment);
}

// Whether the user blocked this subtype pair ("Always mismatch [these]
// with [those]"): `adjustments.blockedPairs` is a Set of pair keys
// (matchScoreService.loadUserAdjustments); a plain Map has none.
function isBlockedPair(adjustments, subtypeA, subtypeB) {
  return Boolean(adjustments?.blockedPairs?.has(pairKey(subtypeA, subtypeB)));
}

// The score of two actual items: their pair score plus the proportion
// changes for these two pieces, kept between 0 and 100. A blocked pair
// still under MIN_PAIR_SCORE only takes the proportion penalties, so no
// bonus lifts it back over the gate. Undefined for a pair that can't be
// matched.
function getItemPairScore(baselineMatrix, adjustments, itemA, itemB) {
  const score = getPairScore(baselineMatrix, adjustments, itemA.subtype, itemB.subtype);

  if (score === undefined) {
    return undefined;
  }

  const held = score < MIN_PAIR_SCORE && isBlockedPair(adjustments, itemA.subtype, itemB.subtype);
  const proportion = held
    ? pairAdjustments(itemA, itemB).reduce((sum, { amount }) => sum + Math.min(amount, 0), 0)
    : pairAdjustmentTotal(itemA, itemB);

  return clampScore(score + proportion);
}

// The colour score before the pattern echo, from colourLevelService's
// colourFit: Black and White alone get BLACK_WHITE_SCORE; anything else the
// average of the colour-count and palette tier scores plus the
// bright-colour adjustment. 0 for items that fail the colour rules (or a
// single piece, which has no colour score).
function colourScoreBeforeEcho(fit) {
  if (!fit.passes || fit.single) return 0;

  if (fit.blackWhite) return BLACK_WHITE_SCORE + fit.brightAdjustment;

  return (fit.countScore + fit.tierScore) / 2 + fit.brightAdjustment;
}

// The colour score plus the pattern echo adjustment, kept between 0 and 100.
// Not rounded. `colorRules` is the user's resolved level
// (utils/colorPalettes.js getColorRules); `patternLevel` is
// Preferences.pattern.
function computeColourScore(items, colorRules, patternLevel = DEFAULT_PATTERN_LEVEL) {
  const fit = colourFit(items, colorRules);

  if (!fit.passes || fit.single) return 0;

  return clampScore(colourScoreBeforeEcho(fit) + computePatternEchoAdjustment(items, patternLevel));
}

// The highest whole score these items may get: JEANS_MISFIT_SCORE_CAP when
// blue jeans' colour doesn't fit the rest of the outfit (the colour check
// only passed without them, or a pattern's colours don't include their
// blue - services/jeansRule.js), otherwise MAX_AUTO_SCORE. Only ever for
// automatic outfits; favourites, stars and user-made outfits set their
// own score.
function jeansScoreCap(items, colorRules, patternLevel = DEFAULT_PATTERN_LEVEL) {
  const misfit = colourFit(items, colorRules).jeansMisfit || jeansPatternMisfit(items, patternLevel);

  return misfit ? JEANS_MISFIT_SCORE_CAP : MAX_AUTO_SCORE;
}

// 70% average + 30% lowest of every scoreable pair, not rounded - unless a
// pair is below MIN_PAIR_SCORE, in which case it's that pair's score. Null
// for an outfit with no scoreable pairs (a single item). An outer outer and
// a top it can't see (a vest under a jumper) aren't a pair here
// (services/layerVisibility.js).
function computePairBlend(items, baselineMatrix, adjustments) {
  const pairScores = [];

  visiblePairs(items).forEach(([a, b]) => {
    const score = getItemPairScore(baselineMatrix, adjustments, a, b);

    if (score !== undefined) {
      pairScores.push(score);
    }
  });

  if (!pairScores.length) {
    return null;
  }

  const average = pairScores.reduce((sum, score) => sum + score, 0) / pairScores.length;
  const lowest = Math.min(...pairScores);

  if (lowest < MIN_PAIR_SCORE) {
    return lowest;
  }

  return average * AVERAGE_PAIR_WEIGHT + lowest * LOWEST_PAIR_WEIGHT;
}

// The final score for a pair blend, colour score and texture score,
// rounded and capped at MAX_AUTO_SCORE. Without a texture score (null) the
// pair blend and colour score share its weight equally.
function combineScores(pairBlend, colourScore, textureScore = null) {
  const weighted = textureScore === null || textureScore === undefined
    ? (pairBlend * PAIR_SCORE_WEIGHT + colourScore * COLOUR_SCORE_WEIGHT) / (PAIR_SCORE_WEIGHT + COLOUR_SCORE_WEIGHT)
    : pairBlend * PAIR_SCORE_WEIGHT + colourScore * COLOUR_SCORE_WEIGHT + textureScore * TEXTURE_SCORE_WEIGHT;

  return Math.min(MAX_AUTO_SCORE, Math.round(weighted));
}

// Pair blend weighted with the colour score, rounded to a whole number. An
// outfit with no scoreable pairs (a single item) gets SINGLE_ITEM_SCORE,
// with no colour score. `context` is matchService's matching context
// ({ baselineMatrix, adjustments, colorRules, patternLevel }).
function computeOutfitScore(items, context) {
  const pairBlend = computePairBlend(items, context.baselineMatrix, context.adjustments);

  if (pairBlend === null) {
    return SINGLE_ITEM_SCORE;
  }

  const score = combineScores(
    pairBlend,
    computeColourScore(items, context.colorRules, context.patternLevel),
    computeTextureScore(items)?.score
  );

  return Math.min(score, jeansScoreCap(items, context.colorRules, context.patternLevel));
}

module.exports = {
  clampScore,
  clampAdjustment,
  getPairScore,
  getItemPairScore,
  computePatternEchoAdjustment,
  colourScoreBeforeEcho,
  computeColourScore,
  jeansScoreCap,
  computePairBlend,
  combineScores,
  computeOutfitScore,
};
