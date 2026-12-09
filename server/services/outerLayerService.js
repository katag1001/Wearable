// server/services/outerLayerService.js
//
// The colour rule for neutral outer outers. Pure - no DB access. Lists and
// the cap: constants/outerLayers.js.
//
// A NEUTRAL outer outer is plain and only in NEUTRAL_OUTER_COLOURS (black,
// white, cream, tan). If the outfit fails the colour rules only because of
// it - the same outfit without the neutral outer outers passes - it still
// passes, as a "misfit":
//  - its colour score is the colour score of the pieces under it;
//  - its whole score is capped at NEUTRAL_OUTER_SCORE_CAP, so an outer
//    outer that properly fits the colours always scores higher.
// The jeans rule's cap (outfitScoreService.jeansScoreCap) still applies on
// top. Used wherever an automatic outfit's colour is judged: the score
// (autoOutfitScore.js) and the final check (outfitEvaluator.validateOutfit).

const {
  NEUTRAL_OUTER_COLOURS,
  NEUTRAL_OUTER_PATTERN,
  NEUTRAL_OUTER_SCORE_CAP,
} = require("../constants/outerLayers.js");
const { MAX_AUTO_SCORE, DEFAULT_PATTERN_LEVEL } = require("../constants/scoring.js");
const { isOuterOuter } = require("./layerVisibility.js");
const { passesColorCheck } = require("./styleColorService.js");
const { computeColourScore, jeansScoreCap } = require("./outfitScoreService.js");

const isNeutralOuter = (item) =>
  isOuterOuter(item) &&
  (item.pattern || NEUTRAL_OUTER_PATTERN) === NEUTRAL_OUTER_PATTERN &&
  (item.colors || []).length > 0 &&
  item.colors.every((colour) => NEUTRAL_OUTER_COLOURS.includes(colour));

const withoutNeutralOuters = (items) => items.filter((item) => !isNeutralOuter(item));

// True when the outfit only fails the colour rules because of its neutral
// outer outer(s).
function isNeutralOuterMisfit(items, colorRules) {
  return (
    items.some(isNeutralOuter) &&
    !passesColorCheck(items, colorRules) &&
    passesColorCheck(withoutNeutralOuters(items), colorRules)
  );
}

// The colour rules, with the neutral outer outer let through.
const passesOuterColourCheck = (items, colorRules) =>
  passesColorCheck(items, colorRules) || isNeutralOuterMisfit(items, colorRules);

// The colour score: a misfit gets the score of the pieces under the outer.
function outerColourScore(items, colorRules, patternLevel = DEFAULT_PATTERN_LEVEL) {
  const scored = isNeutralOuterMisfit(items, colorRules) ? withoutNeutralOuters(items) : items;

  return computeColourScore(scored, colorRules, patternLevel);
}

// The highest whole score: the jeans cap, and NEUTRAL_OUTER_SCORE_CAP for a
// misfit.
function outerScoreCap(items, colorRules, patternLevel = DEFAULT_PATTERN_LEVEL) {
  const misfit = isNeutralOuterMisfit(items, colorRules);
  const jeansCap = jeansScoreCap(misfit ? withoutNeutralOuters(items) : items, colorRules, patternLevel);

  return Math.min(jeansCap, misfit ? NEUTRAL_OUTER_SCORE_CAP : MAX_AUTO_SCORE);
}

module.exports = {
  isNeutralOuter,
  withoutNeutralOuters,
  isNeutralOuterMisfit,
  passesOuterColourCheck,
  outerColourScore,
  outerScoreCap,
};
