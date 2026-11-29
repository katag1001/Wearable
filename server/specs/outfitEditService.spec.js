const test = require("node:test");
const assert = require("node:assert/strict");

const {
  hasWearHistory,
  shoeChangeOf,
  shoesAfter,
  mergedShoes,
  editedInPlaceScore,
  claimedScore,
  movablePlans,
} = require("../services/outfitEditService.js");
const { USER_MADE_SCORE, FAVOURITE_OUTFIT_SCORE } = require("../constants/scoring.js");

const SHOE_A = "64b000000000000000000001";
const SHOE_B = "64b000000000000000000002";
const SHOE_C = "64b000000000000000000003";

test("hasWearHistory counts any wear at all", () => {
  assert.equal(hasWearHistory({}), false);
  assert.equal(hasWearHistory({ timesWorn: 0, lastWornDate: null, plannedFor: [] }), false);
  assert.equal(hasWearHistory({ plannedFor: [{ date: "2026-12-01", worn: false }] }), false);
  assert.equal(hasWearHistory({ timesWorn: 2 }), true);
  assert.equal(hasWearHistory({ lastWornDate: new Date() }), true);
  assert.equal(hasWearHistory({ plannedFor: [{ date: "2026-11-01", worn: true }] }), true);
});

test("shoeChangeOf: left out is no change, null is unticked, an id is picked", () => {
  assert.deepEqual(shoeChangeOf(undefined), { kind: "none" });
  assert.deepEqual(shoeChangeOf(null), { kind: "unticked" });
  assert.deepEqual(shoeChangeOf(SHOE_A), { kind: "picked", id: SHOE_A });
  assert.deepEqual(shoeChangeOf("not-an-id"), { kind: "none" });
});

test("shoesAfter puts a picked pair first and takes an unticked one off", () => {
  assert.deepEqual(shoesAfter([SHOE_A, SHOE_B], { kind: "none" }, SHOE_A), [SHOE_A, SHOE_B]);
  assert.deepEqual(shoesAfter([SHOE_A, SHOE_B], { kind: "picked", id: SHOE_C }, SHOE_A), [SHOE_C, SHOE_A, SHOE_B]);
  assert.deepEqual(shoesAfter([SHOE_A, SHOE_B], { kind: "picked", id: SHOE_B }, SHOE_A), [SHOE_B, SHOE_A]);
  assert.deepEqual(shoesAfter([SHOE_A, SHOE_B], { kind: "unticked" }, SHOE_A), [SHOE_B]);
  assert.deepEqual(shoesAfter([], { kind: "unticked" }, null), []);
});

test("mergedShoes combines both lists with the picked pair first", () => {
  assert.deepEqual(
    mergedShoes({ target: [SHOE_B], edited: [SHOE_A, SHOE_B], change: { kind: "picked", id: SHOE_C }, startedWith: SHOE_A }),
    [SHOE_C, SHOE_B, SHOE_A]
  );
  assert.deepEqual(
    mergedShoes({ target: [SHOE_B], edited: [SHOE_A], change: { kind: "unticked" }, startedWith: SHOE_A }),
    [SHOE_B]
  );
});

test("an outfit edited in place scores as user-made, or as a favourite", () => {
  assert.equal(editedInPlaceScore({ score: 40, rating: 5 }), USER_MADE_SCORE);
  assert.equal(editedInPlaceScore({ score: 40, favourite: true }), FAVOURITE_OUTFIT_SCORE);
});

test("a claimed outfit's score never drops", () => {
  assert.equal(claimedScore({ score: 40 }), USER_MADE_SCORE);
  assert.equal(claimedScore({ score: 100 }), 100);
  assert.equal(claimedScore({ score: 60, favourite: true }), FAVOURITE_OUTFIT_SCORE);
});

test("movablePlans moves every plan of an unworn outfit, only unworn ones otherwise", () => {
  const plans = [
    { date: "2026-11-20", worn: true },
    { date: "2026-12-05", worn: false },
  ];

  assert.deepEqual(movablePlans(plans, false), plans);
  assert.deepEqual(movablePlans(plans, true), [{ date: "2026-12-05", worn: false }]);
  assert.deepEqual(movablePlans(undefined, true), []);
});
