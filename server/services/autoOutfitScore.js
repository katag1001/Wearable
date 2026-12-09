// server/services/autoOutfitScore.js
//
// The saved score of an automatic outfit. Pure - no DB access. Used by the
// outfit search (matchService.js) and by the step that puts outer outers
// over outfits (outerMatchService.js).
//
//  - scoreItemSet: the score of an outfit the app makes, or null when it
//    falls below a minimum: its pair blend below MIN_TYPE_SCORE, or its
//    colour score or final score below MIN_AUTO_SCORE. A single item has no
//    pairs and gets SINGLE_ITEM_SCORE.
//  - scoreWithoutMinimums: the same score with no minimum - for an outer
//    outer put over an outfit the user made, whose own pieces the app
//    doesn't judge.
//
// The pair blend leaves out an outer outer + a top it can't see
// (layerVisibility.js). A neutral outer outer that only fails the colour
// rules because of itself scores the colours under it and caps the score
// (outerLayerService.js); blue jeans that don't fit the colours cap it too.

const {
  MIN_AUTO_SCORE,
  MIN_TYPE_SCORE,
  SINGLE_ITEM_SCORE,
} = require("../constants/scoring.js");
const { computePairBlend, combineScores } = require("./outfitScoreService.js");
const { computeTextureScore } = require("./textureScoreService.js");
const { outerColourScore, outerScoreCap } = require("./outerLayerService.js");

// { pairBlend, colourScore, score } before any minimum; pairBlend null for
// a single item.
function scoreParts(itemSet, context) {
  const pairBlend = computePairBlend(itemSet, context.baselineMatrix, context.adjustments);

  if (pairBlend === null) {
    return { pairBlend, colourScore: null, score: SINGLE_ITEM_SCORE };
  }

  const colourScore = outerColourScore(itemSet, context.colorRules, context.patternLevel);
  const score = Math.min(
    combineScores(pairBlend, colourScore, computeTextureScore(itemSet)?.score),
    outerScoreCap(itemSet, context.colorRules, context.patternLevel)
  );

  return { pairBlend, colourScore, score };
}

function scoreItemSet(itemSet, context) {
  const { pairBlend, colourScore, score } = scoreParts(itemSet, context);

  if (pairBlend === null) {
    return score;
  }

  if (pairBlend < MIN_TYPE_SCORE || colourScore < MIN_AUTO_SCORE) {
    return null;
  }

  return score < MIN_AUTO_SCORE ? null : score;
}

const scoreWithoutMinimums = (itemSet, context) => scoreParts(itemSet, context).score;

module.exports = { scoreItemSet, scoreWithoutMinimums };
