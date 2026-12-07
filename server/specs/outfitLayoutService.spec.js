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

const words = (fields) => piece({ key: "text:a1b2", text: "date night", font: "pacifico", colour: "hot-pink", ...fields });

test("words keep their text, font, colour and turn", () => {
  const { layout } = cleanLayout([words({ text: "  date\n\n night ", r: 0.523456 })], match);

  assert.deepEqual(layout[0], {
    key: "text:a1b2",
    x: 0.5,
    y: 0.4,
    w: 0.5,
    r: 0.5235,
    text: "date\nnight",
    font: "pacifico",
    colour: "hot-pink",
  });
});

test("stickers turn, clothes don't, upright saves no turn", () => {
  const { layout } = cleanLayout(
    [piece({ key: "sticker:mug", r: -1.2 }), piece({ r: 1 }), piece({ key: "sticker:pizza", r: 0 })],
    match
  );

  assert.equal(layout[0].r, -1.2);
  assert.equal(layout[1].r, undefined);
  assert.equal(layout[2].r, undefined);
});

test("words with no text, too much, an unknown font or colour, or turned too far are refused", () => {
  assert.ok(cleanLayout([words({ text: "   " })], match).error);
  assert.ok(cleanLayout([words({ text: "x".repeat(41) })], match).error);
  assert.ok(cleanLayout([words({ text: "a\nb\nc\nd" })], match).error);
  assert.ok(cleanLayout([words({ font: "comic-sans" })], match).error);
  assert.ok(cleanLayout([words({ colour: "#ff0000" })], match).error);
  assert.ok(cleanLayout([words({ r: 4 })], match).error);

  const many = Array.from({ length: 11 }, (_, i) => words({ key: `text:t${i}` }));
  assert.ok(cleanLayout(many, match).error);
});
