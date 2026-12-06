const test = require("node:test");
const assert = require("node:assert/strict");

const { cleanLayout, cleanBackground } = require("../services/outfitLayoutService.js");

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

test("stickers are kept by id, wherever they're layered", () => {
  const { layout } = cleanLayout(
    [piece({ key: "sticker:coffee" }), piece({}), piece({ key: "sticker:lip-gloss", w: 0.2 })],
    match
  );

  assert.deepEqual(layout.map((entry) => entry.key), ["sticker:coffee", "a1", "sticker:lip-gloss"]);
});

test("a badly named, repeated or excess sticker is refused", () => {
  assert.ok(cleanLayout([piece({ key: "sticker:" })], match).error);
  assert.ok(cleanLayout([piece({ key: "sticker:Bad Id" })], match).error);
  assert.ok(cleanLayout([piece({ key: "sticker:mug" }), piece({ key: "sticker:mug" })], match).error);

  const many = Array.from({ length: 21 }, (_, i) => piece({ key: `sticker:s${i}` }));
  assert.ok(cleanLayout(many, match).error);
});

test("a background is an id, null to clear, or left out to keep", () => {
  assert.deepEqual(cleanBackground("leopard"), { background: "leopard" });
  assert.deepEqual(cleanBackground(null), { background: null });
  assert.deepEqual(cleanBackground(undefined), { background: undefined });
  assert.ok(cleanBackground("../x").error);
  assert.ok(cleanBackground(4).error);
});
