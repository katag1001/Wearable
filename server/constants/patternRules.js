// server/constants/patternRules.js
//
// The pattern rules for automatic outfits, per pattern level
// (Preferences.pattern, 1-5). They only approve or reject an outfit; the
// pattern echo points are in constants/scoring.js. The patterns themselves
// (one per clothing item) are listed in shared/patterns.json. Checked in
// services/patternLevelService.js.

const PATTERNS = require("../../shared/patterns.json");

const PLAIN = "Plain";

// A piece with 2+ colours that the photo analysis (or the person) called
// Plain - a contrast trim, collar or panel. Set by the server when an item
// is saved (services/patternLevelService.js savedPattern), never offered
// to Gemini (it isn't in shared/patterns.json), so it isn't in PATTERNS.
const SIMPLE = "Simple";

// Every pattern an item can be saved with.
const STORED_PATTERNS = [...PATTERNS, SIMPLE];

const PATTERN_LEVELS = [1, 2, 3, 4, 5];
const DEFAULT_PATTERN_LEVEL = 3;

// Pattern levels saved before 1-5 (Preferences.pattern was min / mid / max).
const LEGACY_PATTERN_LEVELS = { min: 1, mid: 3, max: 5 };

// Every pattern's group, family and size.
//  - kind: "texture" (lace, embroidery, slogans - not really patterns; they
//    never limit the other pieces' colours), "simple" (Simple - counts as a
//    pattern, but its trim never limits the other pieces' colours either),
//    "classic" or "bold".
//  - family: two patterns of one family (stripes, dots...) only go together
//    from level 4.
//  - size: "small" or "large" - a small and a large pattern mix more easily.
const PATTERN_META = {
  "Lace/broderie": { kind: "texture", family: "lace" },
  "Embroidered": { kind: "texture", family: "embroidered" },
  "Graphic/slogan": { kind: "texture", family: "graphic" },
  "Simple": { kind: "simple", family: "simple" },
  "Pin stripe": { kind: "classic", family: "stripe", size: "small" },
  "Bold stripe": { kind: "classic", family: "stripe", size: "large" },
  "Small dot": { kind: "classic", family: "dot", size: "small" },
  "Bold dot": { kind: "classic", family: "dot", size: "large" },
  "Check": { kind: "classic", family: "check", size: "small" },
  "Houndstooth": { kind: "classic", family: "check", size: "small" },
  "Plaid": { kind: "classic", family: "check", size: "large" },
  "Argyle": { kind: "classic", family: "argyle", size: "large" },
  "Small floral": { kind: "bold", family: "floral", size: "small" },
  "Bold floral": { kind: "bold", family: "floral", size: "large" },
  "Leopard": { kind: "bold", family: "animal", size: "large" },
  "Tiger": { kind: "bold", family: "animal", size: "large" },
  "Zebra": { kind: "bold", family: "animal", size: "large" },
  "Cow": { kind: "bold", family: "animal", size: "large" },
  "Giraffe": { kind: "bold", family: "animal", size: "large" },
  "Fawn": { kind: "bold", family: "animal", size: "large" },
  "Snake": { kind: "bold", family: "animal", size: "large" },
  "Folk print": { kind: "bold", family: "folk", size: "large" },
  "Geometric": { kind: "bold", family: "geometric", size: "large" },
  "Camo": { kind: "bold", family: "camo", size: "large" },
  "Tie dye": { kind: "bold", family: "tie-dye", size: "large" },
};

// Patterns saved before the November 2026 list, read as the closest new one.
const LEGACY_PATTERNS = {
  "Stripe": "Bold stripe",
  "Spots/dots": "Small dot",
  "Check/plaid": "Check",
  "Floral": "Bold floral",
  "Animal print": "Leopard",
  "Paisley": "Folk print",
};

// How many patterned pieces an outfit may have, per level (Simple counts as
// a pattern; lace, embroidery and slogans only in MAX_PATTERNED_PIECES):
//  1  one patterned piece of any kind
//  2  one pattern (or Simple) + one lace / embroidery / slogan piece
//  3  as 2 - or two Simple pieces (SIMPLE_PAIR_LEVEL)
//  4  two patterns
//  5  two patterns + one lace / embroidery / slogan piece
const MAX_PATTERNS = { 1: 1, 2: 1, 3: 1, 4: 2, 5: 2 };
const MAX_PATTERNED_PIECES = { 1: 1, 2: 2, 3: 2, 4: 2, 5: 3 };

