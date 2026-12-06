const test = require("node:test");
const assert = require("node:assert/strict");

const {
  resolvePatternLevel,
  patternMeta,
  pairMinLevel,
  patternFailure,
  passesPatternCheck,
  savedPattern,
  sharesColour,
  computePatternEchoAdjustment,
  jeansPatternMisfit,
} = require("../services/patternLevelService.js");
const { PATTERNS, STORED_PATTERNS, PATTERN_META, PLAIN, SIMPLE } = require("../constants/patternRules.js");

const piece = (pattern, colors = ["Black"], extra = {}) => ({ pattern, colors, ...extra });
const plain = (...colors) => piece(PLAIN, colors);
const pair = (a, b) => pairMinLevel(patternMeta(a), patternMeta(b));
// The pattern levels (1-5) an outfit passes at.
const passesAt = (items) => [1, 2, 3, 4, 5].filter((level) => passesPatternCheck(items, level));

test("every pattern in the list has a group, and every group a pattern in the list", () => {
  PATTERNS.filter((p) => p !== PLAIN).forEach((p) => assert.ok(PATTERN_META[p], p));
  Object.keys(PATTERN_META).forEach((p) => assert.ok(STORED_PATTERNS.includes(p), p));
});

test("Simple is never offered to Gemini", () => {
  assert.equal(PATTERNS.includes(SIMPLE), false);
});

test("resolvePatternLevel reads 1-5, numeric strings and the old min / mid / max", () => {
  assert.equal(resolvePatternLevel(2), 2);
  assert.equal(resolvePatternLevel("4"), 4);
  assert.deepEqual(["min", "mid", "max"].map(resolvePatternLevel), [1, 3, 5]);
  assert.equal(resolvePatternLevel(null), 3);
  assert.equal(resolvePatternLevel(9), 3);
});

test("old pattern names read as the closest new one", () => {
  assert.equal(patternMeta("Animal print").name, "Leopard");
  assert.equal(patternMeta("Stripe").name, "Bold stripe");
});

test("savedPattern: a 2+ colour piece called Plain is saved as Simple", () => {
  assert.equal(savedPattern(PLAIN, ["Black", "White"]), SIMPLE);
  assert.equal(savedPattern(undefined, ["Grey", "Cream"]), SIMPLE);
  assert.equal(savedPattern(PLAIN, ["Black"]), PLAIN);
  // Back to Plain when it's left with one colour.
  assert.equal(savedPattern(SIMPLE, ["Navy"]), PLAIN);
  // A real pattern is kept, whatever its colours.
  assert.equal(savedPattern("Pin stripe", ["Navy", "White"]), "Pin stripe");
  assert.equal(savedPattern("Lace/broderie", ["Black"]), "Lace/broderie");
});

test("pairMinLevel: the pair chart", () => {
  // Lace, embroidery and slogans: with anything from level 2.
  assert.equal(pair("Lace/broderie", "Leopard"), 2);
  assert.equal(pair("Graphic/slogan", "Bold stripe"), 2);
  assert.equal(pair("Lace/broderie", "Lace/broderie"), 2);
  // Simple: with Simple from 3, with a real pattern from 4.
  assert.equal(pair(SIMPLE, SIMPLE), 3);
  assert.equal(pair(SIMPLE, "Zebra"), 4);
  assert.equal(pair(SIMPLE, "Embroidered"), 2);
  // Two classics: level 4 (dots with checks the same size: 5).
  assert.equal(pair("Pin stripe", "Plaid"), 4);
  assert.equal(pair("Pin stripe", "Bold stripe"), 4);
  assert.equal(pair("Check", "Houndstooth"), 4);
  assert.equal(pair("Small dot", "Plaid"), 4);
  assert.equal(pair("Bold dot", "Plaid"), 5);
  // Bold with a small classic 4, with a large classic or bold 5.
  assert.equal(pair("Pin stripe", "Leopard"), 4);
  assert.equal(pair("Bold stripe", "Small floral"), 5);
  assert.equal(pair("Leopard", "Zebra"), 5);
  // Never the same real pattern twice.
  assert.equal(pair("Check", "Check"), null);
});

