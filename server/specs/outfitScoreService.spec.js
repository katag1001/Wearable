const test = require("node:test");
const assert = require("node:assert/strict");

const {
  clampScore,
  clampAdjustment,
  getPairScore,
  computePatternEchoAdjustment,
  computeColourScore,
  computePairBlend,
  combineScores,
  computeOutfitScore,
} = require("../services/outfitScoreService.js");
const { SINGLE_ITEM_SCORE, MAX_AUTO_SCORE } = require("../constants/scoring.js");

const baseline = {
  A: { A: null, B: 80, C: 80, D: 20 },
  B: { A: 80, B: null, C: 80, D: 80 },
  C: { A: 80, B: 80, C: null, D: 80 },
  D: { A: 20, B: 80, C: 80, D: null },
};

const item = (subtype, colors = ["Cream"]) => ({ subtype, colors });

// Made-up palettes, so scores don't depend on the real palette file.
const rules = (level, palettes) => ({ palettes, maxColors: { neutral: null, colour: null, bright: null }, level });
const palette = (tier, colours, mark = "colour") => ({ id: `test-${tier}-${mark}`, tier, mark, levels: [1, 2, 3, 4, 5], colours });

test("clampScore keeps a value between 0 and 100", () => {
  assert.equal(clampScore(-5), 0);
  assert.equal(clampScore(105), 100);
  assert.equal(clampScore(42), 42);
});

test("clampAdjustment stops an adjustment pushing baseline + adjustment past 100 or below 0", () => {
  assert.equal(clampAdjustment(95, 50), 5);
  assert.equal(clampAdjustment(10, -30), -10);
  assert.equal(clampAdjustment(50, 5), 5);
});

test("getPairScore is baseline + adjustment, kept within 0-100", () => {
  const adjustments = new Map([["A B", 15], ["A D", -50]]);

  assert.equal(getPairScore(baseline, adjustments, "A", "B"), 95);
  assert.equal(getPairScore(baseline, adjustments, "B", "A"), 95);
  assert.equal(getPairScore(baseline, adjustments, "A", "D"), 0);
  assert.equal(getPairScore(baseline, null, "A", "C"), 80);
});

test("getPairScore is undefined for a pair that can't be matched", () => {
  assert.equal(getPairScore(baseline, null, "A", "A"), undefined);
  assert.equal(getPairScore(baseline, null, "A", "Missing"), undefined);
});

test("computeColourScore averages count and tier, then adds the bright adjustment", () => {
  const palettes = [palette("common", ["Navy", "Cream", "Orange"], "bright")];
  const items = [item("A", ["Navy"]), item("B", ["Orange"]), item("C", ["Cream", "Navy"])];

  // 3 colours at level 3, bright palette: count 72, common 85 -> 78.5; one
  // bright piece +3 = 81.5.
  assert.equal(computeColourScore(items, rules(3, palettes)), 81.5);
  // At level 1: count 65, common 70 -> 67.5; one bright piece is 0.
  assert.equal(computeColourScore(items, rules(1, palettes)), 67.5);
});

test("computeColourScore counts bright pieces, not colours: two of the same bright is two", () => {
  const palettes = [palette("common", ["Turquoise", "Navy"], "bright")];
  const items = [item("A", ["Turquoise"]), item("B", ["Turquoise"]), item("C", ["Navy"])];

  // Rejected at levels 1-2 (score 0), -15 at 3, fine at 4.
  assert.equal(computeColourScore(items, rules(1, palettes)), 0);
  assert.equal(computeColourScore(items, rules(2, palettes)), 0);
  // 2 colours at 3: count 70, common 85 -> 77.5 - 15 = 62.5.
  assert.equal(computeColourScore(items, rules(3, palettes)), 62.5);
  // 2 colours at 4: count 72, common 85 -> 78.5 + 0.
  assert.equal(computeColourScore(items, rules(4, palettes)), 78.5);
});

test("computeColourScore uses the calmest palette mark the colours fit", () => {
  const palettes = [
    palette("bold", ["Navy", "Cream", "Fuchsia"], "bright"),
    palette("classic", ["Navy", "Cream", "White"], "neutral"),
  ];
  const items = [item("A", ["Navy"]), item("B", ["Cream"])];

  // Navy + Cream fits both, so it's judged as neutral even at level 5:
  // count 35, classic 65 -> 50 (not the bright palette's bold 90).
  assert.equal(computeColourScore(items, rules(5, palettes)), 50);
  // With Fuchsia only the bright palette fits: count 75, bold 90 -> 82.5.
  assert.equal(computeColourScore([item("A", ["Navy"]), item("B", ["Fuchsia"])], rules(5, palettes)), 82.5);
});

test("computeColourScore gives Black and White alone 85 at every level, palettes or not", () => {
  const items = [item("A", ["Black"]), item("B", ["White"])];

  [1, 2, 3, 4, 5].forEach((level) => assert.equal(computeColourScore(items, rules(level, [])), 85));
});

