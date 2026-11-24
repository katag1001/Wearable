// server/services/patternLevelService.js
//
// The pattern rules for an automatic outfit at the user's pattern level
// (Preferences.pattern, 1-5), and the pattern echo. Pure: no DB access.
// Numbers and lists: constants/patternRules.js, PATTERN_ECHO_ADJUSTMENTS in
// constants/scoring.js, the colour families in shared/colorPalettes.json
// (patternColourFamilies).
//
// A patterned outfit fails if:
//  1. it has too many patterned pieces (MAX_PATTERNS, MAX_PATTERNED_PIECES);
//  2. two of its patterns only go together from a higher level
//     (pairMinLevel - never for the same pattern twice);
//  3. levels 1-3: a piece uses a colour outside another patterned piece's
//     colour families (blues on denim and untagged outers like coats
//     aside; a one-colour pattern sets no limit);
//  4. level 4: neither of two patterns' main colours is in the other;
//  5. level 5: two patterns share no colour family;
//  6. levels 3-5: both of two patterns are busy (3+ colours).
// Every rule only gets stricter as pieces are added, so a failing partial
// outfit can be dropped straight away (matchService.isStillViable).

const colorPalettes = require("../../shared/colorPalettes.json");
const {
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
} = require("../constants/patternRules.js");
const { PATTERN_ECHO_ADJUSTMENTS, ECHO_BONUS_ONLY_LEVELS } = require("../constants/scoring.js");
const { UNTAGGED_OUTERS } = require("../constants/outerTags.js");

const PATTERN_COLOUR_FAMILIES = colorPalettes.patternColourFamilies.map((family) => family.colours);

// A saved Preferences.pattern as a level 1-5: a number (or numeric string),
// an old min / mid / max, or the default for anything else.
function resolvePatternLevel(level) {
  const value = LEGACY_PATTERN_LEVELS[level] ?? Number(level);

  return PATTERN_LEVELS.includes(value) ? value : DEFAULT_PATTERN_LEVEL;
}

// Whether an item has a pattern - anything but Plain. An item saved before
// pattern was a field has none, and counts as plain.
function isPatterned(item) {
  return Boolean(item.pattern) && item.pattern !== PLAIN;
}

// { name, kind, family, size } for a pattern name; old names read as the
// closest new one, and an unknown one as a large bold print.
function patternMeta(name) {
  const current = LEGACY_PATTERNS[name] || name;

  return { name: current, ...(PATTERN_META[current] || { kind: "bold", family: current, size: "large" }) };
}

// A colour and every colour in its colour families.
function familyOf(colour) {
  return new Set([colour, ...PATTERN_COLOUR_FAMILIES.filter((family) => family.includes(colour)).flat()]);
}

// Whether `colour` (or a colour in its families) is on `item`.
function inFamilies(colour, item) {
  const family = familyOf(colour);

  return (item.colors || []).some((c) => family.has(c));
}

// The lowest level (2-5) two patterns can share an outfit at, or null for
// never. `a` and `b` are patternMeta results.
function pairMinLevel(a, b) {
  if (a.name === b.name && a.kind !== "texture") return null;
  if (a.kind === "texture" || b.kind === "texture") return 2;

  if (a.kind === "classic" && b.kind === "classic") {
    if (a.family === b.family) return 4;

    const families = [a.family, b.family];

    if (families.includes("dot") && families.includes("check")) {
      return a.size !== b.size ? 4 : 5;
    }

    return a.size !== b.size ? 3 : 4;
  }

  if (a.kind === "classic" || b.kind === "classic") {
    const classic = a.kind === "classic" ? a : b;

    return classic.size === "small" ? 4 : 5;
  }

  return 5;
}

const isUntaggedOuter = (item) => item.type === "outer" && UNTAGGED_OUTERS.includes(item.subtype);

const isBusy = (item) => patternMeta(item.pattern).kind !== "texture" && (item.colors || []).length >= BUSY_COLOURS;

