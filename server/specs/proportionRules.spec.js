const test = require("node:test");
const assert = require("node:assert/strict");

const { lengthOf, sleevesOf, pairBlock, outfitBlock, pairAdjustments, pairAdjustmentTotal } = require("../services/proportionRules.js");

const piece = (type, subtype, extra = {}) => ({ type, subtype, colors: ["Cream"], ...extra });

test("lengthOf takes the type's length where the type decides it, else the analysed one", () => {
  assert.equal(lengthOf(piece("bottom", "Floaty maxi skirt")), "Ankle");
  assert.equal(lengthOf(piece("onepiece", "Maxi dress", { length: "Knee" })), "Ankle");
  assert.equal(lengthOf(piece("onepiece", "Summer dress", { length: "Knee" })), "Knee");
  assert.equal(lengthOf(piece("bottom", "Chinos", { length: "Ankle" })), null);
  assert.equal(lengthOf(piece("top", "Short t-shirt")), null);
});

test("nothing is blocked or adjusted when the analysed fields are missing", () => {
  const top = piece("top", "Short t-shirt");
  const jacket = piece("outer", "Bomber");

  assert.equal(pairBlock(top, jacket), null);
  assert.deepEqual(pairAdjustments(top, piece("bottom", "Mom jeans")), []);
});

test("an off-the-shoulder piece never has outerwear or a layer over it", () => {
  const off = piece("top", "Off-the-shoulder top", { offShoulder: true });

  assert.ok(pairBlock(off, piece("outer", "Wool coat")));
  assert.ok(pairBlock(piece("top", "Light cardigan"), off));
  assert.equal(pairBlock(off, piece("bottom", "Mom jeans")), null);
});

test("big sleeves are blocked under a cardigan or jumper, but not under a jacket", () => {
  const dress = piece("onepiece", "Summer dress", { sleeves: "Big" });

  assert.ok(pairBlock(dress, piece("top", "Light cardigan")));
  assert.equal(pairBlock(dress, piece("outer", "Leather jacket")), null);
  assert.equal(pairBlock(piece("onepiece", "Summer dress"), piece("top", "Light cardigan")), null);
});

test("a top goes under a dress only when the dress is sleeveless", () => {
  const tee = piece("top", "Short t-shirt");
  const turtleneck = piece("top", "Long turtleneck");

  assert.equal(pairBlock(turtleneck, piece("onepiece", "Winter dress", { sleeves: "Sleeveless" })), null);
  assert.ok(pairBlock(turtleneck, piece("onepiece", "Winter dress", { sleeves: "Regular" })));
  assert.ok(pairBlock(piece("onepiece", "Casual dress", { sleeves: "Big" }), tee));
  // No sleeves answer counts as sleeved.
  assert.ok(pairBlock(tee, piece("onepiece", "Casual dress")));
  // A strappy summer dress is always sleeveless.
  assert.equal(pairBlock(tee, piece("onepiece", "Strappy summer dress", { sleeves: "Regular" })), null);
  // Over-layers, and tops with a jumpsuit, aren't affected.
  assert.equal(pairBlock(piece("top", "Light cardigan"), piece("onepiece", "Casual dress")), null);
  assert.equal(pairBlock(tee, piece("onepiece", "Jumpsuit")), null);
});

test("sleevesOf reads only known answers on tops and one-pieces", () => {
  assert.equal(sleevesOf(piece("top", "Vest", { sleeves: "Sleeveless" })), "Sleeveless");
  assert.equal(sleevesOf(piece("top", "Vest", { sleeves: "Not applicable" })), null);
  assert.equal(sleevesOf(piece("outer", "Bomber", { sleeves: "Regular" })), null);
  assert.equal(sleevesOf(piece("onepiece", "Strappy summer dress")), "Sleeveless");
});

