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
   STYLE GRID (colour and pattern)

   One 5 x 5 grid: pattern across (1 plain ... 5 lots), colour down
   (1 neutrals ... 5 bold). One tap writes both preferences.colour and
   preferences.pattern (1-5). They pick the colour palettes and scores
   (shared/colorPalettes.json) and the pattern rules
   (server/constants/patternRules.js). A message above the grid says what
   the picked square means.
-------------------------------------------------------------------- */

export const styleGridQuestion = {
  title: "How do you like to dress?",
  prompt: "Tap the square that feels most like you.",
  pattern: { label: "Pattern", low: "Plain", high: "Lots" },
  colour: { label: "Colour", low: "Neutrals", high: "Bold" },
};

// The grid's levels, in order.
export const styleGridLevels = [1, 2, 3, 4, 5];

// STYLE_GRID_MESSAGES[colour - 1][pattern - 1].
export const STYLE_GRID_MESSAGES = [
  [
    "Clean, calm and timeless. Neutrals and simple pieces are your thing.",
    "Quiet neutrals with the odd subtle pattern. Understated and polished.",
    "Neutral colours, but you're happy to play with pattern.",
    "Simple colours, plenty of pattern. Monochrome with a twist.",
    "You love a fun style with simple colours but lots of pattern.",
  ],
  [
    "Soft, muted colours and clean lines. Effortlessly put together.",
    "Muted colours and a touch of pattern. Relaxed and refined.",
    "Gentle colours with a good mix of pattern. Classic with character.",
    "Soft colours, bold patterns. You let the prints do the talking.",
    "A muted palette with all the pattern. Prints are your signature.",
  ],
  [
    "A bit of colour, no fuss. Simple pieces in colours you love.",
    "Balanced and easy: some colour, the occasional pattern.",
    "Right in the middle: colour and pattern in good measure.",
    "Pattern-led with a balanced palette. You like to mix it up.",
    "Balanced colours, all the pattern. Print mixing is your playground.",
  ],
  [
    "Colour is your thing, kept clean and simple.",
    "Colourful outfits with just a hint of pattern.",
    "Bright and playful, with a fair share of pattern.",
    "Colourful and pattern-happy. You dress to be noticed.",
    "Lots of colour and lots of pattern. Bold and fearless.",
  ],
  [
    "Bold colour, no pattern needed. Colour-blocking is your thing.",
    "Big, bright colours with the odd pattern. Colour comes first.",
    "Bold colour with a confident mix of pattern.",
    "Vivid colours and bold prints. You love making a statement.",
    "You absolutely love colour and pattern matching. Maximalist to the extreme.",
  ],
];

// The message for a picked square, or the prompt before one is picked.
export const styleGridMessage = (colour, pattern) =>
  colour && pattern ? STYLE_GRID_MESSAGES[colour - 1][pattern - 1] : styleGridQuestion.prompt;

/* --------------------------------------------------------------------
   MIXING SMART AND CASUAL

   1 (always matched) to 5 (love high-low), asked of everyone. Saved as
   Preferences.formalityMixing - which high-low mixes the automatic outfits
   may use, and which occasions count (server/constants/highLow.js).
-------------------------------------------------------------------- */

export const formalityMixingQuestion = {
  title: "How much do you like mixing smart and casual?",
  hint: "For example a t-shirt under a blazer, a hoodie with tailored trousers or a satin skirt with a jumper.",
  lowLabel: "Keep it matched",
  highLabel: "Love high-low",
};

// Where the scale starts before it's answered (the server's
// DEFAULT_FORMALITY_MIXING).
export const DEFAULT_FORMALITY_MIXING_ANSWER = 3;
