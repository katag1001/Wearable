// server/constants/scoring.js
//
// Every number that decides a score, in one place.
//
// Pair scores (0-100) come from the matrix files plus the user's personal
// adjustment for that pair. A match's `score` is set once, when the match
// is created (see services/outfitScoreService.js). After that it only
// changes when the user claims an automatic match by building the same
// outfit themselves, or rates or favourites the outfit itself
// (services/matchRatingService.js). Favourite items and palettes only add
// points on Today (constants/todayOutfits.js).

const MIN_SCORE = 0;
const MAX_SCORE = 100;

// Matrix baseline scores stop below MAX_SCORE so the user's own behaviour
// (LEARNING_DELTAS) always has room to push a pair above its baseline.
const MAX_BASELINE_SCORE = 90;

// Automatic outfits: 70% of the average pair score + 30% of the lowest,
// so one clashing pair pulls the whole outfit down.
const AVERAGE_PAIR_WEIGHT = 0.7;
const LOWEST_PAIR_WEIGHT = 0.3;

// If any pair in an outfit scores below this, the outfit's pair blend is
// that pair's score instead - so it always fails MIN_TYPE_SCORE. The search
// drops an outfit the moment such a pair appears (matchService.js).
const MIN_PAIR_SCORE = 50;

// Automatic outfits with 2+ items: the pair blend above counts for 45% of the
// final score, the colour score (computeColourScore) for 45% and the texture
// score (services/textureScoreService.js) for 10%.
const PAIR_SCORE_WEIGHT = 0.45;
const COLOUR_SCORE_WEIGHT = 0.45;
const TEXTURE_SCORE_WEIGHT = 0.1;

// The colour score is the average of the colour-count score and the palette
// tier score, plus the bright-colour adjustment and the pattern echo
// adjustment, kept between 0 and 100 (services/colourLevelService.js).
// (Favourite palettes and items only add points on Today -
// FAVOURITE_*_BONUS in constants/todayOutfits.js.)

// Score for the number of distinct colours in an outfit, per palette mark
// (the calmest palette the outfit fits - shared/colorPalettes.json) and
// colour level (Preferences.colour, 1-5). Entry 0 is 1 colour, entry 1 is 2
// colours, and so on; the last entry is used for anything more. The caps
// are in shared/colorPalettes.json (maxColors), so a list only runs to its
// cap.
const COLOUR_COUNT_SCORES = {
  neutral: {
    1: [70, 75, 75, 70],
    2: [65, 72, 75, 72, 65],
    3: [60, 68, 72, 72, 68, 62],
    4: [45, 58, 65, 68, 68, 66, 64],
    5: [20, 35, 50, 62, 66, 66, 66],
  },
  colour: {
    1: [70, 70, 65],
    2: [65, 70, 70, 65],
    3: [65, 65, 70, 70, 60],
    4: [45, 60, 70, 70, 65, 60],
    5: [20, 40, 65, 70, 70, 60, 60],
  },
  bright: {
    1: [60, 68, 65],
    2: [60, 70, 68],
    3: [60, 70, 72, 65],
    4: [55, 72, 75, 72, 68, 62],
    5: [50, 75, 78, 75, 72, 68, 65],
  },
};

// Score for each palette tier (shared/colorPalettes.json), per colour level:
// 1 favours classic combinations, 5 bold ones. Among the palettes of the
// outfit's mark that it fits, the best tier counts.
const PALETTE_TIER_SCORES = {
  1: { classic: 95, common: 70, bold: 25 },
  2: { classic: 90, common: 75, bold: 45 },
  3: { classic: 80, common: 85, bold: 65 },
  4: { classic: 70, common: 85, bold: 80 },
  5: { classic: 65, common: 75, bold: 90 },
};

// Change for the number of bright pieces in an outfit, per colour level:
// every brightColours colour (shared/colorPalettes.json, Bright Red
// included) on every piece counts, so a turquoise top with turquoise
// trousers is 2, and so is one piece printed in two brights. Entry 0 is no
// bright colours, entry 1 is one; the last entry is used for anything more.
// null = the outfit is rejected (levels 1-2: at most one bright piece, and
// never a bright colour on its own).
const BRIGHT_COLOUR_ADJUSTMENTS = {
  1: [0, 0, null],
  2: [0, 0, null],
  3: [0, 3, -15],
  4: [0, 3, 0, -10],
  5: [0, 0, 0],
};

// Black and White on their own always look good: this colour score (plus
// the pattern echo) at every level, skipping the palettes, caps and the
// scores above.
const BLACK_WHITE_SCORE = 85;

// Pattern echo (services/patternLevelService.js): in an outfit with a
// patterned piece, the change for the number of distinct colours the plain
// pieces add that aren't in any patterned piece, per pattern level
// (Preferences.pattern, 1-5). Entry 0 is no new colours (the plain pieces
// only echo the pattern), entry 1 is one; the last entry is used for
// anything more. At ECHO_BONUS_ONLY_LEVELS the plain pieces already have to
// keep to the patterns' colour families (constants/patternRules.js), so
// only the bonus is given - when every added colour is in those families.
const PATTERN_ECHO_ADJUSTMENTS = {
  1: [6],
  2: [5],
  3: [4],
  4: [3, -1, -4],
  5: [2, -1, -3],
};
const ECHO_BONUS_ONLY_LEVELS = [1, 2, 3];
const { DEFAULT_PATTERN_LEVEL } = require("./patternRules.js");

