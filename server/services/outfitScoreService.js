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
//    created. Favourite palettes and items don't count here - they only add
//    points on Today (services/todayScoreService.js).
//
// Scores never decide whether items can be matched - that's
// matrixService.isCompatible, which never reads personal adjustments.

const { pairKey } = require("./matrixService.js");
const {
  MIN_SCORE,
  MAX_SCORE,
  AVERAGE_PAIR_WEIGHT,
  LOWEST_PAIR_WEIGHT,
  MIN_PAIR_SCORE,
  PAIR_SCORE_WEIGHT,
  COLOUR_SCORE_WEIGHT,
  TEXTURE_SCORE_WEIGHT,
  COLOUR_COUNT_SCORES,
  PALETTE_TIER_SCORES,
  BRIGHT_COLOUR_ADJUSTMENTS,
  PATTERN_ECHO_ADJUSTMENTS,
  DEFAULT_PATTERN_LEVEL,
  SINGLE_ITEM_SCORE,
  MAX_AUTO_SCORE,
} = require("../constants/scoring.js");
const { paletteFits, BRIGHT_COLOURS } = require("../utils/colorPalettes.js");
const { isPatterned } = require("./styleColorService.js");
const { pairAdjustmentTotal } = require("./proportionRules.js");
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

// The score of two actual items: their pair score plus the proportion
// changes for these two pieces, kept between 0 and 100. Undefined for a
// pair that can't be matched.
function getItemPairScore(baselineMatrix, adjustments, itemA, itemB) {
  const score = getPairScore(baselineMatrix, adjustments, itemA.subtype, itemB.subtype);

  if (score === undefined) {
    return undefined;
  }

  return clampScore(score + pairAdjustmentTotal(itemA, itemB));
}

function distinctColours(items) {
  return [...new Set(items.flatMap((item) => item.colors || []))];
}

// The entry for `count` in a per-level list, using the last entry for
// anything past the end.
function entryFor(list, count) {
  return list[Math.min(count, list.length - 1)];
}

// Score for the outfit's number of distinct colours at the user's colour
// level.
function computeColourCountScore(colours, level) {
  return entryFor(COLOUR_COUNT_SCORES[level], Math.max(colours.length, 1) - 1);
}

// Best tier score among the level's palettes the colours fit. 0 if they fit
// none (the palette check means an automatic outfit always fits one).
function computePaletteTierScore(colours, colorRules) {
  const tierScores = PALETTE_TIER_SCORES[colorRules.level];

  return colorRules.palettes
    .filter((palette) => paletteFits(palette, colours))
    .reduce((best, palette) => Math.max(best, tierScores[palette.tier]), 0);
}

function computeBrightAdjustment(colours, level) {
  const brightCount = colours.filter((colour) => BRIGHT_COLOURS.includes(colour)).length;

  return entryFor(BRIGHT_COLOUR_ADJUSTMENTS[level], brightCount);
}

// Pattern echo: the change for how many distinct colours the outfit's other
// items add that aren't in its patterned item. 0 for an outfit with no
// patterned item (the pattern check allows at most one).
function computePatternEchoAdjustment(items, patternLevel = DEFAULT_PATTERN_LEVEL) {
  const patterned = items.find(isPatterned);

  if (!patterned) {
    return 0;
  }

  const patternColours = new Set(patterned.colors || []);
  const newColourCount = distinctColours(items.filter((item) => item !== patterned)).filter(
    (colour) => !patternColours.has(colour)
  ).length;

  return entryFor(PATTERN_ECHO_ADJUSTMENTS[patternLevel], newColourCount);
}

// Average of the colour-count and palette tier scores, plus the
// bright-colour and pattern echo adjustments, kept between 0 and 100. Not
// rounded. `colorRules` is the user's resolved level
// (utils/colorPalettes.js getColorRules); `patternLevel` is
// Preferences.pattern.
function computeColourScore(items, colorRules, patternLevel = DEFAULT_PATTERN_LEVEL) {
  const colours = distinctColours(items);
  const { level } = colorRules;

  const average =
    (computeColourCountScore(colours, level) + computePaletteTierScore(colours, colorRules)) / 2;

  return clampScore(
    average +
      computeBrightAdjustment(colours, level) +
      computePatternEchoAdjustment(items, patternLevel)
  );
}

// 70% average + 30% lowest of every scoreable pair, not rounded - unless a
// pair is below MIN_PAIR_SCORE, in which case it's that pair's score. Null
// for an outfit with no scoreable pairs (a single item).
function computePairBlend(items, baselineMatrix, adjustments) {
  const pairScores = [];

  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const score = getItemPairScore(baselineMatrix, adjustments, items[i], items[j]);

      if (score !== undefined) {
        pairScores.push(score);
      }
    }
  }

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

  return combineScores(
    pairBlend,
    computeColourScore(items, context.colorRules, context.patternLevel),
    computeTextureScore(items)?.score
  );
}

module.exports = {
  clampScore,
  clampAdjustment,
  getPairScore,
  getItemPairScore,
  computeColourCountScore,
  computePaletteTierScore,
  computeBrightAdjustment,
  computePatternEchoAdjustment,
  computeColourScore,
  computePairBlend,
  combineScores,
  computeOutfitScore,
};