test("how many patterns: one up to level 3, two from 4, plus lace at 5", () => {
  const stripe = piece("Pin stripe", ["Navy"]);
  const dots = piece("Bold dot", ["Navy"]);
  const lace = piece("Lace/broderie", ["Navy"]);

  // Level 1: one patterned piece, lace included.
  assert.deepEqual(passesAt([stripe, lace]), [2, 3, 4, 5]);
  // Two real patterns only from level 4.
  assert.deepEqual(passesAt([stripe, dots]), [4, 5]);
  // Two patterns plus lace only at level 5.
  assert.deepEqual(passesAt([stripe, dots, lace]), [5]);
});

test("Simple counts as a pattern: two Simple pieces from level 3, with a real pattern from 4", () => {
  const polo = piece(SIMPLE, ["Grey", "Cream"]);
  const skirt = piece(SIMPLE, ["Black", "White"]);

  assert.equal(passesPatternCheck([polo, plain("Grey")], 1), true);
  // They share a colour: cream and white are close shades.
  assert.deepEqual(passesAt([polo, skirt]), [3, 4, 5]);
  // No colour in common: only at level 5.
  assert.deepEqual(passesAt([piece(SIMPLE, ["Tan", "Brown"]), skirt]), [5]);

  // A black and white Simple skirt with a pink and white stripe: they share white.
  assert.deepEqual(passesAt([skirt, piece("Bold stripe", ["Bright Pink", "White"])]), [4, 5]);
});

test("levels 2-3: a Simple piece whose main colour fits the pattern counts as plain", () => {
  const stripe = piece("Bold stripe", ["Brown", "Cream"]);
  // Tan (a close shade of brown) with a grey trim.
  const trousers = piece(SIMPLE, ["Tan", "Grey"]);

  assert.deepEqual(passesAt([stripe, trousers]), [2, 3, 4, 5]);
  // Not at level 1: one patterned piece.
  assert.equal(patternFailure([stripe, trousers], 1), "too many patterns");

  // A main colour that doesn't fit: still a pattern, so from level 4.
  assert.deepEqual(passesAt([stripe, piece(SIMPLE, ["Bright Red", "Cream"])]), [4, 5]);
});

test("a just black and white Simple piece never counts as plain", () => {
  const skirt = piece(SIMPLE, ["Black", "White"]);
  const blouse = piece("Bold floral", ["Brown", "Black"]);

  assert.deepEqual(passesAt([skirt, blouse]), [4, 5]);
});

test("levels 1-2: the other pieces keep to the pattern's colourway", () => {
  const stripe = piece("Bold stripe", ["Bright Pink", "White"]);

  assert.equal(passesPatternCheck([stripe, plain("White")], 1), true);
  assert.equal(passesPatternCheck([stripe, plain("Fuchsia")], 1), true); // close shade
  assert.equal(passesPatternCheck([stripe, plain("Black")], 2), false);

  // A colour (not neutral) family holding all its colours comes in.
  const blues = piece("Bold stripe", ["Navy", "Light Blue"]);
  assert.equal(passesPatternCheck([blues, plain("Bright Blue")], 2), true);
  assert.equal(passesPatternCheck([blues, plain("Grey")], 2), false);
});

test("close shades: camel with brown, white with a cream pattern", () => {
  assert.equal(passesPatternCheck([piece("Bold stripe", ["Brown", "Cream"]), plain("Camel")], 1), true);
  assert.equal(passesPatternCheck([piece("Bold stripe", ["Cream", "Tan"]), plain("White")], 1), true);
  // One way only: a white pattern doesn't let in cream.
  assert.equal(passesPatternCheck([piece("Bold stripe", ["White", "Bright Red"]), plain("Cream")], 1), false);
});

test("a 3+ colour pattern allows only its own colours at level 1", () => {
  const plaid = piece("Plaid", ["Brown", "Navy", "Light Blue"]);

  assert.deepEqual(passesAt([plaid, plain("Camel")]), [2, 3, 4, 5]);
  assert.deepEqual(passesAt([plaid, plain("Navy")]), [1, 2, 3, 4, 5]);
});

test("the neutral families never widen a colourway", () => {
  // Navy and brown are both Dark neutrals, but burgundy doesn't come in at 1-2.
  const check = piece("Plaid", ["Navy", "Brown"]);

  assert.deepEqual(passesAt([check, plain("Burgundy")]), [3, 4, 5]);
});