// Why these items break the pattern rules at `level` (resolved 1-5), or
// null if they pass.
function patternFailure(items, level = DEFAULT_PATTERN_LEVEL) {
  const patterned = items.filter(isPatterned);

  if (!patterned.length) return null;

  const realPatterns = patterned.filter((item) => patternMeta(item.pattern).kind !== "texture");

  if (level === 1 ? patterned.length > 1 : realPatterns.length > MAX_PATTERNS[level]) {
    return "too many patterns";
  }

  if (patterned.length > MAX_PATTERNED_PIECES[level]) {
    return "two patterns plus lace, embroidery or a slogan";
  }

  for (let i = 0; i < patterned.length; i += 1) {
    for (let j = i + 1; j < patterned.length; j += 1) {
      const a = patterned[i];
      const b = patterned[j];
      const minLevel = pairMinLevel(patternMeta(a.pattern), patternMeta(b.pattern));

      if (minLevel === null || minLevel > level) {
        return `${a.pattern} with ${b.pattern}`;
      }

      if (level >= BUSY_PATTERNS_FROM && isBusy(a) && isBusy(b)) {
        return `two busy patterns (${a.pattern}, ${b.pattern})`;
      }

      const multiColour = (a.colors || []).length > 1 && (b.colors || []).length > 1;

      if (MAIN_COLOUR_LEVELS.includes(level) && multiColour && !inFamilies(a.colors[0], b) && !inFamilies(b.colors[0], a)) {
        return `${a.pattern} and ${b.pattern} have no main colour in common`;
      }

      if (SHARED_FAMILY_LEVELS.includes(level) && !(a.colors || []).some((colour) => inFamilies(colour, b))) {
        return `${a.pattern} and ${b.pattern} share no colour family`;
      }
    }
  }

  if (PATTERN_COLOURS_LEVELS.includes(level)) {
    // Every other piece - patterned ones too - may only use each pattern's
    // colour families. A one-colour pattern sets no limit.
    for (const pattern of patterned.filter((item) => (item.colors || []).length > 1)) {
      const allowed = new Set((pattern.colors || []).flatMap((colour) => [...familyOf(colour)]));

      for (const item of items) {
        if (item === pattern || isUntaggedOuter(item)) continue;

        const denim = item.fabric === DENIM_FABRIC;
        const off = (item.colors || []).find((colour) => !allowed.has(colour) && !(denim && DENIM_BLUES.includes(colour)));

        if (off) return `${off} isn't in the ${pattern.pattern} piece's colours`;
      }
    }
  }

  return null;
}

function passesPatternCheck(items, level = DEFAULT_PATTERN_LEVEL) {
  return patternFailure(items, level) === null;
}

// The entry for `count` in a list, using the last entry for anything past
// the end.
function entryFor(list, count) {
  return list[Math.min(count, list.length - 1)];
}

// Pattern echo: in an outfit with a patterned piece, the change for the
// distinct colours the plain pieces add that aren't in any patterned piece.
// At ECHO_BONUS_ONLY_LEVELS (where the plain pieces already have to keep
// to the patterns' colour families) it's only the bonus, given when every
// added colour is in those families.
function computePatternEchoAdjustment(items, level = DEFAULT_PATTERN_LEVEL) {
  const patterned = items.filter(isPatterned);

  if (!patterned.length) return 0;

  const patternColours = new Set(patterned.flatMap((item) => item.colors || []));
  const added = new Set(
    items.filter((item) => !isPatterned(item)).flatMap((item) => item.colors || []).filter((colour) => !patternColours.has(colour))
  );
  const list = PATTERN_ECHO_ADJUSTMENTS[level] || PATTERN_ECHO_ADJUSTMENTS[DEFAULT_PATTERN_LEVEL];

  if (ECHO_BONUS_ONLY_LEVELS.includes(level)) {
    const families = new Set([...patternColours].flatMap((colour) => [...familyOf(colour)]));

    return [...added].every((colour) => families.has(colour)) ? list[0] : 0;
  }

  return entryFor(list, added.size);
}

module.exports = {
  resolvePatternLevel,
  isPatterned,
  patternMeta,
  familyOf,
  pairMinLevel,
  patternFailure,
  passesPatternCheck,
  computePatternEchoAdjustment,
};
