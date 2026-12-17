// server/scripts/migrateOutfitStorage.js
//
// ONE-OFF (context/outfit-storage-plan.md, step 6) - delete after it has run.
//
// Moves the outfits already saved (Match and PendingMatch) to the leaner
// storage of OUTFIT-STORAGE plan A:
//  - tags, colours and patterns: names -> codes (constants/
//    outfitLabelCodes.js); a name with no code is reported and dropped;
//  - clothesKey: the new short fingerprint (utils/clothesKey.js);
//  - removes the leftover fields type, topCount, bottomCount,
//    onepieceCount, outerCount, hasOuter;
//  - removes every field in utils/storedMatch.js SPARSE_DEFAULTS that
//    holds its default;
//  - then syncIndexes(): drops the userId-only index and the two old ones
//    (userId+_id, userId+favourite+score), makes the plan index partial.
// Prints the collection sizes before and after.
//
// Nothing is rematched or rescored; scores, wear history, plans,
// favourites and collections are untouched.
//
// Run it AFTER the plan A server code is deployed (the old code can't read
// codes; the new code can't find old names in its filters).
//
//   node server/scripts/migrateOutfitStorage.js           (counts only, changes nothing)
//   node server/scripts/migrateOutfitStorage.js --confirm (migrates)
//
// Reads MONGO from server/.env, like the server does.

const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const { Match, PendingMatch } = require("../models/AllModels.js");
const { TAG_CODES, COLOUR_CODES, PATTERN_CODES } = require("../constants/outfitLabelCodes.js");
const { clothesKey } = require("../utils/clothesKey.js");
const { SPARSE_DEFAULTS } = require("../utils/storedMatch.js");

const LEFTOVER_FIELDS = ["type", "topCount", "bottomCount", "onepieceCount", "outerCount", "hasOuter"];
const LABELS = { tags: TAG_CODES, colors: COLOUR_CODES, patterns: PATTERN_CODES };
const BATCH = 1000;

const isDefault = (value, fallback) =>
  Array.isArray(fallback) ? Array.isArray(value) && value.length === 0 : value === fallback;

// The update for one stored outfit, or null when it's already migrated.
function migration(doc, unknownNames) {
  const $set = {};
  const $unset = {};

  Object.entries(LABELS).forEach(([field, names]) => {
    const list = doc[field];
    if (!Array.isArray(list) || list.every((value) => typeof value === "number")) return;

    $set[field] = list.flatMap((value) => {
      if (typeof value === "number") return [value];
      const code = names.indexOf(value);
      if (code === -1) {
        unknownNames.add(`${field}: ${value}`);
        return [];
      }
      return [code];
    });
  });

  const key = clothesKey(doc.clothes || []);
  if (doc.clothesKey !== key) $set.clothesKey = key;

  LEFTOVER_FIELDS.forEach((field) => {
    if (field in doc) $unset[field] = "";
  });

  Object.entries(SPARSE_DEFAULTS).forEach(([field, fallback]) => {
    if (field in doc && isDefault(doc[field], fallback)) $unset[field] = "";
  });

  const update = {};
  if (Object.keys($set).length) update.$set = $set;
  if (Object.keys($unset).length) update.$unset = $unset;

  return Object.keys(update).length ? update : null;
}

async function sizeOf(Model) {
  const [stats] = await Model.collection.aggregate([{ $collStats: { storageStats: {} } }]).toArray();
  const { count, size, storageSize, totalIndexSize, indexSizes } = stats.storageStats;
  const mb = (bytes) => (bytes / 1e6).toFixed(2) + " MB";

  return {
    outfits: count,
    data: mb(size),
    onDisk: mb(storageSize),
    indexes: mb(totalIndexSize),
    perOutfit: count ? Math.round((size + totalIndexSize) / count) + " B (data + indexes)" : "-",
    indexNames: Object.keys(indexSizes).join(", "),
  };
}

async function migrateCollection(Model, confirm) {
  const unknownNames = new Set();
  // Raw driver reads: the schema would turn old names into codes (or drop them) itself.
  const cursor = Model.collection.find({});
  let seen = 0;
  let changed = 0;
  let operations = [];

  for await (const doc of cursor) {
    seen += 1;
    const update = migration(doc, unknownNames);
    if (!update) continue;

    changed += 1;
    operations.push({ updateOne: { filter: { _id: doc._id }, update } });

    if (confirm && operations.length >= BATCH) {
      await Model.collection.bulkWrite(operations, { ordered: false });
      operations = [];
    }
  }

  if (confirm && operations.length) {
    await Model.collection.bulkWrite(operations, { ordered: false });
  }

  return { seen, changed, unknownNames: [...unknownNames] };
}

async function run() {
  await mongoose.connect(process.env.MONGO);
  const confirm = process.argv.includes("--confirm");

  try {
    for (const Model of [Match, PendingMatch]) {
      const name = Model.collection.collectionName;
      console.log(`\n== ${name} ==`);
      console.log("before:", await sizeOf(Model).catch(() => "no collection yet"));

      const { seen, changed, unknownNames } = await migrateCollection(Model, confirm);
      console.log(`${changed} of ${seen} outfits ${confirm ? "migrated" : "would change"}.`);
      if (unknownNames.length) {
        console.log("Names with no code (dropped):", unknownNames.join("; "));
      }

      if (!confirm) continue;

      const dropped = await Model.syncIndexes();
      console.log("indexes dropped:", dropped.length ? dropped.join(", ") : "none");
      console.log("after:", await sizeOf(Model).catch(() => "no collection yet"));
    }

    if (!confirm) {
      console.log("\nNothing changed. Run again with --confirm to migrate.");
    }
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  run().catch((error) => {
    console.error("Migration failed:", error);
    process.exit(1);
  });
}

module.exports = { migration };