test("level 3: colour families - black with dark colours, not with pale ones", () => {
  assert.deepEqual(passesAt([piece("Bold stripe", ["Brown", "Cream"]), plain("Black")]), [3, 4, 5]);
  assert.deepEqual(passesAt([piece("Bold stripe", ["Bright Pink", "White"]), plain("Black")]), [4, 5]);
  assert.deepEqual(passesAt([piece("Small floral", ["Baby Pink", "White"]), plain("Black")]), [4, 5]);
});

test("levels 1-2: a black / white / grey pattern keeps the outfit to black, white and grey", () => {
  const zebra = piece("Zebra", ["White", "Black"]);
  const greyCheck = piece("Check", ["Grey", "Black"]);

  assert.equal(passesPatternCheck([zebra, plain("Grey")], 1), true);
  assert.equal(passesPatternCheck([greyCheck, plain("White")], 1), true);
  assert.equal(passesPatternCheck([zebra, plain("Bright Red")], 2), false);
  assert.equal(passesPatternCheck([greyCheck, plain("Navy")], 2), false);
  // From level 3, colour families: navy is in Black's.
  assert.equal(passesPatternCheck([greyCheck, plain("Navy")], 3), true);
});

test("quiet patterns (pin stripe, small dot, 2 colours at most) are a step looser", () => {
  const pin = piece("Pin stripe", ["Navy", "White"]);
  const bold = piece("Bold stripe", ["Navy", "White"]);

  // Families at level 2: grey is in white's and navy's families.
  assert.equal(passesPatternCheck([pin, plain("Grey")], 2), true);
  assert.equal(passesPatternCheck([bold, plain("Grey")], 2), false);
  // No limit from level 3.
  assert.equal(passesPatternCheck([pin, plain("Camel")], 3), true);
  assert.equal(passesPatternCheck([bold, plain("Camel")], 3), false);

  // With 3 colours it follows the normal rules.
  const busyPin = piece("Pin stripe", ["Navy", "White", "Bright Red"]);
  assert.equal(passesPatternCheck([busyPin, plain("Camel")], 3), false);
});

test("quiet patterns, lace, embroidery and slogans don't trigger the black and white rule", () => {
  // Navy is in black's family: fine at level 2 for a pin stripe, not a zebra.
  assert.equal(passesPatternCheck([piece("Pin stripe", ["Black", "White"]), plain("Navy")], 2), true);
  assert.equal(passesPatternCheck([piece("Zebra", ["Black", "White"]), plain("Navy")], 2), false);
});

test("Simple, lace, embroidery and slogans never limit the other colours", () => {
  const red = plain("Bright Red");

  assert.equal(passesPatternCheck([piece(SIMPLE, ["Grey", "Cream"]), red], 1), true);
  assert.equal(passesPatternCheck([piece("Graphic/slogan", ["White", "Black"]), red], 1), true);
  assert.equal(passesPatternCheck([piece("Lace/broderie", ["Black", "White"]), red], 1), true);
  assert.equal(passesPatternCheck([piece("Embroidered", ["Navy", "Cream"]), red], 1), true);
});

const blueJeans = (colors = ["Light Blue"], pattern = PLAIN) =>
  piece(pattern, colors, { type: "bottom", subtype: "Straight leg jeans", fabric: "Denim" });

test("levels 1-3: blue jeans never break a pattern's colours (a misfit instead), and coats are left out", () => {
  const stripe = piece("Bold stripe", ["Brown", "Cream"]);

  assert.deepEqual(passesAt([stripe, blueJeans()]), [1, 2, 3, 4, 5]);
  assert.equal(jeansPatternMisfit([stripe, blueJeans()], 1), true);
  assert.equal(jeansPatternMisfit([stripe, blueJeans()], 4), false); // no colour limit from level 4
  assert.equal(passesPatternCheck([stripe, plain("Light Blue")], 1), false);
  assert.equal(passesPatternCheck([stripe, piece(PLAIN, ["Bright Red"], { type: "outer", subtype: "Wool coat" })], 1), true);
});

test("blue jeans that fit the pattern's colours aren't a misfit", () => {
  const stripe = piece("Bold stripe", ["Navy", "White"]);

  assert.equal(jeansPatternMisfit([stripe, blueJeans(["Navy"])], 1), false);
});

