const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const { Match } = require("../models/AllModels.js");
const { clothesKey } = require("../utils/clothesKey.js");
const { msUntilDeadline } = require("../utils/functionDeadline.js");

test("a match's clothesKey is set from its clothes, whatever their order", async () => {
  const [a, b] = [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()];
  const match = new Match({ clothes: [b, a] });

  await match.validate().catch(() => {});

  assert.equal(match.clothesKey, clothesKey([a, b]));
  assert.equal(clothesKey([a, b]), clothesKey([b, a]));
});

test("clothesKey is a short fingerprint, different for different outfits", () => {
  const ids = Array.from({ length: 4 }, () => new mongoose.Types.ObjectId());
  const key = clothesKey(ids);

  assert.equal(key.length, 16);
  assert.match(key, /^[A-Za-z0-9_-]+$/);
  assert.notEqual(key, clothesKey(ids.slice(0, 3)));
  assert.equal(key, clothesKey([...ids].reverse().map(String)));
});

test("outside Vercel there's no function deadline", () => {
  assert.equal(msUntilDeadline(), Infinity);
});
