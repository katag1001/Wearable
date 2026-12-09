// server/services/todayCollectionService.js
//
// Today built from one of the user's collections (context/collections.md):
// which collection today's list is for. The picking itself:
// collectionDayService.js; the build: allControllers buildToday.
//
//  - A collection picked on Today (POST /today/tag with collectionId), or
//    the weekday's default ("collection:<id>" in the weekly preferences).
//    A tag picked on Today wins over a weekday collection.
//  - Kept on Preferences.todayCollection ({ id, builtAt }) - so every
//    device shows it, and a rebuild after a preference change keeps it.
//    A list built for a tag sets id to null.

const { Preferences } = require("../models/AllModels.js");
const { collectionIdOfDay } = require("./collectionService.js");

const sameId = (a, b) => String(a) === String(b);

// Pure: the user's collection with this id, or null.
const findCollection = (collections, id) =>
  id ? (collections || []).find((collection) => sameId(collection._id, id)) ?? null : null;

// Pure: the collection today's list was last built from, if it was built
// today (since `todayStart`) and the collection still exists - else null.
const currentTodayCollection = (preferences, todayStart) => {
  const today = preferences?.todayCollection;

  if (!today?.id || !today.builtAt || today.builtAt < todayStart) return null;

  return findCollection(preferences.collections, today.id);
};

// Pure: the collection the weekday defaults to, or null (a tag, nothing,
// or a collection since deleted).
const weekdayCollection = (preferences, dayOfWeek) =>
  findCollection(preferences?.collections, collectionIdOfDay(preferences?.[dayOfWeek]));

// The preferences fields these read.
const TODAY_COLLECTION_FIELDS = "collections todayCollection monday tuesday wednesday thursday friday saturday sunday";

const loadTodayCollectionPreferences = (userId) =>
  Preferences.findOne({ userId }).select(TODAY_COLLECTION_FIELDS).lean();

module.exports = {
  findCollection,
  currentTodayCollection,
  weekdayCollection,
  loadTodayCollectionPreferences,
};