// Outfits with no pairs to score (a onepiece on its own). Not affected by
// the colour score, and never dropped by MIN_AUTO_SCORE.
const SINGLE_ITEM_SCORE = 85;

// Automatic outfits whose colour score or final score is below this are
// dropped as soon as they're scored, and never saved - complete matching on
// a large wardrobe finds tens of thousands of outfits per item, most of them
// poor. Every saved outfit scores at least this. Doesn't apply to outfits
// the user builds.
const MIN_AUTO_SCORE = 65;

// The clothing-type score (pair blend) an automatic outfit needs on its own
// - a little below MIN_AUTO_SCORE, so good colours and texture can carry
// pieces that go together "fine but not great". The final score must still
// reach MIN_AUTO_SCORE.
const MIN_TYPE_SCORE = 60;

// Automatic outfits never score above this, so they always rank below
// USER_MADE_SCORE.
const MAX_AUTO_SCORE = 90;

// Every outfit the user builds (or claims) gets this flat score.
const USER_MADE_SCORE = 95;

// Change to every compatible pair in an outfit when the user acts on it.
// Unfavouriting and deleting outfits change nothing. `mismatched` is the
// exception: it only changes the one subtype pair the user marked as a
// mismatch on the Today page (services/mismatchService.js).
const LEARNING_DELTAS = {
  created: 3,
  claimed: 1,
  favourited: 3,
  mismatched: -5,
};

// Ticking "Always mismatch [these] with [those]" when marking a mismatch
// drops that subtype pair's score to at most this - just under
// MIN_PAIR_SCORE, so automatic matching stops pairing them, while a
// user-built outfit with them (LEARNING_DELTAS.created) lifts it back over
// the line (services/mismatchService.js).
const MISMATCHED_SUBTYPE_PAIR_SCORE = 49;

// Rejecting an outfit on the Today page (at most once per outfit per day)
// keeps it out of the top REJECTED_OUTFIT_TOP_GAP places of the Today list
// for this many days. It never changes a score
// (services/matchRejectionService.js).
const REJECTION_COOLDOWN_DAYS = 3;
const REJECTED_OUTFIT_TOP_GAP = 10;

// Rating an outfit (1-5 stars, services/matchRatingService.js) sets its
// score outright: 3-5 stars to these scores.
const RATING_SCORES = { 3: 70, 4: 85, 5: 100 };

// This many stars or fewer deletes the outfit - unless it's a favourite
// (kept at LOW_RATED_FAVOURITE_SCORE), user-made, or being worn on the
// Today page (both kept at LOW_RATED_KEPT_SCORE).
const LOW_RATING_MAX = 2;
const LOW_RATED_FAVOURITE_SCORE = 70;
const LOW_RATED_KEPT_SCORE = 60;

// Favouriting an outfit sets its score to FAVOURITE_OUTFIT_SCORE;
// unfavouriting it, to UNFAVOURITED_OUTFIT_SCORE. Whichever of rating and
// favouriting the user did last decides the score.
const FAVOURITE_OUTFIT_SCORE = 100;
const UNFAVOURITED_OUTFIT_SCORE = 85;

// "Too hot" / "too cold" on the Today page moves the outfit's min_temp and
// max_temp this many degrees (services/temperatureFeedbackService.js).
const TEMPERATURE_FEEDBACK_SHIFT = 1;

module.exports = {
  MIN_SCORE,
  MAX_SCORE,
  MAX_BASELINE_SCORE,
  AVERAGE_PAIR_WEIGHT,
  LOWEST_PAIR_WEIGHT,
  PAIR_SCORE_WEIGHT,
  COLOUR_SCORE_WEIGHT,
  TEXTURE_SCORE_WEIGHT,
  MIN_PAIR_SCORE,
  COLOUR_COUNT_SCORES,
  PALETTE_TIER_SCORES,
  BRIGHT_COLOUR_ADJUSTMENTS,
  BLACK_WHITE_SCORE,
  PATTERN_ECHO_ADJUSTMENTS,
  ECHO_BONUS_ONLY_LEVELS,
  DEFAULT_PATTERN_LEVEL,
  SINGLE_ITEM_SCORE,
  MIN_AUTO_SCORE,
  MIN_TYPE_SCORE,
  MAX_AUTO_SCORE,
  USER_MADE_SCORE,
  LEARNING_DELTAS,
  MISMATCHED_SUBTYPE_PAIR_SCORE,
  REJECTION_COOLDOWN_DAYS,
  REJECTED_OUTFIT_TOP_GAP,
  TEMPERATURE_FEEDBACK_SHIFT,
  RATING_SCORES,
  LOW_RATING_MAX,
  LOW_RATED_FAVOURITE_SCORE,
  LOW_RATED_KEPT_SCORE,
  FAVOURITE_OUTFIT_SCORE,
  UNFAVOURITED_OUTFIT_SCORE,
};
