const test = require("node:test");
const assert = require("node:assert/strict");

const {
  isPatterned,
  patternFailure,
  passesPatternCheck,
  passesColorCheck,
} = require("../services/styleColorService.js");
const { getColorRules } = require("../utils/colorPalettes.js");

const colorRules = getColorRules(3);

const worn = (...patterns) => patterns.map((pattern) => ({ pattern }));

test("isPatterned is anything but Plain, and an item with no pattern counts as plain", () => {
  assert.equal(isPatterned({ pattern: "Stripe" }), true);
  assert.equal(isPatterned({ pattern: "Plain" }), false);
  assert.equal(isPatterned({}), false);
});

test("at min, a second patterned item fails whatever the patterns", () => {
  assert.equal(passesPatternCheck(worn("Stripe", "Plain", "Plain"), "min"), true);
  assert.equal(passesPatternCheck(worn("Stripe", "Floral"), "min"), false);
  assert.equal(passesPatternCheck(worn("Lace/broderie", "Lace/broderie"), "min"), false);
});

test("at mid and max, two patterns pass but three don't", () => {
  ["mid", "max"].forEach((level) => {
    assert.equal(passesPatternCheck(worn("Stripe", "Floral"), level), true);
    assert.equal(passesPatternCheck(worn("Stripe", "Floral", "Spots/dots"), level), false);
  });
});

test("the same pattern twice fails, except Lace/broderie", () => {
  assert.equal(passesPatternCheck(worn("Stripe", "Stripe"), "max"), false);
  assert.equal(passesPatternCheck(worn("Lace/broderie", "Lace/broderie"), "mid"), true);
});

test("a graphic print never goes with another pattern", () => {
  assert.equal(passesPatternCheck(worn("Graphic/slogan", "Stripe"), "max"), false);
  assert.equal(passesPatternCheck(worn("Graphic/slogan", "Plain"), "min"), true);
});

test("two bold patterns fail below max", () => {
  assert.equal(passesPatternCheck(worn("Floral", "Animal print"), "mid"), false);
  assert.equal(passesPatternCheck(worn("Floral", "Animal print"), "max"), true);
});

test("patternFailure says why, and defaults to the mid level", () => {
  assert.equal(patternFailure(worn("Stripe", "Floral"), "min"), "more than 1 patterned item");
  assert.equal(patternFailure(worn("Stripe", "Floral")), null);
});

test("passesColorCheck passes when all combined colours fit one shared palette", () => {
  const items = [{ colors: ["Cream", "Tan"] }, { colors: ["White"] }];

  assert.equal(passesColorCheck(items, colorRules), true);
});

test("passesColorCheck fails when no single palette covers every colour", () => {
  const items = [{ colors: ["Cream"] }, { colors: ["Neon Green"] }];

  assert.equal(passesColorCheck(items, colorRules), false);
});

const piece = (...colors) => ({ colors });

test("passesColorCheck caps by the calmest palette mark: 4 neutral colours at level 1, 5 at level 2", () => {
  const four = [piece("Cream", "Camel"), piece("Tan", "White")];
  const five = [piece("Cream", "Camel"), piece("Tan", "White", "Brown")];

  assert.equal(passesColorCheck(four, getColorRules(1)), true);
  assert.equal(passesColorCheck(five, getColorRules(1)), false);
  assert.equal(passesColorCheck(five, getColorRules(2)), true);
});

test("passesColorCheck: level 5 has no colour-count cap", () => {
  // 8 distinct colours, all from one real palette (a colour palette).
  const items = [piece("Cream", "Camel", "Tan", "Peach"), piece("Gold", "Olive Green", "Brown", "White")];

  assert.equal(passesColorCheck(items, getColorRules(5)), true);
  assert.equal(passesColorCheck(items, getColorRules(3)), false);
});

test("passesColorCheck: at levels 1-2 two bright pieces are rejected, even the same colour twice", () => {
  const tonal = [piece("Turquoise"), piece("Turquoise")];
  const withNavy = [piece("Turquoise"), piece("Navy")];

  [1, 2].forEach((level) => {
    assert.equal(passesColorCheck(tonal, getColorRules(level)), false);
    assert.equal(passesColorCheck(withNavy, getColorRules(level)), true);
  });

  // From level 3 two bright pieces only change the score.
  assert.equal(passesColorCheck(tonal, getColorRules(3)), true);
  // Bright Red counts too.
  assert.equal(passesColorCheck([piece("Bright Red"), piece("Bright Red")], getColorRules(1)), false);
});

test("passesColorCheck: Black and White alone pass at every level; Black with Navy only at 1-2", () => {
  [1, 2, 3, 4, 5].forEach((level) => {
    assert.equal(passesColorCheck([piece("Black"), piece("White")], getColorRules(level)), true);
    assert.equal(passesColorCheck([piece("Black"), piece("Navy")], getColorRules(level)), level <= 2);
  });
});

test("passesColorCheck: a single piece (a one-piece on its own) always passes", () => {
  assert.equal(passesColorCheck([piece("Fuchsia", "Orange", "Lime Green")], getColorRules(1)), true);
});
