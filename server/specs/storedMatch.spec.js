// OUTFIT-STORAGE (context/outfit-storage-plan.md): automatic outfits are
// saved without the fields they don't use yet.
const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const { Match, PendingMatch } = require("../models/AllModels.js");
const { SPARSE_DEFAULTS, toStoredMatch, insertStoredMatches, outfitView } = require("../utils/storedMatch.js");
const { clothesKey } = require("../utils/clothesKey.js");

const automatic = (fields = {}) => ({
  clothes: [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()],
  userId: new mongoose.Types.ObjectId(),
  colors: ["Navy"],
  patterns: ["Plain"],
  tags: ["Errands", "Day out"],
  min_temp: 8,
  max_temp: 18,
  tights: false,
  spring: true,
  summer: false,
  autumn: true,
  winter: false,
  score: 74,
  userMade: false,
  favourite: false,
  lastWornDate: null,
  ...fields,
});

test("an automatic outfit is stored without its default-valued fields, with codes and its key", async () => {
  const data = automatic();
  const stored = await toStoredMatch(data, Match);

  for (const field of Object.keys(SPARSE_DEFAULTS)) {
    assert.equal(field in stored, false, field);
  }

  assert.equal("__v" in stored, false);
  assert.equal(stored.clothesKey, clothesKey(data.clothes));
  assert.deepEqual([...stored.tags], [3, 8]);
  assert.deepEqual([...stored.colors], [23]);
  assert.equal(stored.score, 74);
  assert.equal(stored.spring, true);
  assert.equal(stored.summer, false);
});

test("fields that aren't at their default are kept", async () => {
  const basedOn = new mongoose.Types.ObjectId();
  const stored = await toStoredMatch(automatic({ tights: true, basedOn }), Match);

  assert.equal(stored.tights, true);
  assert.equal(String(stored.basedOn), String(basedOn));
});

test("read back through Mongoose, a stored outfit shows the defaults again", async () => {
  const stored = await toStoredMatch(automatic(), Match);
  const match = Match.hydrate(stored);

  assert.equal(match.favourite, false);
  assert.equal(match.timesWorn, 0);
  assert.equal(match.lastWornDate, null);
  assert.deepEqual([...match.footwear], []);
  assert.deepEqual([...match.plannedFor], []);
  assert.deepEqual(match.tags, ["Errands", "Day out"]);
});

test("an outfit that fails validation is skipped, the rest are saved lean", async (t) => {
  const calls = [];
  t.mock.method(PendingMatch, "insertMany", async (docs, options) => {
    calls.push({ docs, options });
    return docs;
  });

  await insertStoredMatches([automatic(), automatic({ score: 74.5 }), automatic()], PendingMatch);

  assert.equal(calls.length, 1);
  assert.equal(calls[0].docs.length, 2);
  assert.deepEqual(calls[0].options, { ordered: false, lean: true });
  assert.equal("favourite" in calls[0].docs[0], false);
});

test("nothing valid to save: no insert", async (t) => {
  const insert = t.mock.method(Match, "insertMany", async () => []);

  await insertStoredMatches([automatic({ score: -1 })], Match);

  assert.equal(insert.mock.callCount(), 0);
});

test("outfitView puts names and defaults back on a lean outfit", () => {
  const view = outfitView({ _id: "a", tags: [3], colors: [23], patterns: [0], favourite: true, score: 70 });

  assert.deepEqual(view.tags, ["Errands"]);
  assert.deepEqual(view.colors, ["Navy"]);
  assert.deepEqual(view.patterns, ["Plain"]);
  assert.equal(view.favourite, true);
  assert.equal(view.userMade, false);
  assert.deepEqual(view.footwear, []);
  assert.equal(view.lastWornDate, null);
  assert.equal(outfitView(null), null);
});
