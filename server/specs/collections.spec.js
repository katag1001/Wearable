const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const {
  cleanCollectionName,
  collectionDayValue,
  collectionIdOfDay,
  isNameTaken,
  sortCollections,
  uniqueIds,
} = require("../services/collectionService.js");
const { orderCollectionForDay } = require("../services/collectionDayService.js");
const {
  currentTodayCollection,
  weekdayCollection,
} = require("../services/todayCollectionService.js");
const { isProtectedMatch, UNPROTECTED_MATCH_FILTER } = require("../services/matchProtection.js");
const { parseMatchQuery, buildMatchFilter } = require("../services/matchQueryService.js");

const id = () => new mongoose.Types.ObjectId();

/* -------------------- Names and order -------------------- */

test("collection names are trimmed, spaces collapsed, and 1-30 characters", () => {
  assert.equal(cleanCollectionName("  Cycling   to work "), "Cycling to work");
  assert.equal(cleanCollectionName("   "), null);
  assert.equal(cleanCollectionName("x".repeat(31)), null);
  assert.equal(cleanCollectionName("x".repeat(30)), "x".repeat(30));
  assert.equal(cleanCollectionName(42), null);
});

test("a name is taken ignoring capitals, except by the collection being renamed", () => {
  const mine = { _id: id(), name: "Breastfeeding" };

  assert.equal(isNameTaken([mine], "breastfeeding"), true);
  assert.equal(isNameTaken([mine], "BREASTFEEDING", mine._id), false);
  assert.equal(isNameTaken([mine], "Cycling"), false);
});

test("collections are listed alphabetically ignoring capitals", () => {
  const sorted = sortCollections([{ name: "cycling" }, { name: "Beach" }, { name: "apres ski" }]);

  assert.deepEqual(sorted.map((c) => c.name), ["apres ski", "Beach", "cycling"]);
});

test("a weekday can hold a collection as collection:<id>", () => {
  const collectionId = String(id());

  assert.equal(collectionIdOfDay(collectionDayValue(collectionId)), collectionId);
  assert.equal(collectionIdOfDay("Business casual"), null);
  assert.equal(collectionIdOfDay("collection:nonsense"), null);
  assert.equal(collectionIdOfDay(null), null);
});

test("uniqueIds keeps valid ids once", () => {
  const a = String(id());

  assert.deepEqual(uniqueIds([a, a, "bad"]), [a]);
  assert.deepEqual(uniqueIds("nope"), []);
});

/* -------------------- Today's collection -------------------- */

test("today's collection counts only if built today and still there", () => {
  const cycling = { _id: id(), name: "Cycling" };
  const todayStart = new Date("2026-12-09T00:00:00Z");
  const preferences = {
    collections: [cycling],
    todayCollection: { id: cycling._id, builtAt: new Date("2026-12-09T08:00:00Z") },
  };

  assert.equal(currentTodayCollection(preferences, todayStart), cycling);
  assert.equal(
    currentTodayCollection({ ...preferences, todayCollection: { id: cycling._id, builtAt: new Date("2026-12-08T08:00:00Z") } }, todayStart),
    null
  );
  assert.equal(currentTodayCollection({ ...preferences, collections: [] }, todayStart), null);
  assert.equal(currentTodayCollection({ ...preferences, todayCollection: { id: null, builtAt: new Date() } }, todayStart), null);
});

test("a weekday's collection default is used only while the collection exists", () => {
  const cycling = { _id: id(), name: "Cycling" };
  const preferences = { collections: [cycling], monday: collectionDayValue(cycling._id), tuesday: "Business casual" };

  assert.equal(weekdayCollection(preferences, "monday"), cycling);
  assert.equal(weekdayCollection(preferences, "tuesday"), null);
  assert.equal(weekdayCollection({ ...preferences, collections: [] }, "monday"), null);
});

/* -------------------- A day's outfits from a collection -------------------- */

const NOW = new Date("2026-10-15T12:00:00Z");
const TODAY = { min: 10, max: 20 };
const NO_JITTER = () => 0.5;

const match = (name, min_temp, max_temp, score = 50) => ({
  _id: name,
  min_temp,
  max_temp,
  score,
  tags: [],
  clothes: [],
  lastWornDate: null,
});

const order = (matches, options = {}) =>
  orderCollectionForDay({
    matches,
    todayRange: TODAY,
    scoreOf: (m) => m.score,
    now: NOW,
    random: NO_JITTER,
    ...options,
  });

test("outfits that fit the weather come first, the rest after marked outsideWeather", () => {
  const rows = order([
    match("summer", 22, 35, 90),
    match("fits", 10, 20, 40),
    match("also fits", 9, 21, 60),
  ]);

  assert.deepEqual(rows.map((row) => row.match._id), ["also fits", "fits", "summer"]);
  assert.deepEqual(rows.map((row) => row.outsideWeather), [false, false, true]);
});

test("nothing is dropped for the weather, but the limit holds", () => {
  const rows = order([match("a", 30, 40), match("b", 30, 40), match("c", 10, 20)], { limit: 2 });

  assert.equal(rows.length, 2);
  assert.equal(rows[0].match._id, "c");
  assert.equal(rows[1].outsideWeather, true);
});

test("an empty collection gives no outfits", () => {
  assert.deepEqual(order([]), []);
});

/* -------------------- Protection and the outfits list -------------------- */

test("an outfit in a collection is protected, and the filter leaves it out", () => {
  assert.equal(isProtectedMatch({ collections: [id()] }), true);
  assert.equal(isProtectedMatch({ collections: [] }), false);
  assert.deepEqual(UNPROTECTED_MATCH_FILTER["collections.0"], { $exists: false });
});

test("the outfits list filters by one collection or any of several", () => {
  const a = String(id());
  const b = String(id());
  const userId = String(id());

  const one = JSON.stringify(buildMatchFilter(userId, parseMatchQuery({ collection: a })));
  const several = JSON.stringify(buildMatchFilter(userId, parseMatchQuery({ collections: `${a},${b}` })));
  const bad = JSON.stringify(buildMatchFilter(userId, parseMatchQuery({ collection: "nope" })));

  assert.ok(one.includes(`"collections":"${a}"`));
  assert.ok(several.includes(`"collections":{"$in":["${a}","${b}"]}`));
  assert.ok(bad.includes(`"_id":null`));
});
