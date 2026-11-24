/* --------------------------------------------------------------------
   GENDER QUESTION

   "How do you prefer to dress?" — single-select. `value` is written
   straight to preferences.gender.
-------------------------------------------------------------------- */

export const genderQuestionOptions = [
  { label: "More feminine", value: "woman" },
  { label: "More unisex", value: "unisex" },
  { label: "More masculine", value: "man" },
];

/* --------------------------------------------------------------------
   SEASONALITY QUESTION

   A 5-point scale, 1 (not at all) to 5 (very much), written straight to
   preferences.seasonality. On Today, outfits in the season's fabrics and
   colours rank higher the more the season matters
   (server/constants/seasonality.js).
-------------------------------------------------------------------- */

export const seasonalityQuestion = {
  title: "How much does the season affect what you wear?",
  hint: "For example linen and bright colours in summer, velvet and deep reds in winter.",
  lowLabel: "Not at all",
  highLabel: "Very much",
};

// The points of every 1-5 scale question (seasonality, temperature).
export const fivePointScale = [1, 2, 3, 4, 5];

// Where the scale starts before it's answered.
export const DEFAULT_SEASONALITY_ANSWER = 3;

/* --------------------------------------------------------------------
   TEMPERATURE QUESTION

   A 5-point scale, 1 (always too cold) to 5 (always too hot), written
   straight to preferences.temperature. It shifts every outfit's saved
   temperature range: +1, +0.5, 0, -0.5, -1 degrees
   (TEMPERATURE_PREFERENCE_SHIFT in server/constants/temperatureGroups.js).
-------------------------------------------------------------------- */

export const temperatureQuestion = {
  title: "Do you generally feel too cold or too hot?",
  lowLabel: "I'm always too cold",
  midLabel: "Neither",
  highLabel: "I'm always too hot",
};

export const DEFAULT_TEMPERATURE_ANSWER = 3;

/* --------------------------------------------------------------------
   TRENDS QUESTION

   A 5-point scale, 1 (not at all) to 5 (absolutely), written straight to
   preferences.trends. The quiz's last step, and optional: skipped or
   unanswered has no effect. On Today, outfits on a current trend (the web
   /trends page) gain points, and at 4-5 say so
   (server/constants/trends.js).
-------------------------------------------------------------------- */

export const trendsQuestion = {
  title: "How much do current trends impact the way you dress?",
  lowLabel: "Not at all",
  highLabel: "Absolutely",
};

// Where the quiz's slider starts.
export const DEFAULT_TRENDS_ANSWER = 3;

// What Style Preferences shows when it was never answered (no effect).
export const UNANSWERED_TRENDS = 1;

// The weekly tags step - also the Weekly Preferences screen's heading.
export const weeklyQuestion = {
  title: "Do you have a regular schedule to dress for?",
  subtitle: "If so, you can set it here.",
};

// Favourite colour families (core/utils/colourPalettes.js). Optional.
export const coloursQuestion = {
  title: "Which colours do you love?",
};

/* --------------------------------------------------------------------
   COLOUR QUESTION

   A 5-point scale, 1 (mostly neutrals) to 5 (lots of bold colour),
   written straight to preferences.colour. It picks the colour palettes
   and colour scores outfits are matched with (shared/colorPalettes.json,
   server/constants/scoring.js).
-------------------------------------------------------------------- */

export const colourLevelQuestion = {
  title: "How much colour do you like to wear?",
  lowLabel: "Mostly neutrals",
  highLabel: "Lots of bold colour",
};

export const DEFAULT_COLOUR_ANSWER = 3;

/* --------------------------------------------------------------------
   PATTERN QUESTION

   A 3-point scale - min, mid or max - written to preferences.pattern. It
   sets how many patterned pieces an outfit can have and how strongly
   plain pieces should echo a pattern's colours
   (server/constants/patternRules.js, PATTERN_ECHO_ADJUSTMENTS).
-------------------------------------------------------------------- */

export const patternQuestion = {
  title: "How much pattern do you like to wear?",
  lowLabel: "Mostly plain",
  midLabel: "Some",
  highLabel: "Lots of pattern",
};

// The saved values, in slider order (the slider's points are 1, 2, 3).
export const patternLevels = ["min", "mid", "max"];

export const DEFAULT_PATTERN_ANSWER = "mid";

/* --------------------------------------------------------------------
   SMART AND CASUAL QUESTION

   Yes / No, only for the genders asked the pairing questions. Sent as the
   smartAndCasual pairing answer (core/constants/pairingQuestions.js).
-------------------------------------------------------------------- */

export const smartCasualQuestion = {
  title: "Do you like mixing smart and casual?",
};

export const smartCasualAnswers = [
  { label: "Yes", value: "yes" },
  { label: "No", value: "no" },
];