test("the old denim free pass is gone for anything but blue jeans", () => {
  const stripe = piece("Bold stripe", ["Brown", "Cream"]);
  const denimShirt = piece(PLAIN, ["Light Blue"], { type: "top", subtype: "Denim shirt", fabric: "Denim" });
  const blackJeans = piece(PLAIN, ["Black"], { type: "bottom", subtype: "Skinny jeans", fabric: "Denim" });

  assert.equal(passesPatternCheck([stripe, denimShirt], 1), false);
  assert.equal(passesPatternCheck([stripe, blackJeans], 1), false);
});

test("a black / white / grey pattern gives blue jeans a free pass (no misfit)", () => {
  const breton = piece("Bold stripe", ["Black", "White"]);

  assert.deepEqual(passesAt([breton, blueJeans(["Dark Blue"])]), [1, 2, 3, 4, 5]);
  [1, 2, 3].forEach((level) => assert.equal(jeansPatternMisfit([breton, blueJeans()], level), false));
  // Another colour is still blocked at levels 1-2.
  assert.equal(passesPatternCheck([breton, blueJeans(), plain("Bright Red")], 1), false);
});

test("two-tone blue jeans (Simple) count as plain", () => {
  const floral = piece("Bold floral", ["Light Blue", "Dark Blue", "White"]);
  const twoTone = blueJeans(["Light Blue", "Dark Blue"], SIMPLE);

  assert.deepEqual(passesAt([floral, twoTone]), [1, 2, 3, 4, 5]);
  assert.equal(passesPatternCheck([piece("Bold floral", ["Baby Pink", "Green"]), twoTone], 1), true);
});

test("the pattern echo leaves blue jeans out", () => {
  const stripe = piece("Bold stripe", ["Brown", "Cream"]);

  assert.equal(computePatternEchoAdjustment([stripe, blueJeans()], 1), computePatternEchoAdjustment([stripe], 1));
  assert.equal(computePatternEchoAdjustment([stripe, blueJeans(), plain("Brown")], 5), computePatternEchoAdjustment([stripe, plain("Brown")], 5));
});

test("level 4: two patterns share a colour (or close shade); level 5: no colour check", () => {
  const stripe = piece("Pin stripe", ["Brown", "Cream"]);

  assert.deepEqual(passesAt([stripe, piece("Plaid", ["Tan", "Navy"])]), [4, 5]); // tan ~ brown
  assert.deepEqual(passesAt([stripe, piece("Plaid", ["Navy", "Green"])]), [5]);
});

test("sharesColour looks both ways round", () => {
  const cream = piece("Bold stripe", ["Cream", "Grey"]);
  const white = piece("Zebra", ["White", "Black"]);

  assert.equal(sharesColour(cream, white), true);
  assert.equal(sharesColour(white, cream), true);
});

test("from level 4, never two busy (3+ colour) real patterns", () => {
  const busy = [piece("Plaid", ["Brown", "Navy", "Light Blue"]), piece("Pin stripe", ["Brown", "Light Blue", "White"])];

  assert.equal(passesPatternCheck(busy, 4), false);
  assert.equal(passesPatternCheck(busy, 5), false);
});

test("patternFailure says why", () => {
  assert.equal(patternFailure([piece("Pin stripe"), piece("Bold dot")], 1), "too many patterns");
  assert.equal(patternFailure([piece("Check"), piece("Check")], 5), "Check with Check");
  assert.equal(patternFailure([plain("Black"), plain("Black")], 1), null);
});

test("pattern echo: a Simple piece counts as plain", () => {
  // Only a Simple piece: no pattern, so no echo.
  assert.equal(computePatternEchoAdjustment([piece(SIMPLE, ["Black", "White"]), plain("Bright Red")], 4), 0);

  // Next to a real pattern, its colours count like a plain piece's.
  const stripe = piece("Pin stripe", ["Navy", "White"]);
  assert.equal(
    computePatternEchoAdjustment([stripe, piece(SIMPLE, ["Bright Red", "Navy"])], 4),
    computePatternEchoAdjustment([stripe, piece(PLAIN, ["Bright Red", "Navy"])], 4)
  );
});
