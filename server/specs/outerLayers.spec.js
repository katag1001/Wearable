const test = require("node:test");
const assert = require("node:assert/strict");

const { OUTER_OUTERS, NEUTRAL_OUTER_SCORE_CAP } = require("../constants/outerLayers.js");
const { TAGGED_OUTERS, UNTAGGED_OUTERS } = require("../constants/outerTags.js");
const subtypesByGender = require("../../shared/subtypesByGender.json");
const { isOuterOuter, coveredTops, visiblePairs } = require("../services/layerVisibility.js");
const {
  isNeutralOuter,
  isNeutralOuterMisfit,
  passesOuterColourCheck,
  outerScoreCap,
} = require("../services/outerLayerService.js");
const { outerOverOutfit, outersOverOutfits, savedOutfitBases } = require("../services/outerMatchService.js");
const { findCandidateMatches, buildRolePools } = require("../services/matchService.js");
const { outfitBlock } = require("../services/proportionRules.js");
const { evaluateHighLow, passesHighLow } = require("../services/highLowService.js");
const { MAX_AUTO_SCORE } = require("../constants/scoring.js");

function clothes(overrides) {
  return {
    _id: overrides.subtype,
    colors: ["Cream"],
    pattern: "Plain",
    tags: ["Everyday"],
    userId: "user1",
    ...overrides,
  };
}

const coat = (overrides = {}) => clothes({ subtype: "Wool coat", type: "outer", colors: ["Cream"], tags: [], ...overrides });

function openBaseline(subtypes, score = 80) {
  const matrix = {};
  subtypes.forEach((a) => {
    matrix[a] = {};
    subtypes.forEach((b) => {
      matrix[a][b] = a === b ? null : score;
    });
  });
  return matrix;
}

const setPair = (matrix, a, b, score) => {
  matrix[a][b] = score;
  matrix[b][a] = score;
};

// Cream, Camel and Tan pass; Black and Olive Green don't.
const colourRules = {
  palettes: [{ id: "test", tier: "common", mark: "colour", levels: [3], colours: ["Cream", "Camel", "Tan"] }],
  maxColors: { neutral: null, colour: null, bright: null },
  level: 3,
};

function context(baselineMatrix, overrides = {}) {
  return {
    gender: "woman",
    formalityMixing: 3,
    baselineMatrix,
    adjustments: new Map(),
    layeringRules: { requiresLayeringSet: new Set(), requiresTopSet: new Set(), requiresOuterSet: new Set() },
    colorRules: colourRules,
    patternLevel: 3,
    temperaturePreference: null,
    ...overrides,
  };
}

/* -------------------- the lists -------------------- */

test("every outer outer is a real outer subtype, and the list is separate from the tags lists", () => {
  const outers = new Set(Object.values(subtypesByGender).flatMap((roles) => roles.outer || []));

  OUTER_OUTERS.forEach((subtype) => assert.ok(outers.has(subtype), subtype));
  // Denim and leather jackets are outer outers here but count for tags there.
  assert.ok(OUTER_OUTERS.includes("Denim jacket") && TAGGED_OUTERS.includes("Denim jacket"));
  // The gilet, bomber and cropped jacket are inner outers here, whatever the tags lists say.
  ["Gilet", "Bomber", "Cropped jacket"].forEach((subtype) => {
    assert.equal(OUTER_OUTERS.includes(subtype), false);
    assert.ok(UNTAGGED_OUTERS.includes(subtype));
  });
});

test("isOuterOuter is true only for outers on the list", () => {
  assert.equal(isOuterOuter(coat()), true);
  assert.equal(isOuterOuter(clothes({ subtype: "Gilet", type: "outer" })), false);
  assert.equal(isOuterOuter(clothes({ subtype: "Wool coat", type: "top" })), false);
});

/* -------------------- hidden layers -------------------- */

test("a top under another top is hidden from the outer outer, the outer top isn't", () => {
  const vest = clothes({ subtype: "Vest", type: "top" });
  const jumper = clothes({ subtype: "Fine-knit jumper", type: "top" });
  const jeans = clothes({ subtype: "Straight leg jeans", type: "bottom" });
  const items = [vest, jumper, jeans, coat()];

  assert.deepEqual([...coveredTops(items)], [vest]);
  const pairs = visiblePairs(items).map(([a, b]) => [a.subtype, b.subtype].sort().join(" + "));
  assert.equal(pairs.includes("Vest + Wool coat"), false);
  assert.ok(pairs.includes("Fine-knit jumper + Wool coat"));
  assert.ok(pairs.includes("Fine-knit jumper + Vest"));
});

