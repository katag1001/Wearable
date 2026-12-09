// server/services/collectionDayService.js
//
// A day's outfits from one collection (context/collections.md) - Today
// with a collection picked (or the weekday's default), and the Plan tab's
// "By collection". Collections are small and specific, so nothing is
// dropped for the weather:
//
//  1. The collection's outfits that fit the day's weather (any weather
//     tier - todaySelectionService.todayFitOf) come first, ranked as
//     Today ranks (rankForToday - score, freshness, nudge, spreading; no
//     tag).
//  2. Then the rest, ranked the same way, each marked `outsideWeather`.
//
// At most `limit` in all. Outfits in `leaveOut` (hidden today, or planned
// for days nearby) are left out. Recently rejected outfits are kept out
// of the top places by the caller (Today only), as for a tag list.

const { Match } = require("../models/AllModels.js");
const { TODAY_OUTFIT_LIMIT } = require("../constants/todayOutfits.js");
const { TODAY_BUILD_CLOTHES_FIELDS, todayScorer } = require("./dayOutfitService.js");
const { rankForToday, todayFitOf } = require("./todaySelectionService.js");

// Pure: `matches` (one collection's) in the day's order, as
// [{ match, withTights, outsideWeather }].
const orderCollectionForDay = ({
  matches,
  todayRange,
  temperaturePreference = null,
  scoreOf,
  now = new Date(),
  limit = TODAY_OUTFIT_LIMIT,
  random = Math.random,
}) => {
  const fitOf = new Map();
  const fitting = [];
  const outside = [];

  matches.forEach((match) => {
    const fit = todayFitOf(match, todayRange, temperaturePreference);

    fitOf.set(match, fit);
    (fit ? fitting : outside).push(match);
  });

  const rank = (group, max) =>
    rankForToday({ matches: group, scoreOf, now, limit: Math.max(0, max), random });

  const first = rank(fitting, limit);
  const after = rank(outside, limit - first.length);

  return [
    ...first.map((match) => ({ match, withTights: fitOf.get(match).withTights, outsideWeather: false })),
    ...after.map((match) => ({ match, withTights: false, outsideWeather: true })),
  ];
};

// The collection's outfits for a day: { ordered, breakdownOf, trendNoteOf }
// - `ordered` as orderCollectionForDay's.
const selectCollectionForDay = async ({
  userId,
  collectionId,
  todayRange,
  leaveOut = [],
  now = new Date(),
  limit = TODAY_OUTFIT_LIMIT,
}) => {
  const left = new Set(leaveOut.map(String));

  const [matches, scorer] = await Promise.all([
    Match.find({ userId, collections: collectionId }).populate("clothes", TODAY_BUILD_CLOTHES_FIELDS),
    todayScorer(userId),
  ]);

  const ordered = orderCollectionForDay({
    matches: matches.filter((match) => !left.has(String(match._id))),
    todayRange,
    temperaturePreference: scorer.temperature,
    scoreOf: scorer.scoreOf,
    now,
    limit,
  });

  return { ordered, breakdownOf: scorer.breakdownOf, trendNoteOf: scorer.trendNoteOf };
};

module.exports = { orderCollectionForDay, selectCollectionForDay };
