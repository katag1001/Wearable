const test = require("node:test");
const assert = require("node:assert/strict");

const {
  buildRolePools,
  buildMatchingContext,
  createBudget,
  findShapeCombinations,
  findCandidateMatches,
  isStillViable,
  dropPatternClashes,
  dedupeKey,
  isOnlyDuplicateKeyErrors,
  scoreItemSet,
  pairsWithAll,
} = require("../services/matchService.js");
const { MIN_AUTO_SCORE, MIN_TYPE_SCORE, MIN_PAIR_SCORE, SINGLE_ITEM_SCORE } = require("../constants/scoring.js");
const { OUTFIT_SHAPES } = require("../constants/outfitShapes.js");
const { getColorRules } = require("../utils/colorPalettes.js");

function clothes(overrides) {
  return {
    _id: overrides.subtype,
    colors: ["Cream"],
    pattern: "Plain",
    tags: ["Everyday"],
    spring: true,
    summer: true,
    autumn: true,
    winter: true,
    userId: "user1",
    ...overrides,
  };
}

// Every pair of different subtypes scores `score` (default above
// MIN_AUTO_SCORE, so outfits are kept); the same subtype is null.
function openBaseline(subtypes, score = 70) {
  const matrix = {};
  subtypes.forEach((a) => {
    matrix[a] = {};
    subtypes.forEach((b) => {
      matrix[a][b] = a === b ? null : score;
    });
  });
  return matrix;
}

function context(baselineMatrix, overrides = {}) {
  return {
    baselineMatrix,
    adjustments: new Map(),
    layeringRules: { requiresLayeringSet: new Set(), requiresTopSet: new Set() },
    colorRules: getColorRules(null),
    temperaturePreference: null,
    ...overrides,
  };
}

// No colour cap, for made-up palettes.
const NO_CAPS = { neutral: null, colour: null, bright: null };

// One made-up level 3 "colour" palette of the given tier, so scores don't
// depend on the real palette file. At level 3, common scores 85 and bold
// 65; 1 or 2 colours score 65. So 1 Cream item in a common palette has a
// colour score of (65 + 85) / 2 = 75.
function testColourRules(tier = "common") {
  return {
    palettes: [{ id: "test", tier, mark: "colour", levels: [3], colours: ["Cream", "Camel", "Tan"] }],
    maxColors: NO_CAPS,
    level: 3,
  };
}

function scoringContext(baselineMatrix, tier) {
  return context(baselineMatrix, { colorRules: testColourRules(tier) });
}

const topBottomShape = OUTFIT_SHAPES.find((s) => s.top === 1 && s.bottom === 1 && s.outer === 0);
const twoTopShape = OUTFIT_SHAPES.find((s) => s.top === 2 && s.bottom === 1 && s.outer === 0);

test("buildRolePools groups wardrobe items by type and excludes the new item", () => {
  const newItem = clothes({ subtype: "NewTop", type: "top" });

  const pools = buildRolePools(
    [newItem, clothes({ subtype: "Jeans", type: "bottom" }), clothes({ subtype: "Blazer", type: "outer" })],
    newItem
  );

  assert.equal(pools.top.length, 0);
  assert.equal(pools.bottom.length, 1);
  assert.equal(pools.outer.length, 1);
});

test("buildMatchingContext resolves one gender's matrix and layering rules", () => {
  const built = buildMatchingContext({ gender: "man" });

  assert.equal(typeof built.baselineMatrix["Short t-shirt"], "object");
  assert.equal(built.layeringRules.requiresLayeringSet.has("Waistcoat"), true);
  assert.equal(built.layeringRules.requiresTopSet.has("Overalls"), true);
});

test("findShapeCombinations finds a top+bottom pair when they're compatible", () => {
  const newTop = clothes({ subtype: "Short t-shirt", type: "top" });
  const jeans = clothes({ subtype: "Jeans", type: "bottom" });
  const pools = { top: [], bottom: [jeans], onepiece: [], outer: [] };

  const results = findShapeCombinations(
    newTop, topBottomShape, pools, context(openBaseline(["Short t-shirt", "Jeans"])), createBudget()
  );

  assert.equal(results.length, 1);
});