// The lowest level a Simple piece can share an outfit with another Simple
// piece, and with a real pattern. (Lace, embroidery and slogans go with
// anything from level 2; real pattern pairs: pairMinLevel.)
const SIMPLE_PAIR_LEVEL = 3;
const SIMPLE_WITH_PATTERN_LEVEL = 4;

// The other pieces' colours, set by each real pattern with 2+ colours
// (services/patternLevelService.js allowedColours):
//  - COLOURWAY_LEVELS: the pattern's colourway - its own colours, their
//    CLOSE_SHADES and any colour (not neutral) family holding all of them.
//    A 3+ colour pattern allows only its own colours at level 1.
//  - FAMILY_LEVELS: every colour in its colours' families.
//  - from level 4: no limit.
// Quiet patterns (QUIET_PATTERNS with QUIET_MAX_COLOURS at most) are one
// step looser: colourway with shades at 1, families at 2, no limit from 3.
const COLOURWAY_LEVELS = [1, 2];
const FAMILY_LEVELS = [3];
const QUIET_PATTERNS = ["Pin stripe", "Small dot"];
const QUIET_MAX_COLOURS = 2;

// Colours that read as the same colourway at levels 1-2. One way only (a
// cream pattern lets in white; Black and White have none), except in the
// shared-colour check, which looks both ways round.
const CLOSE_SHADES = {
  "Brown": ["Camel", "Tan"],
  "Camel": ["Brown", "Tan"],
  "Tan": ["Brown", "Camel", "Cream"],
  "Cream": ["Tan", "White"],
  "Copper": ["Orange", "Brown"],
  "Navy": ["Dark Blue"],
  "Dark Blue": ["Navy"],
  "Teal": ["Turquoise"],
  "Olive Green": ["Forest Green"],
  "Forest Green": ["Olive Green", "Green"],
  "Green": ["Forest Green"],
  "Dark Red": ["Burgundy"],
  "Burgundy": ["Dark Red"],
  "Bright Pink": ["Fuchsia"],
  "Fuchsia": ["Bright Pink", "Purple"],
  "Purple": ["Fuchsia", "Lilac"],
  "Lilac": ["Purple"],
  "Butter Yellow": ["Bright Yellow"],
  "Grey": ["Silver"],
};

// Levels 1-2: a pattern in only these colours (2+ of them, any mix) keeps
// the whole outfit to them - quiet patterns, lace, embroidery and slogans
// aside. A Simple piece in only these, with both black and white, never
// counts as plain next to a pattern (see SIMPLE_AS_PLAIN_LEVELS).
const MONOCHROME = ["Black", "White", "Grey"];

// At these levels a Simple piece whose main colour fits every real pattern
// in the outfit (its colourway / families) counts as plain - its trim is
// background, and only its main colour is checked.
const SIMPLE_AS_PLAIN_LEVELS = [2, 3];

// Between two patterns (Simple included): at SHARED_COLOUR_LEVELS they must
// share a colour (one exact colour or close shade in both) - and so must
// two Simple pieces from SIMPLE_PAIR_LEVEL. From BUSY_PATTERNS_FROM two
// real patterns with BUSY_COLOURS or more colours each never go together.
// Level 5 has no colour check between patterns.
const SHARED_COLOUR_LEVELS = [4];
const BUSY_PATTERNS_FROM = 4;
const BUSY_COLOURS = 3;

// Always allowed next to a pattern on a denim piece.
const DENIM_FABRIC = "Denim";
const DENIM_BLUES = ["Light Blue", "Dark Blue"];

module.exports = {
  PATTERNS,
  PLAIN,
  SIMPLE,
  STORED_PATTERNS,
  PATTERN_LEVELS,
  DEFAULT_PATTERN_LEVEL,
  LEGACY_PATTERN_LEVELS,
  PATTERN_META,
  LEGACY_PATTERNS,
  MAX_PATTERNS,
  MAX_PATTERNED_PIECES,
  SIMPLE_PAIR_LEVEL,
  SIMPLE_WITH_PATTERN_LEVEL,
  COLOURWAY_LEVELS,
  FAMILY_LEVELS,
  QUIET_PATTERNS,
  QUIET_MAX_COLOURS,
  CLOSE_SHADES,
  MONOCHROME,
  SIMPLE_AS_PLAIN_LEVELS,
  SHARED_COLOUR_LEVELS,
  BUSY_PATTERNS_FROM,
  BUSY_COLOURS,
  DENIM_FABRIC,
  DENIM_BLUES,
};
