// server/services/matchFavouriteService.js
//
// The favourite heart on an outfit sets its stored score outright and
// drops the favourite-item bonus, so favouriting one of its clothes can't
// nudge it any more. Numbers: constants/scoring.js. A favourite outfit is
// never penalised for being swiped past (matchRejectionService.js) and
// counts as protected from the app's automatic rematching
// (matchProtection.js).

const {
  FAVOURITE_OUTFIT_SCORE,
  UNFAVOURITED_OUTFIT_SCORE,
} = require("../constants/scoring.js");

// After the match's `favourite` changed (already set on it).
const applyFavouriteScore = (match) => {
  match.score = match.favourite ? FAVOURITE_OUTFIT_SCORE : UNFAVOURITED_OUTFIT_SCORE;
};

module.exports = { applyFavouriteScore };