test("findShapeCombinations finds nothing when the matrix says the pair never matches", () => {
  const newTop = clothes({ subtype: "Short t-shirt", type: "top" });
  const linen = clothes({ subtype: "Linen shirt", type: "top" });
  const jeans = clothes({ subtype: "Jeans", type: "bottom" });

  const baseline = openBaseline(["Short t-shirt", "Linen shirt", "Jeans"]);
  baseline["Short t-shirt"]["Linen shirt"] = null;
  baseline["Linen shirt"]["Short t-shirt"] = null;

  const pools = { top: [linen], bottom: [jeans], onepiece: [], outer: [] };

  const results = findShapeCombinations(newTop, twoTopShape, pools, context(baseline), createBudget());

  assert.equal(results.length, 0);
});

test("two items of the same subtype are never put in the same outfit", () => {
  const tshirtA = clothes({ _id: "physical-1", subtype: "Short t-shirt", type: "top" });
  const tshirtB = clothes({ _id: "physical-2", subtype: "Short t-shirt", type: "top" });
  const jeans = clothes({ _id: "physical-3", subtype: "Jeans", type: "bottom" });

  const results = findCandidateMatches(
    tshirtA, [tshirtA, tshirtB, jeans], context(openBaseline(["Short t-shirt", "Jeans"]))
  );

  assert.equal(results.find((r) => r.clothes.includes(tshirtA._id) && r.clothes.includes(tshirtB._id)), undefined);
  assert.equal(results.length, 1);
});

test("findCandidateMatches attaches the outfit's score to every match", () => {
  const newTop = clothes({ subtype: "Short t-shirt", type: "top" });
  const jeans = clothes({ subtype: "Jeans", type: "bottom" });

  // Pair 70, colour 75, texture 70 (no fabrics): 0.45 * 70 + 0.45 * 75 + 0.1 * 70 = 72.25 -> 72
  const results = findCandidateMatches(newTop, [newTop, jeans], scoringContext(openBaseline(["Short t-shirt", "Jeans"], 70)));

  assert.equal(results.length, 1);
  assert.equal(results[0].score, 72);
  assert.equal(results[0].userMade, false);
});

test("findCandidateMatches keeps only the best `limit` outfits, highest score first", () => {
  const newTop = clothes({ subtype: "Short t-shirt", type: "top" });
  const bottoms = ["Jeans", "Chinos", "Cargo pants"].map((subtype) => clothes({ subtype, type: "bottom" }));

  const baseline = openBaseline(["Short t-shirt", "Jeans", "Chinos", "Cargo pants"]);
  [["Jeans", 90], ["Chinos", 80], ["Cargo pants", 70]].forEach(([subtype, score]) => {
    baseline["Short t-shirt"][subtype] = score;
    baseline[subtype]["Short t-shirt"] = score;
  });

  const results = findCandidateMatches(newTop, [newTop, ...bottoms], scoringContext(baseline), { limit: 2 });

  // Pairs 90 and 80, colour 75, texture 70: 0.45 * pair + 0.45 * 75 + 0.1 * 70
  assert.deepEqual(results.map((r) => r.score), [81, 77]);
});

test("findCandidateMatches skips outfits that are already saved and takes the next best", () => {
  const newTop = clothes({ subtype: "Short t-shirt", type: "top" });
  const jeans = clothes({ subtype: "Jeans", type: "bottom" });
  const chinos = clothes({ subtype: "Chinos", type: "bottom" });

  const existingKeys = new Set([dedupeKey(["Short t-shirt", "Jeans"])]);

  const results = findCandidateMatches(
    newTop, [newTop, jeans, chinos], context(openBaseline(["Short t-shirt", "Jeans", "Chinos"], 70)), { existingKeys, limit: 1 }
  );

  assert.equal(results.length, 1);
  assert.deepEqual(new Set(results[0].clothes), new Set(["Short t-shirt", "Chinos"]));
});

