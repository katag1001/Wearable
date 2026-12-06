const test = require("node:test");
const assert = require("node:assert/strict");

const { isBlueJeans, withoutBlueJeans } = require("../services/jeansRule.js");
const { colourFit } = require("../services/colourLevelService.js");
const { jeansScoreCap, computeOutfitScore } = require("../services/outfitScoreService.js");
const { JEANS_SUBTYPES, JEANS_MISFIT_SCORE_CAP } = require("../constants/jeansRules.js");
const { MAX_AUTO_SCORE } = require("../constants/scoring.js");

const jeans = (overrides = {}) => ({
  type: "bottom",
  subtype: "Straight leg jeans",
  fabric: "Denim",
  colors: ["Light Blue"],
  pattern: "Plain",
  ...overrides,
});
const top = (...colors) => ({ type: "top", subtype: "Short t-shirt", colors, pattern: "Plain" });

// Made-up palettes, so results don't depend on the real palette file.
const palette = (colours, mark = "colour", tier = "common") => ({ id: colours.join("-"), tier, mark, levels: [3], colours });
const rules = (palettes, maxColors = { neutral: null, colour: null, bright: null }) => ({ palettes, maxColors, level: 3 });

test("JEANS_SUBTYPES has every bottom named '... jeans'", () => {
  assert.ok(JEANS_SUBTYPES.includes("Mom jeans"));
  assert.ok(JEANS_SUBTYPES.includes("Wide leg jeans"));
  assert.ok(JEANS_SUBTYPES.every((name) => /jeans$/i.test(name)));
});

test("blue jeans: a denim bottom in Light Blue, Dark Blue and / or Navy, Plain or Simple", () => {
  assert.equal(isBlueJeans(jeans()), true);
  assert.equal(isBlueJeans(jeans({ colors: ["Navy"] })), true);
  assert.equal(isBlueJeans(jeans({ colors: ["Light Blue", "Dark Blue"], pattern: "Simple" })), true);
  assert.equal(isBlueJeans(jeans({ pattern: undefined })), true);
  // Denim skirts and shorts count through their fabric.
  assert.equal(isBlueJeans(jeans({ subtype: "Mini skirt" })), true);
  assert.equal(isBlueJeans(jeans({ subtype: "Denim shorts" })), true);
});

test("a jeans subtype is always denim, whatever its fabric", () => {
  assert.equal(isBlueJeans(jeans({ fabric: "" })), true);
  assert.equal(isBlueJeans(jeans({ fabric: "Cotton / plain woven" })), true);
  assert.equal(isBlueJeans(jeans({ subtype: "Mini skirt", fabric: "Cotton / plain woven" })), false);
});

test("not blue jeans: other colours, a real pattern, or not a bottom", () => {
  assert.equal(isBlueJeans(jeans({ colors: ["Black"] })), false);
  assert.equal(isBlueJeans(jeans({ colors: ["Light Blue", "White"], pattern: "Simple" })), false);
  assert.equal(isBlueJeans(jeans({ colors: ["Bright Blue"] })), false);
  assert.equal(isBlueJeans(jeans({ pattern: "Embroidered" })), false);
  assert.equal(isBlueJeans(jeans({ colors: [] })), false);
  assert.equal(isBlueJeans({ ...jeans(), type: "top", subtype: "Denim shirt" }), false);
  assert.equal(isBlueJeans({ ...jeans(), type: "outer", subtype: "Denim jacket" }), false);
});

test("withoutBlueJeans drops only the blue jeans", () => {
  const black = jeans({ colors: ["Black"] });

  assert.deepEqual(withoutBlueJeans([top("Cream"), jeans(), black]), [top("Cream"), black]);
});

test("colourFit: blue jeans that fit the palette pass normally", () => {
  const fit = colourFit([top("Cream"), jeans()], rules([palette(["Cream", "Light Blue"])]));

  assert.equal(fit.passes, true);
  assert.equal(fit.jeansMisfit, undefined);
});

test("colourFit: blue jeans outside every palette still pass, marked as a misfit", () => {
  const fit = colourFit([top("Orange"), jeans()], rules([palette(["Orange", "Cream"], "bright")]));

  assert.equal(fit.passes, true);
  assert.equal(fit.jeansMisfit, true);
  assert.equal(fit.mark, "bright"); // judged on the top alone
});

test("colourFit: blue jeans pushing an outfit over the colour cap are a misfit", () => {
  const capped = rules([palette(["Cream", "Tan", "Light Blue"], "neutral")], { neutral: 2, colour: 2, bright: 2 });
  const fit = colourFit([top("Cream", "Tan"), jeans()], capped);

  assert.equal(fit.passes, true);
  assert.equal(fit.jeansMisfit, true);
});

test("colourFit: the other pieces must still go together", () => {
  const cardigan = { type: "top", subtype: "Light cardigan", colors: ["Fuchsia"] };
  const fit = colourFit([top("Orange"), cardigan, jeans()], rules([palette(["Orange", "Cream"])]));

  assert.equal(fit.passes, false);
});

test("colourFit: black jeans get no help", () => {
  const fit = colourFit([top("Orange"), jeans({ colors: ["Black"] })], rules([palette(["Orange", "Cream"])]));

  assert.equal(fit.passes, false);
});

test("jeansScoreCap: 70 for a colour or pattern misfit, otherwise the usual maximum", () => {
  const noBlue = rules([palette(["Orange", "Brown", "Cream"])]);
  const withBlue = rules([palette(["Orange", "Brown", "Cream", "Light Blue"])]);
  const stripe = { type: "top", subtype: "Short t-shirt", colors: ["Brown", "Cream"], pattern: "Bold stripe" };

  assert.equal(jeansScoreCap([top("Orange"), jeans()], noBlue, 3), JEANS_MISFIT_SCORE_CAP);
  assert.equal(jeansScoreCap([top("Orange"), jeans()], withBlue, 3), MAX_AUTO_SCORE);
  // Fits the palette, but not the stripe's colours at pattern level 1.
  assert.equal(jeansScoreCap([stripe, jeans()], withBlue, 1), JEANS_MISFIT_SCORE_CAP);
  assert.equal(jeansScoreCap([stripe, jeans()], withBlue, 4), MAX_AUTO_SCORE);
});

test("computeOutfitScore caps a misfit at 70", () => {
  const items = [top("Orange"), jeans()];
  const baselineMatrix = {
    "Short t-shirt": { "Short t-shirt": null, "Straight leg jeans": 95 },
    "Straight leg jeans": { "Short t-shirt": 95, "Straight leg jeans": null },
  };
  const context = { baselineMatrix, adjustments: new Map(), patternLevel: 3 };

  assert.equal(computeOutfitScore(items, { ...context, colorRules: rules([palette(["Orange", "Cream"])]) }), 70);
  assert.ok(computeOutfitScore(items, { ...context, colorRules: rules([palette(["Orange", "Light Blue"])]) }) > 70);
});
