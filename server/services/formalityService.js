// server/services/formalityService.js
//
// How formal an item is: a 0-100% score and the 1-10 level it falls in,
// from fields the item already has - see constants/formality.js for the
// scale and the tables. Pure, and worked out when needed rather than
// stored, so changing a table never needs a database script.

const {
  MIN_SCORE,
  MAX_SCORE,
  LEVEL_SIZE,
  SUBTYPE_FORMALITY,
  FABRIC_FORMALITY,
  FABRIC_PULL,
  MAX_FABRIC_CHANGE,
  PATTERN_FORMALITY,
  DARK_NEUTRALS,
  DARK_NEUTRAL_CHANGE,
  MANY_COLOURS,
  MANY_COLOURS_CHANGE,
  MAX_SURFACE_CHANGE,
  EVENING_SCORE,
  JEANS,
  JEANS_WASH,
  OCCASION_FORMALITY,
  OCCASION_UP_GAP,
  OCCASION_DOWN_GAP,
  OCCASION_CHANGE,
} = require("../constants/formality.js");
const { LEGACY_PATTERNS } = require("../constants/patternRules.js");

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const round1 = (value) => Math.round(value * 10) / 10;

function levelFor(score) {
  return clamp(Math.floor(score / LEVEL_SIZE) + 1, 1, MAX_SCORE / LEVEL_SIZE);
}

function fabricChange(start, fabric) {
  const score = FABRIC_FORMALITY[fabric];

  if (typeof score !== "number") {
    return 0;
  }

  return clamp((score - start) * FABRIC_PULL, -MAX_FABRIC_CHANGE, MAX_FABRIC_CHANGE);
}

function patternChange(pattern) {
  return PATTERN_FORMALITY[LEGACY_PATTERNS[pattern] || pattern] || 0;
}

function colourChange(colors, patternCounted) {
  if (colors.length && colors.every((colour) => DARK_NEUTRALS.includes(colour))) {
    return DARK_NEUTRAL_CHANGE;
  }

  if (!patternCounted && colors.length >= MANY_COLOURS) {
    return MANY_COLOURS_CHANGE;
  }

  return 0;
}

function washChange(colors) {
  return JEANS_WASH[colors[0]] || 0;
}

function occasionChange(start, tags = []) {
  const scores = tags.map((tag) => OCCASION_FORMALITY[tag]).filter((score) => typeof score === "number");

  if (!scores.length) {
    return 0;
  }

  const dressiest = Math.max(...scores);

  if (dressiest - start >= OCCASION_UP_GAP) {
    return OCCASION_CHANGE;
  }

  if (start - dressiest >= OCCASION_DOWN_GAP) {
    return -OCCASION_CHANGE;
  }

  return 0;
}

// { score, level, start, parts } - parts say what moved it, in points.
// Undefined for a subtype with no starting score.
function itemFormality(item) {
  const start = SUBTYPE_FORMALITY[item?.subtype];

  if (typeof start !== "number") {
    return undefined;
  }

  const colors = item.colors || [];
  const isJeans = JEANS.includes(item.subtype);
  const pattern = patternChange(item.pattern);
  // Jeans' colour is their wash, counted on its own.
  const colour = isJeans ? 0 : colourChange(colors, pattern !== 0);

  const parts = {
    fabric: round1(fabricChange(start, item.fabric)),
    // Pattern and colour together, capped.
    surface: clamp(pattern + colour, -MAX_SURFACE_CHANGE, MAX_SURFACE_CHANGE),
    pattern,
    colour,
    wash: isJeans ? washChange(colors) : 0,
    occasions: occasionChange(start, item.tags),
  };

  const core = start + parts.fabric + parts.occasions;
  const ceiling = core >= EVENING_SCORE ? MAX_SCORE : EVENING_SCORE - 1;
  const score = round1(clamp(core + parts.surface + parts.wash, MIN_SCORE, ceiling));

  return { score, level: levelFor(score), start, parts };
}

module.exports = { itemFormality, levelFor };