test("a top on the requires-layering list is only used in 2-top shapes", () => {
  const warmJumper = clothes({ subtype: "Chunky knit jumper", type: "top" });
  const tshirt = clothes({ subtype: "Short t-shirt", type: "top" });
  const jeans = clothes({ subtype: "Jeans", type: "bottom" });

  const results = findCandidateMatches(
    warmJumper,
    [warmJumper, tshirt, jeans],
    context(openBaseline(["Chunky knit jumper", "Short t-shirt", "Jeans"]), {
      layeringRules: { requiresLayeringSet: new Set(["Chunky knit jumper"]), requiresTopSet: new Set() },
    })
  );

  assert.equal(results.find((r) => r.clothes.length === 2), undefined);
  assert.notEqual(results.find((r) => r.clothes.length === 3), undefined);
});

test("Overalls are only matched in shapes with a top", () => {
  const overalls = clothes({ subtype: "Overalls", type: "onepiece" });
  const tshirt = clothes({ subtype: "Short t-shirt", type: "top" });
  const coat = clothes({ subtype: "Puffer coat", type: "outer" });

  const results = findCandidateMatches(
    overalls,
    [overalls, tshirt, coat],
    context(openBaseline(["Overalls", "Short t-shirt", "Puffer coat"]), {
      layeringRules: { requiresLayeringSet: new Set(), requiresTopSet: new Set(["Overalls"]) },
    })
  );

  assert.notEqual(results.length, 0);
  results.forEach((result) => assert.ok(result.clothes.includes(tshirt._id)));
});

test("the search stops once the budget's time limit has passed", () => {
  const newTop = clothes({ subtype: "Short t-shirt", type: "top" });
  const jeans = clothes({ subtype: "Jeans", type: "bottom" });
  const pools = { top: [], bottom: [jeans], onepiece: [], outer: [] };

  const expired = createBudget({ timeLimitMs: -1 });

  const results = findShapeCombinations(
    newTop, topBottomShape, pools, context(openBaseline(["Short t-shirt", "Jeans"])), expired
  );

  assert.equal(results.length, 0);
});

test("isStillViable fails when the items share no tag, or one is untagged", () => {
  const colorRules = getColorRules(3);

  assert.equal(isStillViable([
    clothes({ subtype: "A", tags: ["Work", "Everyday"] }),
    clothes({ subtype: "B", tags: ["Everyday"] }),
  ], colorRules), true);

  assert.equal(isStillViable([
    clothes({ subtype: "A", tags: ["Work"] }),
    clothes({ subtype: "B", tags: ["Party"] }),
  ], colorRules), false);

  assert.equal(isStillViable([clothes({ subtype: "A", tags: [] })], colorRules), false);
});

test("findShapeCombinations prunes a candidate with no tag in common", () => {
  const newTop = clothes({ subtype: "Short t-shirt", type: "top", tags: ["Work"] });
  const jeans = clothes({ subtype: "Jeans", type: "bottom", tags: ["Party"] });
  const pools = { top: [], bottom: [jeans], onepiece: [], outer: [] };

  const results = findShapeCombinations(
    newTop, topBottomShape, pools, context(openBaseline(["Short t-shirt", "Jeans"])), createBudget()
  );

  assert.equal(results.length, 0);
});

test("isStillViable fails on colour or pattern the same way the final checks would - never on season", () => {
  const colorRules = getColorRules(3);
  const cream = clothes({ subtype: "A", colors: ["Cream"], pattern: "Plain" });

  assert.equal(isStillViable([cream], colorRules), true);

  const incompatibleColours = clothes({ subtype: "B", colors: ["Neon Green"], pattern: "Plain" });
  assert.equal(isStillViable([cream, incompatibleColours], colorRules), false);

  const twoPatterned = [
    clothes({ subtype: "C", pattern: "Stripe" }),
    clothes({ subtype: "D", pattern: "Stripe" }),
  ];
  assert.equal(isStillViable(twoPatterned, colorRules), false);

  const velvetAndLinen = [
    clothes({ subtype: "E", fabric: "Velvet" }),
    clothes({ subtype: "F", fabric: "Linen" }),
  ];
  assert.equal(isStillViable(velvetAndLinen, colorRules), true);
});

