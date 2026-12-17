// OUTFIT-STORAGE (context/outfit-storage-plan.md): outfits store tags,
// colours and patterns as codes. These checks keep the code lists complete
// and the schema converting both ways.
const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const { TAG_CODES, COLOUR_CODES, PATTERN_CODES } = require("../constants/outfitLabelCodes.js");
const { OCCASION_TAGS } = require("../constants/occasionTags.js");
const { STORED_PATTERNS } = require("../constants/patternRules.js");
const COLOURS = require("../../shared/colors.json").map(({ name }) => name);
const { Match } = require("../models/AllModels.js");
const { knownLabels, labelsMatching, decodeLabels } = require("../utils/outfitLabels.js");

const missing = (names, codes) => names.filter((name) => !codes.includes(name));

test("every tag, colour and pattern has a code (add new ones to the END of outfitLabelCodes.js)", () => {
  assert.deepEqual(missing(OCCASION_TAGS, TAG_CODES), []);
  assert.deepEqual(missing(COLOURS, COLOUR_CODES), []);
  assert.deepEqual(missing(STORED_PATTERNS, PATTERN_CODES), []);
});

test("no name has two codes", () => {
  for (const codes of [TAG_CODES, COLOUR_CODES, PATTERN_CODES]) {
    assert.equal(new Set(codes).size, codes.length);
  }
});

test("codes already in use never move (append only)", () => {
  assert.equal(TAG_CODES[0], "Comfy casual");
  assert.equal(TAG_CODES[26], "Lounge / home");
  assert.equal(COLOUR_CODES[0], "White");
  assert.equal(COLOUR_CODES[31], "Burgundy");
  assert.equal(PATTERN_CODES[0], "Plain");
  assert.equal(PATTERN_CODES[25], "Simple");
});

const outfit = (fields) =>
  new Match({
    clothes: [new mongoose.Types.ObjectId()],
    userId: new mongoose.Types.ObjectId(),
    min_temp: 5,
    max_temp: 15,
    spring: true,
    summer: false,
    autumn: true,
    winter: false,
    score: 70,
    ...fields,
  });

test("an outfit stores codes and reads back names, dropping names with no code", () => {
  const match = outfit({ tags: ["Errands", "Old tag"], colors: ["Navy", "Cream"], patterns: ["Check"] });
  const stored = match.toObject({ getters: false });

  assert.deepEqual([...stored.tags], [3]);
  assert.deepEqual([...stored.colors], [23, 1]);
  assert.deepEqual([...stored.patterns], [5]);
  assert.deepEqual(match.tags, ["Errands"]);
  assert.deepEqual(match.toJSON().colors, ["Navy", "Cream"]);
  assert.deepEqual(match.toObject().patterns, ["Check"]);
  assert.equal("id" in match.toJSON(), false);
});

test("filters and updates by name become codes", () => {
  const query = Match.find({ tags: "Errands", colors: { $in: ["Navy"] }, patterns: { $all: ["Check"] } });
  query.cast(Match);

  assert.deepEqual(JSON.parse(JSON.stringify(query.getFilter())), {
    tags: 3,
    colors: { $in: [23] },
    patterns: { $all: [5] },
  });

  const update = Match.updateOne({}, { $set: { tags: ["Party", "Old tag"] } });
  assert.deepEqual(JSON.parse(JSON.stringify(update._castUpdate(update._update))), { $set: { tags: [15] } });
});

test("an outfit read from the database gives names", () => {
  const match = Match.hydrate({ _id: new mongoose.Types.ObjectId(), tags: [0, 22], colors: [4], patterns: [25] });

  assert.deepEqual(match.tags, ["Comfy casual", "Beach / pool"]);
  assert.deepEqual(match.colors, ["Black"]);
  assert.deepEqual(match.patterns, ["Simple"]);
});

test("label helpers: known names, names a search finds, codes back to names", () => {
  assert.deepEqual(knownLabels("colors", ["Navy", "Mauve"]), ["Navy"]);
  assert.deepEqual(labelsMatching("patterns", /dot/i), ["Small dot", "Bold dot"]);
  assert.deepEqual(decodeLabels("tags", [3, 8]), ["Errands", "Day out"]);
  assert.deepEqual(decodeLabels("tags", ["Errands"]), ["Errands"]);
});

// ITEM-TAGS: clothing items and shoes store their tags as codes too.
test("an item's tags and possibleTags store codes and read back names", () => {
  const { Clothes, Footwear } = require("../models/AllModels.js");
  const { itemView } = require("../utils/outfitLabels.js");

  const item = new Clothes({ name: "Shirt", tags: ["Errands", "Old tag"], possibleTags: ["Party"], colors: ["Navy"] });
  const stored = item.toObject({ getters: false });

  assert.deepEqual([...stored.tags], [3]);
  assert.deepEqual([...stored.possibleTags], [15]);
  assert.deepEqual(item.toJSON().tags, ["Errands"]);
  assert.deepEqual(item.possibleTags, ["Party"]);
  assert.deepEqual([...stored.colors], ["Navy"]);

  const shoe = new Footwear({ name: "Boots", tags: ["Day out"], colors: ["Black"], styles: [], subtype: "Ankle boots" });
  assert.deepEqual([...shoe.toObject({ getters: false }).tags], [8]);

  const query = Clothes.find({ tags: { $in: ["Errands"] } });
  query.cast(Clothes);
  assert.deepEqual(JSON.parse(JSON.stringify(query.getFilter())), { tags: { $in: [3] } });

  assert.deepEqual(itemView({ _id: "x", tags: [3, 8], possibleTags: [15] }), { _id: "x", tags: ["Errands", "Day out"], possibleTags: ["Party"] });
});
