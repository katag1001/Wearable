const test = require("node:test");
const assert = require("node:assert/strict");

const {
  resolvePatternLevel,
  patternMeta,
  pairMinLevel,
  patternFailure,
  passesPatternCheck,
} = require("../services/patternLevelService.js");
const { PATTERNS, PATTERN_META, PLAIN } = require("../constants/patternRules.js");

const piece = (pattern, colors = ["Black"], extra = {}) => ({ pattern, colors, ...extra });
const pair = (a, b) => pairMinLevel(patternMeta(a), patternMeta(b));

test("every pattern in the list has a group, and every group a pattern in the list", () => {
  PATTERNS.filter((p) => p !== PLAIN).forEach((p) => assert.ok(PATTERN_META[p], p));
  Object.keys(PATTERN_META).forEach((p) => assert.ok(PATTERNS.includes(p), p));
});

test("resolvePatternLevel reads 1-5, numeric strings and the old min / mid / max", () => {
  assert.equal(resolvePatternLevel(2), 2);
  assert.equal(resolvePatternLevel("4"), 4);
  assert.deepEqual(["min", "mid", "max"].map(resolvePatternLevel), [1, 3, 5]);
  assert.equal(resolvePatternLevel(null), 3);
  assert.equal(resolvePatternLevel(9), 3);
});

test("pairMinLevel: the pair chart", () => {
  assert.equal(pair("Lace/broderie", "Leopard"), 2);
  assert.equal(pair("Graphic/slogan", "Bold stripe"), 2);
  assert.equal(pair("Pin stripe", "Plaid"), 3);
  assert.equal(pair("Pin stripe", "Small dot"), 4);
  assert.equal(pair("Pin stripe", "Bold stripe"), 4);
  assert.equal(pair("Check", "Houndstooth"), 4);
  assert.equal(pair("Small dot", "Plaid"), 4);
  assert.equal(pair("Bold dot", "Plaid"), 5);
  assert.equal(pair("Pin stripe", "Leopard"), 4);
  assert.equal(pair("Bold stripe", "Small floral"), 5);
  assert.equal(pair("Leopard", "Zebra"), 5);
  assert.equal(pair("Camo", "Bold floral"), 5);
  assert.equal(pair("Check", "Check"), null);
  assert.equal(pair("Lace/broderie", "Lace/broderie"), 2);
  assert.equal(pair("Graphic/slogan", "Graphic/slogan"), 2);
});

test("old pattern names read as the closest new one", () => {
  assert.equal(patternMeta("Animal print").name, "Leopard");
  assert.equal(patternMeta("Stripe").name, "Bold stripe");
});

test("level 1: one patterned piece, lace and slogans included", () => {
  assert.equal(passesPatternCheck([piece("Pin stripe", ["Navy", "White"]), piece(PLAIN, ["Navy"])], 1), true);
  assert.equal(passesPatternCheck([piece("Pin stripe"), piece("Lace/broderie")], 1), false);
});

test("levels 2-5: how many patterned pieces", () => {
  // Level 2: one pattern plus a lace, embroidery or slogan piece.
  assert.equal(passesPatternCheck([piece("Leopard"), piece("Lace/broderie")], 2), true);
  assert.equal(passesPatternCheck([piece("Pin stripe"), piece("Bold dot")], 2), false);
  // Two patterns plus lace only at level 5.
  const three = [piece("Pin stripe"), piece("Plaid"), piece("Lace/broderie")];
  assert.equal(passesPatternCheck(three, 4), false);
  assert.equal(passesPatternCheck(three, 5), true);
});

test("levels 1-3: every other piece keeps to the pattern's colour families", () => {
  const floral = piece("Small floral", ["Brown", "Black"]);

  // Camel is in Brown's family; Grey in Black's.
  assert.equal(passesPatternCheck([floral, piece(PLAIN, ["Camel"]), piece(PLAIN, ["Grey"])], 1), true);
  assert.equal(passesPatternCheck([floral, piece(PLAIN, ["Bright Red"])], 3), false);
  // Free from level 4.
  assert.equal(passesPatternCheck([floral, piece(PLAIN, ["Bright Red"])], 4), true);
});

test("levels 1-3: patterned pieces are checked too, a one-colour pattern sets no limit", () => {
  const stripe = piece("Pin stripe", ["Brown", "Cream"]);

  assert.equal(passesPatternCheck([stripe, piece("Lace/broderie", ["Black", "White"])], 2), false);
  assert.equal(passesPatternCheck([piece("Lace/broderie", ["Black"]), piece(PLAIN, ["Bright Red"])], 1), true);
});

test("levels 1-3: blues are fine on denim, and coats are left out", () => {
  const zebra = piece("Zebra", ["White", "Black"]);

  assert.equal(passesPatternCheck([zebra, piece(PLAIN, ["Light Blue"], { fabric: "Denim" })], 1), true);
  assert.equal(passesPatternCheck([zebra, piece(PLAIN, ["Light Blue"])], 1), false);
  assert.equal(passesPatternCheck([zebra, piece(PLAIN, ["Camel"], { type: "outer", subtype: "Wool coat" })], 1), true);
});

test("level 4: two patterns need a main colour in the other", () => {
  const stripe = piece("Pin stripe", ["Brown", "Cream"]);

  assert.equal(passesPatternCheck([stripe, piece("Plaid", ["Brown", "Navy"])], 4), true);
  assert.equal(passesPatternCheck([stripe, piece("Plaid", ["Navy", "Green"])], 4), false);
});

test("level 5: two patterns share a colour family; never two busy patterns from level 3", () => {
  assert.equal(passesPatternCheck([piece("Zebra", ["White", "Black"]), piece("Bold stripe", ["Bright Pink", "White"])], 5), true);
  assert.equal(passesPatternCheck([piece("Zebra", ["White", "Black"]), piece("Pin stripe", ["Brown", "Cream"])], 5), false);

  const busy = [piece("Plaid", ["Brown", "Navy", "Light Blue"]), piece("Check", ["Brown", "Light Blue", "White"])];
  assert.equal(passesPatternCheck(busy, 4), false);
  assert.equal(passesPatternCheck(busy, 5), false);
});

test("patternFailure says why", () => {
  assert.equal(patternFailure([piece("Pin stripe"), piece("Bold dot")], 1), "too many patterns");
  assert.equal(patternFailure([piece("Check"), piece("Check")], 5), "Check with Check");
  assert.equal(patternFailure([piece(PLAIN), piece(PLAIN)], 1), null);
});