test("isStillViable uses the pattern level: one pattern up to level 3, two from level 4", () => {
  const colorRules = getColorRules(3);
  const stripe = clothes({ subtype: "A", pattern: "Pin stripe" });
  const dots = clothes({ subtype: "B", pattern: "Bold dot" });

  assert.equal(isStillViable([stripe, dots], colorRules, 1), false);
  assert.equal(isStillViable([stripe, dots], colorRules, 3), false);
  assert.equal(isStillViable([stripe, dots], colorRules, 4), true);
});

test("dropPatternClashes removes every item that can never be worn with the new item's pattern", () => {
  const newTop = clothes({ subtype: "Short t-shirt", type: "top", pattern: "Pin stripe" });
  const plainJeans = clothes({ subtype: "Jeans", type: "bottom", pattern: "Plain" });
  const dotSkirt = clothes({ subtype: "Midi-skirt", type: "bottom", pattern: "Bold dot" });
  const stripeSkirt = clothes({ subtype: "Mini skirt", type: "bottom", pattern: "Pin stripe" });
  const pools = { top: [], bottom: [plainJeans, dotSkirt, stripeSkirt], onepiece: [], outer: [] };

  assert.deepEqual(dropPatternClashes(pools, newTop, 1).bottom, [plainJeans]);
  assert.deepEqual(dropPatternClashes(pools, newTop, 3).bottom, [plainJeans]);
  assert.deepEqual(dropPatternClashes(pools, newTop, 4).bottom, [plainJeans, dotSkirt]);
});

test("findShapeCombinations prunes a colour-incompatible candidate during the search", () => {
  const newTop = clothes({ subtype: "Short t-shirt", type: "top", colors: ["Cream"] });
  const jeans = clothes({ subtype: "Jeans", type: "bottom", colors: ["Neon Green"] });
  const pools = { top: [], bottom: [jeans], onepiece: [], outer: [] };

  const results = findShapeCombinations(
    newTop, topBottomShape, pools, context(openBaseline(["Short t-shirt", "Jeans"])), createBudget()
  );

  assert.equal(results.length, 0);
});

test("findShapeCombinations prunes a candidate that pushes the outfit's distinct colour count over the level's cap", () => {
  // Both items' colours fit comfortably within a single real palette, but
  // combined they total 8 distinct colours - over level 3's cap of 5.
  const newTop = clothes({
    subtype: "Short t-shirt", type: "top",
    colors: ["Cream", "Camel", "Tan", "White"], pattern: "Plain",
  });
  const jeans = clothes({
    subtype: "Jeans", type: "bottom",
    colors: ["Gold", "Olive Green", "Brown", "Peach"], pattern: "Plain",
  });

  const pools = { top: [], bottom: [jeans], onepiece: [], outer: [] };
  const baseline = openBaseline(["Short t-shirt", "Jeans"]);

  const midResults = findShapeCombinations(
    newTop, topBottomShape, pools, context(baseline, { colorRules: getColorRules(3) }), createBudget()
  );
  assert.equal(midResults.length, 0);

  const maxResults = findShapeCombinations(
    newTop, topBottomShape, pools, context(baseline, { colorRules: getColorRules(5) }), createBudget()
  );
  assert.equal(maxResults.length, 1);
});

test("findShapeCombinations rejects a whole shape when newItem can't fill its slot", () => {
  const warmJumper = clothes({ subtype: "Chunky knit jumper", type: "top" });
  const jeans = clothes({ subtype: "Jeans", type: "bottom" });
  const pools = { top: [], bottom: [jeans], onepiece: [], outer: [] };

  const results = findShapeCombinations(
    warmJumper,
    topBottomShape,
    pools,
    context(openBaseline(["Chunky knit jumper", "Jeans"]), {
      layeringRules: { requiresLayeringSet: new Set(["Chunky knit jumper"]), requiresTopSet: new Set() },
    }),
    createBudget()
  );

  assert.equal(results.length, 0);
});

