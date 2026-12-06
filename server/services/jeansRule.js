// server/services/jeansRule.js
//
// Which pieces are "blue jeans" for the matching rules. Pure: no DB access.
// Numbers and lists: constants/jeansRules.js.
//
// Blue jeans = a bottom that's denim (Denim fabric, or any jeans subtype
// whatever its fabric), in only Light Blue / Dark Blue / Navy, Plain or
// Simple (a two-tone wash). Black jeans, coloured denim and patterned
// denim are ordinary trousers.
//
// Where the rule is used:
//  - colour (colourLevelService.colourFit): the outfit is checked with the
//    jeans counted; if it only fails because of them it still passes,
//    marked `jeansMisfit`.
//  - pattern (patternLevelService): blue jeans count as plain, are let
//    through a black / white / grey pattern freely, and through another
//    pattern's colours as a misfit (jeansPatternMisfit); they're left out
//    of the pattern echo.
//  - score (outfitScoreService.jeansScoreCap): a misfit caps the whole
//    automatic score at JEANS_MISFIT_SCORE_CAP.

const {
  JEANS_BLUES,
  DENIM_FABRIC,
  JEANS_SUBTYPES,
  JEANS_PATTERNS,
} = require("../constants/jeansRules.js");

const isDenim = (item) => item.fabric === DENIM_FABRIC || JEANS_SUBTYPES.includes(item.subtype);

// An item saved before pattern was a field has none, and counts as Plain.
const hasJeansPattern = (item) => !item.pattern || JEANS_PATTERNS.includes(item.pattern);

function isBlueJeans(item) {
  const colours = item?.colors || [];

  return (
    item?.type === "bottom" &&
    isDenim(item) &&
    colours.length > 0 &&
    colours.every((colour) => JEANS_BLUES.includes(colour)) &&
    hasJeansPattern(item)
  );
}

const hasBlueJeans = (items) => items.some(isBlueJeans);

const withoutBlueJeans = (items) => items.filter((item) => !isBlueJeans(item));

module.exports = { isBlueJeans, hasBlueJeans, withoutBlueJeans };
