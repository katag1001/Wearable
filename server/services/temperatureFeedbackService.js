// server/services/temperatureFeedbackService.js
//
// "Too hot" / "too cold" on the Today page. The outfit's own min_temp and
// max_temp move TEMPERATURE_FEEDBACK_SHIFT degrees (constants/scoring.js):
// up for too hot, so it's suggested on warmer days, down for too cold. The
// outfit is then hidden from today's list (Today.hidden) - not rejected,
// and its score doesn't change. It counts as changing the outfit by hand
// (userEdited), so automatic rematching keeps it.
//
// Only that one match changes, not the presets.
//
// WEATHER-FEEDBACK-FIT (new): only for an outfit that fits today's weather
// (its Today row's fitsToday - todaySelectionService.fitsToday). One on the
// list although it doesn't fit (nothing else did) was already known to be
// wrong for today, so the feedback teaches nothing: its range stays and it
// isn't marked userEdited - it's only hidden from today's list. No row
// (or a row from before fitsToday) counts as fitting.

const { Match, Today } = require("../models/AllModels.js");
const { TEMPERATURE_FEEDBACK_SHIFT } = require("../constants/scoring.js");

const FEEL_SHIFTS = {
  too_hot: TEMPERATURE_FEEDBACK_SHIFT,
  too_cold: -TEMPERATURE_FEEDBACK_SHIFT,
};

const isTemperatureFeel = (feel) => Object.hasOwn(FEEL_SHIFTS, feel);

// Pure: the outfit's new range.
function shiftedRange({ min_temp, max_temp }, feel) {
  const shift = FEEL_SHIFTS[feel];

  return { min_temp: min_temp + shift, max_temp: max_temp + shift };
}

// WEATHER-FEEDBACK-FIT (new). Pure: whether the feedback moves the range,
// from the outfit's Today row (or null).
function shiftsRange(todayRow) {
  return todayRow?.fitsToday !== false;
}

// Returns the match's { min_temp, max_temp } (moved, or as it was when
// it doesn't fit today), or null if there's no such match.
async function applyTemperatureFeedback(userId, matchId, feel) {
  const match = await Match.findOne({ _id: matchId, userId });

  if (!match) {
    return null;
  }

  // WEATHER-FEEDBACK-FIT: was always shifted and marked userEdited.
  const todayRow = await Today.findOne({ userId, matchId: match._id }).select("fitsToday").lean();

  if (shiftsRange(todayRow)) {
    Object.assign(match, shiftedRange(match, feel), { userEdited: true });
    await match.save();
  }

  await Today.updateMany({ userId, matchId: match._id }, { $set: { hidden: true } });

  return { min_temp: match.min_temp, max_temp: match.max_temp };
}

module.exports = { isTemperatureFeel, shiftedRange, shiftsRange, applyTemperatureFeedback };