test("findCandidateMatches drops outfits whose pair blend is below the minimum, however good their colours", () => {
  const newTop = clothes({ subtype: "Short t-shirt", type: "top" });
  const bottoms = ["Jeans", "Chinos"].map((subtype) => clothes({ subtype, type: "bottom" }));

  // Colour 75. A pair of 59 would score 0.45 * 59 + 0.45 * 75 + 0.1 * 70 = 67.3 overall,
  // but its pair blend is below MIN_TYPE_SCORE. A pair of 60 is kept.
  const baseline = openBaseline(["Short t-shirt", "Jeans", "Chinos"]);
  [["Jeans", MIN_TYPE_SCORE], ["Chinos", MIN_TYPE_SCORE - 1]].forEach(([subtype, score]) => {
    baseline["Short t-shirt"][subtype] = score;
    baseline[subtype]["Short t-shirt"] = score;
  });

  const results = findCandidateMatches(newTop, [newTop, ...bottoms], scoringContext(baseline));

  // 0.45 * 60 + 0.45 * 75 + 0.1 * 70 = 67.75 -> 68
  assert.deepEqual(results.map((r) => r.score), [68]);
});

test("findCandidateMatches drops outfits whose colour score is below the minimum, however good their pairs", () => {
  // Cream alone: colour (65 + 85) / 2 = 75, kept. Cream + Orange + Bright Yellow
  // (a bright palette): (72 + 85) / 2 - 15 for two bright pieces = 63.5,
  // dropped even with a pair of 90.
  const newTop = clothes({ subtype: "Short t-shirt", type: "top" });
  const creamJeans = clothes({ subtype: "Jeans", type: "bottom" });
  const brightChinos = clothes({ subtype: "Chinos", type: "bottom", colors: ["Orange", "Bright Yellow"] });

  const colorRules = {
    palettes: [
      { id: "cream", tier: "common", mark: "colour", levels: [3], colours: ["Cream"] },
      { id: "brights", tier: "common", mark: "bright", levels: [3], colours: ["Cream", "Orange", "Bright Yellow"] },
    ],
    maxColors: NO_CAPS,
    level: 3,
  };

  const results = findCandidateMatches(
    newTop,
    [newTop, creamJeans, brightChinos],
    context(openBaseline(["Short t-shirt", "Jeans", "Chinos"], 90), { colorRules })
  );

  // 0.45 * 90 + 0.45 * 75 + 0.1 * 70 = 81.25 -> 81
  assert.deepEqual(results.map((r) => r.score), [81]);
  assert.deepEqual(new Set(results[0].clothes), new Set(["Short t-shirt", "Jeans"]));
});

test("findShapeCombinations prunes a candidate that pairs below MIN_PAIR_SCORE with anything chosen", () => {
  // Pairs 45, 90, 90 would blend to 0.7 * 75 + 0.3 * 45 = 66 - but the 45
  // pair ends the branch.
  const newTop = clothes({ subtype: "Short t-shirt", type: "top" });
  const linen = clothes({ subtype: "Linen shirt", type: "top" });
  const jeans = clothes({ subtype: "Jeans", type: "bottom" });

  const baseline = openBaseline(["Short t-shirt", "Linen shirt", "Jeans"], 90);
  baseline["Short t-shirt"]["Linen shirt"] = MIN_PAIR_SCORE - 5;
  baseline["Linen shirt"]["Short t-shirt"] = MIN_PAIR_SCORE - 5;

  const pools = { top: [linen], bottom: [jeans], onepiece: [], outer: [] };

  assert.equal(findShapeCombinations(newTop, twoTopShape, pools, context(baseline), createBudget()).length, 0);
  assert.equal(pairsWithAll([newTop], jeans, context(baseline)), true);
  assert.equal(pairsWithAll([newTop, jeans], linen, context(baseline)), false);
});

