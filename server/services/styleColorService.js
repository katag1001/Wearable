// server/services/styleColorService.js
//
// Pure pattern and colour checks for a finished candidate outfit's items.
// No DB access here. These are the two checks that (along with the matrix
// clique check in matrixService) make up validateOutfit's gate for
// auto-generated candidates - never applied to user-made outfits. The rules
// themselves live in patternLevelService.js (pattern, Preferences.pattern
// 1-5) and colourLevelService.js (colour, Preferences.colour 1-5).

const { colourFit } = require("./colourLevelService.js");
const { isPatterned, patternFailure, passesPatternCheck } = require("./patternLevelService.js");

// `colorRules` is the caller's already-resolved { palettes, maxColors, level }
// for their own Preferences.colour level (1-5) - see
// server/utils/colorPalettes.js.
function passesColorCheck(items, colorRules) {
  return colourFit(items, colorRules).passes;
}

module.exports = { isPatterned, patternFailure, passesPatternCheck, passesColorCheck };