test("an inner outer hides every top from the outer outer; no outer outer hides nothing", () => {
  const top = clothes({ subtype: "Short t-shirt", type: "top" });
  const gilet = clothes({ subtype: "Gilet", type: "outer" });

  assert.deepEqual([...coveredTops([top, gilet, coat()])], [top]);
  assert.equal(coveredTops([top, gilet]).size, 0);
});

/* -------------------- neutral outer outers -------------------- */

test("a neutral outer outer is plain and only black, white, cream or tan", () => {
  assert.equal(isNeutralOuter(coat({ colors: ["Black"] })), true);
  assert.equal(isNeutralOuter(coat({ colors: ["Cream", "Tan"] })), true);
  assert.equal(isNeutralOuter(coat({ colors: ["Black"], pattern: "Check" })), false);
  assert.equal(isNeutralOuter(coat({ colors: ["Camel"] })), false);
  assert.equal(isNeutralOuter(clothes({ subtype: "Gilet", type: "outer", colors: ["Black"] })), false);
});

test("a neutral outer outer that only fails the colours itself still passes, capped", () => {
  const top = clothes({ subtype: "Short t-shirt", type: "top" });
  const trousers = clothes({ subtype: "Tailored trousers", type: "bottom" });
  const black = coat({ colors: ["Black"] });
  const olive = coat({ colors: ["Olive Green"] });

  assert.equal(isNeutralOuterMisfit([top, trousers, black], colourRules), true);
  assert.equal(passesOuterColourCheck([top, trousers, black], colourRules), true);
  assert.equal(outerScoreCap([top, trousers, black], colourRules), NEUTRAL_OUTER_SCORE_CAP);
  assert.equal(passesOuterColourCheck([top, trousers, olive], colourRules), false);
  assert.equal(outerScoreCap([top, trousers, coat()], colourRules), MAX_AUTO_SCORE);
});

/* -------------------- an outer outer over an outfit -------------------- */

test("a coat goes over a vest under a jumper even though coat + vest alone would fail", () => {
  const vest = clothes({ subtype: "Vest", type: "top" });
  const jumper = clothes({ subtype: "Fine-knit jumper", type: "top" });
  const jeans = clothes({ subtype: "Straight leg jeans", type: "bottom" });
  const matrix = openBaseline(["Vest", "Fine-knit jumper", "Straight leg jeans", "Wool coat"]);
  setPair(matrix, "Vest", "Wool coat", 5);

  assert.ok(outerOverOutfit([vest, jumper, jeans], coat(), context(matrix)));
  assert.equal(outerOverOutfit([vest, jeans], coat(), context(matrix)), null);
});

test("never two outer outers, and only outer outers go over", () => {
  const top = clothes({ subtype: "Short t-shirt", type: "top" });
  const jeans = clothes({ subtype: "Straight leg jeans", type: "bottom" });
  const denim = clothes({ subtype: "Denim jacket", type: "outer", tags: ["Everyday"] });
  const matrix = openBaseline(["Short t-shirt", "Straight leg jeans", "Denim jacket", "Wool coat", "Gilet"]);

  assert.equal(outerOverOutfit([top, jeans, denim], coat(), context(matrix)), null);
  assert.equal(outerOverOutfit([top, jeans], clothes({ subtype: "Gilet", type: "outer" }), context(matrix)), null);
});

test("over the user's own outfit only the coat is judged, and it isn't user-made", () => {
  // Black + Olive Green breaks the colour rules on its own.
  const top = clothes({ subtype: "Short t-shirt", type: "top", colors: ["Black"] });
  const skirt = clothes({ subtype: "Mini skirt", type: "bottom", colors: ["Olive Green"] });
  const matrix = openBaseline(["Short t-shirt", "Mini skirt", "Wool coat"]);
  const ctx = context(matrix);
  const base = { items: [top, skirt], userMade: true, matchId: "theirs" };

  const [withBlack] = outersOverOutfits([base], [coat({ colors: ["Black"] })], ctx);
  assert.equal(withBlack.userMade, false);
  assert.equal(withBlack.basedOn, "theirs");
  assert.equal(Number.isInteger(withBlack.score), true);
  // Not neutral, over an outfit whose colours already fail: it doesn't go.
  assert.deepEqual(outersOverOutfits([base], [coat({ colors: ["Camel"] })], ctx), []);
  // The app wouldn't make that outfit, so no coat over it as an automatic one.
  assert.deepEqual(outersOverOutfits([{ items: [top, skirt] }], [coat({ colors: ["Black"] })], ctx), []);
});

test("savedOutfitBases skips outfits with an outer outer or a missing item", () => {
  const top = clothes({ subtype: "Short t-shirt", type: "top" });
  const jeans = clothes({ subtype: "Straight leg jeans", type: "bottom" });
  const wool = coat();
  const itemsById = new Map([top, jeans, wool].map((item) => [item._id, item]));

  const bases = savedOutfitBases(
    [
      { _id: "a", clothes: [top._id, jeans._id], userMade: false },
      { _id: "b", clothes: [top._id, jeans._id, wool._id], userMade: false },
      { _id: "c", clothes: [top._id, "gone"], userMade: true },
    ],
    itemsById
  );

  assert.deepEqual(bases.map((base) => base.matchId), ["a"]);
});

