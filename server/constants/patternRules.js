// server/constants/patternRules.js
//
// The pattern rules for automatic outfits, per pattern level
// (Preferences.pattern, 1-5). They only approve or reject an outfit; the
// pattern echo points are in constants/scoring.js. The patterns themselves
// (one per clothing item) are listed in shared/patterns.json. Checked in
// services/patternLevelService.js.

const PATTERNS = require("../../shared/patterns.json");

const PLAIN = "Plain";

const PATTERN_LEVELS = [1, 2, 3, 4, 5];
const DEFAULT_PATTERN_LEVEL = 3;

// Pattern levels saved before 1-5 (Preferences.pattern was min / mid / max).
const LEGACY_PATTERN_LEVELS = { min: 1, mid: 3, max: 5 };

// Every pattern's group, family and size.
//  - kind: "texture" (lace, embroidery, slogans - not really patterns),
//    "classic" or "bold".
//  - family: patterns of one family (stripes, dots...) only go together
//    from level 4.
//  - size: "small" or "large" - a small and a large pattern mix more easily.
const PATTERN_META = {
  "Lace/broderie": { kind: "texture", family: "lace" },
  "Embroidered": { kind: "texture", family: "embroidered" },
  "Graphic/slogan": { kind: "texture", family: "graphic" },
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

// How many patterned pieces an outfit may have, per level: real patterns
// (MAX_PATTERNS) and all patterned pieces, lace, embroidery and slogans
// included (MAX_PATTERNED_PIECES). At level 1 lace and the rest count like
// any pattern; two patterns plus one of them only at level 5.
const MAX_PATTERNS = { 1: 1, 2: 1, 3: 2, 4: 2, 5: 2 };
const MAX_PATTERNED_PIECES = { 1: 1, 2: 2, 3: 2, 4: 2, 5: 3 };

// The colour rules (services/patternLevelService.js):
//  - PATTERN_COLOURS_LEVELS: every other piece, patterned ones too, may only
//    use colours from each pattern's colour families.
//  - MAIN_COLOUR_LEVELS: two patterns pass if either one's main colour
//    (listed first) is in the other, counting families.
//  - SHARED_FAMILY_LEVELS: two patterns must share a colour family.
//  - BUSY_PATTERNS_FROM: from this level, two patterns that both have
//    BUSY_COLOURS or more colours never go together (lace, embroidery and
//    slogans aside).
const PATTERN_COLOURS_LEVELS = [1, 2, 3];
const MAIN_COLOUR_LEVELS = [4];
const SHARED_FAMILY_LEVELS = [5];
const BUSY_PATTERNS_FROM = 3;
const BUSY_COLOURS = 3;

// Always allowed next to a pattern on a denim piece.
const DENIM_FABRIC = "Denim";
const DENIM_BLUES = ["Light Blue", "Dark Blue"];

module.exports = {
  PATTERNS,
  PLAIN,
  PATTERN_LEVELS,
  DEFAULT_PATTERN_LEVEL,
  LEGACY_PATTERN_LEVELS,
  PATTERN_META,
  LEGACY_PATTERNS,
  MAX_PATTERNS,
  MAX_PATTERNED_PIECES,
  PATTERN_COLOURS_LEVELS,
  MAIN_COLOUR_LEVELS,
  SHARED_FAMILY_LEVELS,
  BUSY_PATTERNS_FROM,
  BUSY_COLOURS,
  DENIM_FABRIC,
  DENIM_BLUES,
};