test("computeColourScore has no favourite-palette bonus (that's Today only)", () => {
  const items = [item("A", ["Navy"]), item("B", ["Cream"]), item("C", ["White"])];
  const real = rules(1, [palette("classic", ["Navy", "Cream", "White"], "neutral")]);

  // 3 colours at level 1, neutral: count 75, classic 95 -> 85.
  assert.equal(computeColourScore(items, real), 85);
});

const patterned = (subtype, colors) => ({ subtype, colors, pattern: "Bold floral" });

test("computePatternEchoAdjustment at levels 1-3 is only the bonus, counting colour families", () => {
  const skirt = patterned("B", ["Black", "Brown"]);

  // Black alone repeats the pattern: the full bonus.
  assert.equal(computePatternEchoAdjustment([item("A", ["Black"]), skirt], 1), 6);
  // Camel is in Brown's family, so it still counts as matching.
  assert.equal(computePatternEchoAdjustment([item("A", ["Camel"]), skirt], 2), 5);
  // A colour outside the families: no bonus, and no penalty.
  assert.equal(computePatternEchoAdjustment([item("A", ["Bright Red"]), skirt], 3), 0);
});

test("computePatternEchoAdjustment at levels 4-5 penalises each new colour", () => {
  const skirt = patterned("B", ["Black", "White"]);

  assert.equal(computePatternEchoAdjustment([item("A", ["Black"]), skirt], 4), 3);
  assert.equal(computePatternEchoAdjustment([item("A", ["Bright Red"]), skirt], 4), -1);
  assert.equal(computePatternEchoAdjustment([item("A", ["Bright Red"]), item("C", ["Navy"]), skirt], 4), -4);
  assert.equal(computePatternEchoAdjustment([item("A", ["Bright Red"]), item("C", ["Navy"]), skirt], 5), -3);
});

test("computePatternEchoAdjustment is 0 with no patterned item, and defaults to level 3", () => {
  assert.equal(computePatternEchoAdjustment([item("A", ["Red"]), item("B", ["Navy"])], 1), 0);
  assert.equal(computePatternEchoAdjustment([item("A", ["Black"]), patterned("B", ["Black", "White"])]), 4);
});

test("computeColourScore adds the pattern echo adjustment", () => {
  const items = [item("A", ["Navy"]), patterned("B", ["Navy", "White"])];
  const real = rules(1, [palette("classic", ["Navy", "White"], "neutral")]);

  // 2 colours at level 1, neutral: count 75, classic 95 -> 85; echo +6 at
  // pattern level 1 = 91.
  assert.equal(computeColourScore(items, real, 1), 91);
});

test("computePairBlend blends 70% average with 30% lowest pair, unrounded", () => {
  const above = {
    A: { A: null, B: 80, C: 60 },
    B: { A: 80, B: null, C: 70 },
    C: { A: 60, B: 70, C: null },
  };
  // average 70, lowest 60 -> 0.7 * 70 + 0.3 * 60 = 67
  assert.equal(computePairBlend([item("A"), item("B"), item("C")], above, null), 67);
});

test("computePairBlend is the lowest pair score when any pair is below MIN_PAIR_SCORE", () => {
  // Pairs: A-B 80, A-C 80, A-D 20, B-C 80, B-D 80, C-D 80 -> lowest 20
  assert.equal(computePairBlend([item("A"), item("B"), item("C"), item("D")], baseline, null), 20);
});

test("computePairBlend is null for an outfit with no scoreable pairs", () => {
  assert.equal(computePairBlend([item("A")], baseline, null), null);
});

test("combineScores weights pair blend 45%, colour 45% and texture 10%, rounded", () => {
  assert.equal(combineScores(80, 70, 95), 77); // 36 + 31.5 + 9.5
  assert.equal(combineScores(80, 70, 20), 70); // 36 + 31.5 + 2
});

test("combineScores without a texture score splits the weight between pair blend and colour", () => {
  assert.equal(combineScores(80, 70), 75);
  assert.equal(combineScores(67, 72.5), 70);
});

test("combineScores never goes above MAX_AUTO_SCORE", () => {
  assert.equal(combineScores(100, 100), MAX_AUTO_SCORE);
  assert.equal(combineScores(95, 85), MAX_AUTO_SCORE);
});

test("computeOutfitScore scores a whole outfit from the matching context", () => {
  const context = {
    baselineMatrix: baseline,
    adjustments: new Map([["A B", 5]]),
    colorRules: rules(3, [palette("common", ["Cream", "Navy"])]),
  };

  // pair 85; 2 colours at level 3, colour palette: count 65, common 85 -> 75; no fabrics, so
  // texture 70: 0.45 * 85 + 0.45 * 75 + 0.1 * 70 = 79
  assert.equal(computeOutfitScore([item("A", ["Cream"]), item("B", ["Navy"])], context), 79);
});

test("computeOutfitScore gives a single item the fixed single-item score, whatever its colours", () => {
  const context = { baselineMatrix: baseline, adjustments: null, colorRules: rules(5, []) };

  assert.equal(computeOutfitScore([item("A", ["Fuchsia", "Lime Green"])], context), SINGLE_ITEM_SCORE);
});
