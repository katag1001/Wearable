const test = require("node:test");
const assert = require("node:assert/strict");

const { colourFit, countBrightPieces, brightAdjustmentFor, computeColourCountScore } = require("../services/colourLevelService.js");
const { getColorRules } = require("../utils/colorPalettes.js");

const piece = (...colors) => ({ colors });

test("countBrightPieces counts every bright colour on every piece, Bright Red included", () => {
  assert.equal(countBrightPieces([piece("Turquoise"), piece("Turquoise")]), 2);
  assert.equal(countBrightPieces([piece("Orange", "Fuchsia"), piece("Navy")]), 2);
  assert.equal(countBrightPieces([piece("Bright Red"), piece("Black")]), 1);
  assert.equal(countBrightPieces([piece("Navy"), piece("Light Blue")]), 0);
});

test("brightAdjustmentFor: rejected (null) from 2 at levels 1-2, a score change from level 3", () => {
  assert.deepEqual([0, 1, 2, 3].map((n) => brightAdjustmentFor(n, 1)), [0, 0, null, null]);
  assert.deepEqual([0, 1, 2, 3].map((n) => brightAdjustmentFor(n, 2)), [0, 0, null, null]);
  assert.deepEqual([0, 1, 2, 3].map((n) => brightAdjustmentFor(n, 3)), [0, 3, -15, -15]);
  assert.deepEqual([0, 1, 2, 3].map((n) => brightAdjustmentFor(n, 4)), [0, 3, 0, -10]);
  assert.deepEqual([0, 1, 2, 3].map((n) => brightAdjustmentFor(n, 5)), [0, 0, 0, 0]);
});

test("computeColourCountScore reads the mark's list, the last entry for anything more", () => {
  assert.equal(computeColourCountScore(2, 1, "neutral"), 75);
  assert.equal(computeColourCountScore(2, 5, "bright"), 75);
  assert.equal(computeColourCountScore(9, 5, "colour"), 60);
});

test("colourFit judges an all-quiet outfit by a neutral palette", () => {
  const fit = colourFit([piece("White", "Cream"), piece("Tan", "Camel")], getColorRules(1));

  assert.equal(fit.passes, true);
  assert.equal(fit.mark, "neutral");
});

test("colourFit: a bright outfit is capped by the bright cap", () => {
  // Turquoise + Navy + White fits an accent palette at level 1 (3 colours);
  // adding Cream puts it in no level 1 palette at all.
  assert.equal(colourFit([piece("Turquoise"), piece("Navy", "White")], getColorRules(1)).mark, "bright");
  assert.equal(colourFit([piece("Turquoise"), piece("Navy", "White", "Cream")], getColorRules(1)).passes, false);
});

test("colourFit: Black and White alone skip the palettes, a single piece always passes", () => {
  assert.equal(colourFit([piece("Black"), piece("White")], getColorRules(5)).blackWhite, true);
  assert.equal(colourFit([piece("Fuchsia", "Lime Green")], getColorRules(1)).single, true);
});

test("colourFit: the palettes from the batch tests (Brown with Grey, Olive with Brown) pass at level 1", () => {
  assert.equal(colourFit([piece("Brown"), piece("Grey")], getColorRules(1)).passes, true);
  assert.equal(colourFit([piece("Brown"), piece("Grey"), piece("Olive Green")], getColorRules(1)).passes, true);
  assert.equal(colourFit([piece("Dark Blue", "Grey"), piece("White"), piece("Light Blue")], getColorRules(1)).passes, true);
});
