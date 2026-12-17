const test = require("node:test");
const assert = require("node:assert/strict");

const {
  mismatchedOutfitsFilter,
  mismatchedSubtypesFilter,
  appliesToSubtypes,
} = require("../services/mismatchService.js");
const { cappedAdjustment } = require("../services/matchScoreService.js");
const { MISMATCHED_SUBTYPE_PAIR_SCORE, MIN_PAIR_SCORE } = require("../constants/scoring.js");

test("the always-mismatch score is just under the pair gate", () => {
  assert.ok(MISMATCHED_SUBTYPE_PAIR_SCORE < MIN_PAIR_SCORE);
});

test("mismatchedOutfitsFilter: outfits with both items, apart from favourites, user-built, collection and planned outfits", () => {
  assert.deepEqual(mismatchedOutfitsFilter("u", ["a", "b"]), {
    userId: "u",
    clothes: { $all: ["a", "b"] },
    favourite: { $ne: true },
    userMade: { $ne: true },
    "collections.0": { $exists: false },
    "plannedFor.0": { $exists: false },
  });
});

test("mismatchedSubtypesFilter: outfits with an item of each subtype, apart from favourites, user-built, collection and planned outfits", () => {
  assert.deepEqual(mismatchedSubtypesFilter("u", ["a1", "a2"], ["b1"]), {
    userId: "u",
    $and: [{ clothes: { $in: ["a1", "a2"] } }, { clothes: { $in: ["b1"] } }],
    favourite: { $ne: true },
    userMade: { $ne: true },
    "collections.0": { $exists: false },
    "plannedFor.0": { $exists: false },
  });
});

test("appliesToSubtypes only for two different, known subtypes", () => {
  assert.equal(appliesToSubtypes({ subtype: "Crop top" }, { subtype: "Waistcoat" }), true);
  assert.equal(appliesToSubtypes({ subtype: "Crop top" }, { subtype: "Crop top" }), false);
  assert.equal(appliesToSubtypes({ subtype: "Crop top" }, {}), false);
});

test("cappedAdjustment drops a pair above the ceiling to exactly the ceiling", () => {
  assert.equal(70 + cappedAdjustment(70, 5, 49), 49);
  assert.equal(80 + cappedAdjustment(80, -5, 49), 49);
});

test("cappedAdjustment leaves a pair already at or below the ceiling alone", () => {
  assert.equal(cappedAdjustment(60, -15, 49), -15);
  assert.equal(cappedAdjustment(40, 0, 49), 0);
  assert.equal(cappedAdjustment(49, 0, 49), 0);
});

test("alwaysMismatchLabel and pluralSubtype", async () => {
  const { alwaysMismatchLabel, pluralSubtype } = await import("../../core/today/outfitFeedback.js");

  assert.equal(
    alwaysMismatchLabel({ subtype: "Crop top" }, { subtype: "Waistcoat" }),
    "Always mismatch crop tops with waistcoats"
  );
  assert.equal(alwaysMismatchLabel({ subtype: "Vest" }, { subtype: "Vest" }), null);
  assert.equal(alwaysMismatchLabel({ subtype: "Vest" }, {}), null);

  assert.equal(pluralSubtype("Hoodie/sweatshirt"), "hoodies/sweatshirts");
  assert.equal(pluralSubtype("Slim jeans"), "slim jeans");
  assert.equal(pluralSubtype("Wrap dress"), "wrap dresses");
  assert.equal(pluralSubtype("Short t-shirt"), "short t-shirts");
});

const { getItemPairScore } = require("../services/outfitScoreService.js");
const { pairKey } = require("../services/matrixService.js");

const matrixAt = (score) => ({
  "Short t-shirt": { "Mom jeans": score },
  "Mom jeans": { "Short t-shirt": score },
});
const cropped = { type: "top", subtype: "Short t-shirt", length: "Cropped", colors: ["Cream"] };
const jeans = (rise) => ({ type: "bottom", subtype: "Mom jeans", rise, colors: ["Cream"] });

const blockedAdjustments = () => {
  const adjustments = new Map();
  adjustments.blockedPairs = new Set([pairKey("Short t-shirt", "Mom jeans")]);
  return adjustments;
};

test("a proportion bonus can lift an unblocked pair over the gate", () => {
  assert.equal(getItemPairScore(matrixAt(47), new Map(), cropped, jeans("High")), 52);
});

test("a blocked pair under the gate ignores proportion bonuses but keeps penalties", () => {
  assert.equal(getItemPairScore(matrixAt(47), blockedAdjustments(), cropped, jeans("High")), 47);
  assert.equal(getItemPairScore(matrixAt(47), blockedAdjustments(), cropped, jeans("Low")), 42);
});

test("a blocked pair back at the gate gets its bonuses again", () => {
  assert.equal(getItemPairScore(matrixAt(60), blockedAdjustments(), cropped, jeans("High")), 65);
});

test("isUnblocked once the pair's score is back at the gate", () => {
  const { isUnblocked } = require("../services/matchScoreService.js");

  assert.equal(isUnblocked(46, 3), false);
  assert.equal(isUnblocked(47, 3), true);
});
