const test = require("node:test");
const assert = require("node:assert/strict");

const { cleanLayout } = require("../services/outfitLayoutService.js");

const match = { clothes: ["a1", "b2"] };
const piece = (fields) => ({ key: "a1", x: 0.5, y: 0.4, w: 0.5, ...fields });

test("a layout keeps its pieces in order, rounded, shoes included", () => {
  const { layout } = cleanLayout(
    [piece({ key: "b2", x: 0.123456 }), piece({}), piece({ key: "footwear", y: 0.9, w: 0.3 })],
    match
  );

  assert.deepEqual(layout.map((entry) => entry.key), ["b2", "a1", "footwear"]);
  assert.equal(layout[0].x, 0.1235);
});

test("null clears the layout", () => {
  assert.deepEqual(cleanLayout(null, match), { layout: null });
});

test("a piece not in the outfit, twice, or out of place is refused", () => {
  assert.ok(cleanLayout([piece({ key: "zz" })], match).error);
  assert.ok(cleanLayout([piece({}), piece({})], match).error);
  assert.ok(cleanLayout([piece({ x: 1.2 })], match).error);
  assert.ok(cleanLayout([piece({ w: 0.01 })], match).error);
  assert.ok(cleanLayout([piece({ y: "0.5" })], match).error);
  assert.ok(cleanLayout([], match).error);
  assert.ok(cleanLayout("nope", match).error);
});
