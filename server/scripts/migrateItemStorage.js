// server/scripts/migrateItemStorage.js
//
// ONE-OFF (2026-12-17) - delete after it has run.
//
// Brings the saved data in line with the ITEM-TAGS clean-up:
//  - clothes: tags and possibleTags, names -> codes (constants/
//    outfitLabelCodes.js TAG_CODES); a name with no code is reported and
//    dropped;
//  - footwear: tags, the same;
//  - Today entries: removes scoreBreakdown (test-only, no longer saved);
//  - preferences: removes favouriteColourFamilies (the quiz step was
//    removed 2026-12-06);
//  - syncIndexes() on Clothes, Footwear and MatchScore: drops their
//    userId-only indexes (their { userId, ... } indexes serve those
//    queries);
//  - drops the empty, unused footwearscores collection (its model was
//    removed with commit 2cb42fd) - only if it's still empty.
// Prints sizes before and after. Nothing else changes.
//
// Run it with the ITEM-TAGS server code (the old code can't read codes).
//
//   node server/scripts/migrateItemStorage.js           (counts only, changes nothing)
//   node server/scripts/migrateItemStorage.js --confirm (migrates)
//
// Reads MONGO from server/.env, like the server does.

const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const { Clothes, Footwear, MatchScore, Today, Preferences } = require("../models/AllModels.js");
const { TAG_CODES } = require("../constants/outfitLabelCodes.js");

const BATCH = 1000;

// The $set for one item's tag fields, or null when they're already codes.
function tagCodes(doc, fields, unknownNames) {
  const $set = {};

  fields.forEach((field) => {
    const list = doc[field];
    if (!Array.isArray(list) || list.every((value) => typeof value === "number")) return;

    $set[field] = list.flatMap((value) => {
      if (typeof value === "number") return [value];
      const code = TAG_CODES.indexOf(value);
      if (code === -1) {
        unknownNames.add(`${field}: ${value}`);
        return [];
      }
      return [code];
    });
  });

  return Object.keys($set).length ? $set : null;
}

async function sizeOf(collection) {
  try {
    const [stats] = await collection.aggregate([{ $collStats: { storageStats: {} } }]).toArray();
    const { count, size, totalIndexSize, indexSizes } = stats.storageStats;
    return `${count} docs, data ${(size / 1e3).toFixed(1)} KB, indexes ${(totalIndexSize / 1e3).toFixed(0)} KB (${Object.keys(indexSizes).join(", ")})`;
  } catch {
    return "no collection";
  }
}

async function migrateTags(Model, fields, confirm) {
  const unknownNames = new Set();
  let seen = 0;
  let operations = [];
  let changed = 0;

  // Raw driver reads: the schema would turn old names into codes itself.
  for await (const doc of Model.collection.find({}, { projection: Object.fromEntries(fields.map((f) => [f, 1])) })) {
    seen += 1;
    const $set = tagCodes(doc, fields, unknownNames);
    if (!$set) continue;

    changed += 1;
    operations.push({ updateOne: { filter: { _id: doc._id }, update: { $set } } });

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

async function unsetField(Model, field, confirm) {
  const filter = { [field]: { $exists: true } };
  const count = await Model.collection.countDocuments(filter);
  if (confirm && count) await Model.collection.updateMany(filter, { $unset: { [field]: "" } });
  return count;
}

async function run() {
  await mongoose.connect(process.env.MONGO);
  const confirm = process.argv.includes("--confirm");
  const verb = confirm ? "changed" : "would change";
  const db = mongoose.connection.db;

  try {
    console.log("before:");
    for (const Model of [Clothes, Footwear, MatchScore, Today, Preferences]) {
      console.log(`  ${Model.collection.collectionName}: ${await sizeOf(Model.collection)}`);
    }
    console.log(`  footwearscores: ${await sizeOf(db.collection("footwearscores"))}`);

    for (const [Model, fields] of [
      [Clothes, ["tags", "possibleTags"]],
      [Footwear, ["tags"]],
    ]) {
      const { seen, changed, unknownNames } = await migrateTags(Model, fields, confirm);
      console.log(`\n${Model.collection.collectionName}: tags of ${changed} of ${seen} ${verb}.`);
      if (unknownNames.length) console.log("  Names with no code (dropped):", unknownNames.join("; "));
    }

    console.log(`\ntodays: scoreBreakdown on ${await unsetField(Today, "scoreBreakdown", confirm)} entries ${verb}.`);
    console.log(
      `preferences: favouriteColourFamilies on ${await unsetField(Preferences, "favouriteColourFamilies", confirm)} ${verb}.`
    );

    const footwearScores = await db.listCollections({ name: "footwearscores" }).toArray();
    const footwearScoreCount = footwearScores.length ? await db.collection("footwearscores").countDocuments() : null;

    if (footwearScoreCount === null) {
      console.log("footwearscores: not there.");
    } else if (footwearScoreCount > 0) {
      console.log(`footwearscores: has ${footwearScoreCount} documents - left alone, check it first.`);
    } else {
      console.log(`footwearscores: empty - ${confirm ? "dropped" : "would be dropped"}.`);
      if (confirm) await db.collection("footwearscores").drop();
    }

    if (!confirm) {
      console.log("\nNothing changed. Run again with --confirm to migrate.");
      return;
    }

    console.log("\nindexes dropped:");
    for (const Model of [Clothes, Footwear, MatchScore]) {
      const dropped = await Model.syncIndexes();
      console.log(`  ${Model.collection.collectionName}: ${dropped.length ? dropped.join(", ") : "none"}`);
    }

    console.log("\nafter:");
    for (const Model of [Clothes, Footwear, MatchScore, Today, Preferences]) {
      console.log(`  ${Model.collection.collectionName}: ${await sizeOf(Model.collection)}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