test("scoreItemSet gives a onepiece on its own the single-item score, whatever its colours", () => {
  const dress = clothes({ subtype: "Dress", type: "onepiece", colors: ["Fuchsia", "Lime Green"] });

  assert.equal(scoreItemSet([dress], scoringContext(openBaseline(["Dress"]), "bold")), SINGLE_ITEM_SCORE);
});

test("scoreItemSet is null when the pair blend is below MIN_TYPE_SCORE or the colour score below MIN_AUTO_SCORE", () => {
  const top = clothes({ subtype: "Short t-shirt", type: "top" });
  const jeans = clothes({ subtype: "Jeans", type: "bottom", colors: ["Camel"] });

  // 2 colours, bold, at level 1: colour (70 + 25) / 2 = 47.5
  const minBold = { ...testColourRules("bold"), level: 1 };
  assert.equal(scoreItemSet([top, jeans], context(openBaseline(["Short t-shirt", "Jeans"], 90), { colorRules: minBold })), null);
  // 2 colours, common: colour (65 + 85) / 2 = 75; pair 59
  assert.equal(scoreItemSet([top, jeans], scoringContext(openBaseline(["Short t-shirt", "Jeans"], 59))), null);
  // pair 60, colour 75, texture 70: 0.45 * 60 + 0.45 * 75 + 0.1 * 70 = 67.75 -> 68
  assert.equal(scoreItemSet([top, jeans], scoringContext(openBaseline(["Short t-shirt", "Jeans"], 60))), 68);
});

test("scoreItemSet caps an outfit at 70 when blue jeans don't fit its colours", () => {
  const top = clothes({ subtype: "Short t-shirt", type: "top" });
  const jeans = clothes({ subtype: "Straight leg jeans", type: "bottom", colors: ["Light Blue"], fabric: "Denim" });
  const baseline = openBaseline(["Short t-shirt", "Straight leg jeans"], 90);
  const withBlue = testColourRules();
  withBlue.palettes = [{ ...withBlue.palettes[0], colours: ["Cream", "Light Blue"] }];

  // The test palette has no blue: the colour check passes on the top alone.
  // pair 90, colour 75, texture 70 = 81, capped at 70.
  assert.equal(isStillViable([top, jeans], testColourRules()), true);
  assert.equal(scoreItemSet([top, jeans], scoringContext(baseline)), 70);
  // A palette with their blue: scored normally.
  assert.equal(scoreItemSet([top, jeans], context(baseline, { colorRules: withBlue })), 81);
});

test("dedupeKey is the same whatever order the clothing ids are in", () => {
  assert.equal(dedupeKey(["b", "a", "c"]), dedupeKey(["c", "b", "a"]));
});

test("isOnlyDuplicateKeyErrors is true only when every failed write is a duplicate", () => {
  assert.equal(isOnlyDuplicateKeyErrors({ code: 11000 }), true);
  assert.equal(isOnlyDuplicateKeyErrors({ writeErrors: [{ code: 11000 }, { err: { code: 11000 } }] }), true);
  assert.equal(isOnlyDuplicateKeyErrors({ writeErrors: [{ code: 11000 }, { code: 121 }] }), false);
  assert.equal(isOnlyDuplicateKeyErrors(new Error("connection lost")), false);
});

test("pairsWithAll never pairs two items marked as a mismatch", () => {
  const tee = clothes({ subtype: "Short t-shirt", type: "top", mismatchedWith: ["Jeans"] });
  const jeans = clothes({ subtype: "Jeans", type: "bottom", mismatchedWith: ["Short t-shirt"] });
  const chinos = clothes({ subtype: "Chinos", type: "bottom" });

  const baseline = openBaseline(["Short t-shirt", "Jeans", "Chinos"], 90);

  assert.equal(pairsWithAll([tee], jeans, context(baseline)), false);
  assert.equal(pairsWithAll([tee], chinos, context(baseline)), true);
});
