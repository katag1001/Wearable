// server/services/todayScoreService.js
//
// An outfit's Today score: its saved score plus points that only count
// while today's list is chosen (services/todaySelectionService.js) - they
// are never saved:
//  - trend points for being on current trends, by how much the user
//    follows them (services/trendService.js);
//  - FAVOURITE_ITEM_BONUS if any of its items is a favourite.
// Pure - no DB access. todayScoreBreakdown gives the parts (no longer
// saved on Today entries - that test-only field was removed 2026-12-17).

const { FAVOURITE_ITEM_BONUS } = require("../constants/todayOutfits.js");
const { trendPoints, trendsOn } = require("./trendService.js");

// `match.clothes` must be populated (subtype, colors, pattern, favourite).
const itemsOf = (match) => (match.clothes || []).filter(Boolean);

// `context`: { trends (the running ones), trendsLevel }.
// Returns { saved, trend, favouriteItem, total }.
function todayScoreBreakdown(match, { trends = [], trendsLevel }) {
  const items = itemsOf(match);

  const parts = {
    saved: typeof match.score === "number" ? match.score : 0,
    trend: trendPoints(trendsOn(items, trends).length, trendsLevel),
    favouriteItem: items.some((item) => item.favourite) ? FAVOURITE_ITEM_BONUS : 0,
  };

  return {
    ...parts,
    total: parts.saved + parts.trend + parts.favouriteItem,
  };
}

const todayScoreOf = (match, context) => todayScoreBreakdown(match, context).total;

// { label, plural, imageKey } of the first trend the outfit is on - or
// null. TODAY-ACTIONS: for everyone (was only users who care a lot about
// trends, level 4+); TREND-IMAGE: with its picture's key (or null).
function trendNoteOf(match, { trends = [] }) {
  const [trend] = trendsOn(itemsOf(match), trends);

  return trend
    ? { label: trend.label, plural: Boolean(trend.plural), imageKey: trend.imageKey || null }
    : null;
}

module.exports = { todayScoreOf, todayScoreBreakdown, trendNoteOf };