test("a layer underneath may never end below the one over it, however short the jacket", () => {
  const tee = piece("top", "Short t-shirt", { length: "Hip" });

  assert.ok(pairBlock(tee, piece("outer", "Bomber", { length: "Waist" })));
  assert.equal(pairBlock(tee, piece("outer", "Wool coat", { length: "Knee" })), null);
  assert.ok(pairBlock(piece("top", "Linen shirt", { length: "Thigh" }), piece("top", "Fine-knit jumper", { length: "Hip" })));
});

test("a knee or calf length coat is blocked with an ankle-length skirt or dress", () => {
  const coat = piece("outer", "Classic trench", { length: "Knee" });

  assert.ok(pairBlock(coat, piece("bottom", "Floaty maxi skirt")));
  assert.equal(pairBlock(coat, piece("bottom", "Midi-skirt")), null);
  assert.equal(pairBlock(piece("outer", "Wool coat", { length: "Ankle" }), piece("onepiece", "Maxi dress")), null);
});

test("velvet is blocked with a knit top", () => {
  const velvet = piece("top", "Buttondown shirt", { fabric: "Velvet" });

  assert.ok(pairBlock(velvet, piece("top", "Light cardigan")));
  assert.ok(pairBlock(piece("bottom", "Wide leg jeans", { fabric: "Velvet" }), piece("top", "Short t-shirt", { fabric: "Fine knit" })));
  assert.equal(pairBlock(velvet, piece("bottom", "Slim jeans", { fabric: "Denim" })), null);
});

test("outfitBlock rejects one colour and one fabric all over, but not a single piece", () => {
  const a = piece("top", "Denim shirt", { colors: ["Dark Blue"], fabric: "Denim" });
  const b = piece("bottom", "Wide leg jeans", { colors: ["Dark Blue"], fabric: "Denim" });

  assert.ok(outfitBlock([a, b]));
  assert.equal(outfitBlock([a, { ...b, colors: ["Light Blue"] }]), null);
  assert.equal(outfitBlock([a, { ...b, fabric: "" }]), null);
  assert.equal(outfitBlock([a]), null);
});

test("pair changes for crops, rise and long skirts", () => {
  const cropped = piece("top", "Short t-shirt", { length: "Cropped" });
  const long = piece("top", "Oversized shirt", { length: "Thigh" });

  assert.equal(pairAdjustmentTotal(cropped, piece("bottom", "Mom jeans", { rise: "High" })), 5);
  assert.equal(pairAdjustmentTotal(cropped, piece("bottom", "Baggy jeans", { rise: "Low" })), -5);
  assert.equal(pairAdjustmentTotal(long, piece("bottom", "Slim jeans", { rise: "Mid" })), 5);
  assert.equal(pairAdjustmentTotal(cropped, piece("bottom", "Floaty maxi skirt", { rise: "Mid" })), 5);
  assert.equal(pairAdjustmentTotal(long, piece("bottom", "Midi-skirt", { rise: "Mid" })), -5);
});

test("pair changes for cropped jackets and long coats", () => {
  assert.equal(pairAdjustmentTotal(piece("outer", "Cropped jacket"), piece("bottom", "Wide leg jeans")), 5);
  assert.equal(pairAdjustmentTotal(piece("outer", "Bomber", { length: "Waist" }), piece("bottom", "Wide leg jeans")), 0);
  assert.equal(pairAdjustmentTotal(piece("outer", "Wool coat", { length: "Knee" }), piece("top", "Croptop", { length: "Cropped" })), -5);
});

test("a waist-length Corset top over a longer shirt or long-sleeve t-shirt isn't blocked", () => {
  const corset = { type: "top", subtype: "Corset top", length: "Waist" };

  assert.equal(pairBlock(corset, { type: "top", subtype: "Buttondown shirt", length: "Hip" }), null);
  assert.equal(pairBlock(corset, { type: "top", subtype: "Long-sleeve t-shirt", length: "Hip" }), null);
});