/* -------------------- the search -------------------- */

test("the search leaves outer outers out, then puts them over the outfits it finds", () => {
  const top = clothes({ subtype: "Short t-shirt", type: "top" });
  const jeans = clothes({ subtype: "Straight leg jeans", type: "bottom" });
  const wool = coat();
  const gilet = clothes({ subtype: "Gilet", type: "outer" });
  const matrix = openBaseline(["Short t-shirt", "Straight leg jeans", "Wool coat", "Gilet"]);
  setPair(matrix, "Gilet", "Wool coat", null);

  const pools = buildRolePools([top, jeans, wool, gilet], top);
  assert.deepEqual(pools.outer.map((item) => item.subtype), ["Gilet"]);

  const found = findCandidateMatches(top, [top, jeans, wool, gilet], context(matrix));
  const sets = found.map((match) => [...match.clothes].sort().join(" + "));

  assert.ok(sets.includes("Short t-shirt + Straight leg jeans"));
  assert.ok(sets.includes("Short t-shirt + Straight leg jeans + Wool coat"));
  // A new outer outer runs no search - it goes over the saved outfits instead.
  assert.deepEqual(findCandidateMatches(wool, [top, jeans, wool], context(matrix)), []);
});

test("an outer outer never rescues an outfit that fails on its own", () => {
  const top = clothes({ subtype: "Short t-shirt", type: "top" });
  const jeans = clothes({ subtype: "Straight leg jeans", type: "bottom" });
  const matrix = openBaseline(["Short t-shirt", "Straight leg jeans", "Wool coat"], 90);
  // 55 on its own fails the type score; with two 90 coat pairs it would pass.
  setPair(matrix, "Short t-shirt", "Straight leg jeans", 55);

  assert.deepEqual(findCandidateMatches(top, [top, jeans, coat()], context(matrix)), []);
});

test("a piece that must be worn with an outer is found, then kept only with an outer outer", () => {
  const top = clothes({ subtype: "Short t-shirt", type: "top" });
  const ski = clothes({ subtype: "Ski/snow pants", type: "bottom" });
  const puffer = coat({ subtype: "Puffer coat", _id: "Puffer coat" });
  const matrix = openBaseline(["Short t-shirt", "Ski/snow pants", "Puffer coat"]);
  const ctx = context(matrix, {
    layeringRules: { requiresLayeringSet: new Set(), requiresTopSet: new Set(), requiresOuterSet: new Set(["Ski/snow pants"]) },
  });

  const sets = findCandidateMatches(top, [top, ski, puffer], ctx).map((match) => [...match.clothes].sort().join(" + "));

  assert.deepEqual(sets, ["Puffer coat + Short t-shirt + Ski/snow pants"]);
});

/* -------------------- one colour + one fabric -------------------- */

test("the one colour + one fabric block applies only from colour level 4", () => {
  const items = [
    clothes({ subtype: "Short t-shirt", type: "top", fabric: "Cotton / plain woven" }),
    clothes({ subtype: "Straight leg jeans", type: "bottom", fabric: "Cotton / plain woven" }),
  ];

  assert.equal(outfitBlock(items, 3), null);
  assert.ok(outfitBlock(items, 4));
  assert.ok(outfitBlock(items));
});

/* -------------------- high-low -------------------- */

test("the outer-outer high-low pairs need their mixing level", () => {
  const hoodie = clothes({ subtype: "Hoodie/sweatshirt", type: "top" });
  const fur = coat({ subtype: "Fur coat" });
  const jeans = clothes({ subtype: "Wide leg jeans", type: "bottom" });
  const joggers = clothes({ subtype: "Sweatpants", type: "bottom" });
  const puffer = coat({ subtype: "Puffer coat" });
  const mini = clothes({ subtype: "Mini skirt", type: "bottom" });

  assert.ok(evaluateHighLow([hoodie, fur], "woman").combos.includes("M13"));
  assert.equal(passesHighLow([hoodie, jeans, fur], "woman", 2), false);
  assert.equal(passesHighLow([hoodie, jeans, fur], "woman", 3), true);
  assert.equal(passesHighLow([hoodie, joggers, coat()], "woman", 3), false);
  assert.equal(passesHighLow([hoodie, joggers, coat()], "woman", 4), true);
  assert.equal(passesHighLow([hoodie, mini, puffer], "woman", 2), false);
  assert.equal(passesHighLow([hoodie, mini, puffer], "woman", 3), true);
});
