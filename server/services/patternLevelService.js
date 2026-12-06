// server/services/patternLevelService.js
//
// The pattern rules for an automatic outfit at the user's pattern level
// (Preferences.pattern, 1-5), and the pattern echo. Pure: no DB access.
// Numbers and lists: constants/patternRules.js, PATTERN_ECHO_ADJUSTMENTS in
// constants/scoring.js, the colour families in shared/colorPalettes.json
// (patternColourFamilies).
//
// Pieces are real patterns (stripes, florals...), Simple (2+ colours
// called Plain - a trim) or texture (lace, embroidery, slogans). A
// patterned outfit fails if:
//  1. it has too many patterns / patterned pieces (MAX_PATTERNS,
//     MAX_PATTERNED_PIECES; two Simple pieces from SIMPLE_PAIR_LEVEL);
//  2. two of its patterns only go together from a higher level
//     (pairMinLevel - never the same real pattern twice);
//  3. level 4: two patterns share no colour (exact or close shade) - nor,
//     from SIMPLE_PAIR_LEVEL to level 4, two Simple pieces; from
//     BUSY_PATTERNS_FROM two busy (3+ colour) real patterns;
//  4. levels 1-2: a black / white / grey pattern (quiet ones, lace,
//     embroidery and slogans aside) is worn with any other colour;
//  5. levels 1-3: a piece uses a colour a real 2+ colour pattern doesn't
//     allow (allowedColours - untagged outers like coats aside; Simple,
//     lace, embroidery and slogans set no limit).
// Blue jeans (services/jeansRule.js) count as plain, never break rule 4,
// and never break rule 5 either - a blue outside a pattern's colours (not
// a black / white / grey one) is a misfit instead (jeansPatternMisfit),
// which caps the score.
// At SIMPLE_AS_PLAIN_LEVELS a Simple piece whose main colour fits every
// real pattern counts as plain. Otherwise every rule only gets stricter as
// pieces are added, so a failing partial outfit can be dropped straight
// away (matchService.isStillViable).

const colorPalettes = require("../../shared/colorPalettes.json");
const {
  PLAIN,
  SIMPLE,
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
} = require("../constants/patternRules.js");
const { isBlueJeans } = require("./jeansRule.js");
const { PATTERN_ECHO_ADJUSTMENTS, ECHO_BONUS_ONLY_LEVELS } = require("../constants/scoring.js");
const { UNTAGGED_OUTERS } = require("../constants/outerTags.js");

const PATTERN_COLOUR_FAMILIES = colorPalettes.patternColourFamilies.map((family) => family.colours);
// The colour families without the neutral ones (Light / Dark neutrals) -
// the only ones that can widen a colourway.
const COLOUR_ONLY_FAMILIES = colorPalettes.patternColourFamilies
  .filter((family) => !family.neutral)
  .map((family) => family.colours);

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

// The pattern to save on a clothing item: Simple for a piece with 2+
// colours that was called Plain (or given no pattern), Plain for a Simple
// piece left with one colour, otherwise the pattern as given.
function savedPattern(pattern, colors = []) {
  if (pattern && pattern !== PLAIN && pattern !== SIMPLE) {
    return pattern;
  }

  return colors.length > 1 ? SIMPLE : PLAIN;
}

// { name, kind, family, size } for a pattern name; old names read as the
// closest new one, and an unknown one as a large bold print.
function patternMeta(name) {
  const current = LEGACY_PATTERNS[name] || name;

  return { name: current, ...(PATTERN_META[current] || { kind: "bold", family: current, size: "large" }) };
}

const kindOf = (item) => patternMeta(item.pattern).kind;
const isTexture = (item) => isPatterned(item) && kindOf(item) === "texture";
const isSimple = (item) => isPatterned(item) && kindOf(item) === "simple";
const isRealPattern = (item) => isPatterned(item) && !isTexture(item) && !isSimple(item);
const coloursOf = (item) => item.colors || [];

// A pin stripe or small dot with QUIET_MAX_COLOURS colours at most.
const isQuiet = (item) =>
  QUIET_PATTERNS.includes(patternMeta(item.pattern).name) && coloursOf(item).length <= QUIET_MAX_COLOURS;

// Only black, white and grey, 2+ of them - and just black and white.
const isMonochrome = (item) => coloursOf(item).length > 1 && coloursOf(item).every((c) => MONOCHROME.includes(c));
const isBlackAndWhite = (item) =>
  isMonochrome(item) && coloursOf(item).includes("Black") && coloursOf(item).includes("White");

// A colour and every colour in its colour families.
function familyOf(colour) {
  return new Set([colour, ...PATTERN_COLOUR_FAMILIES.filter((family) => family.includes(colour)).flat()]);
}

// A pattern's colourway at `level`: its own colours, their close shades and
// any colour (not neutral) family holding all of them. A black / white /
// grey pattern allows just those three; a 3+ colour pattern at level 1 (if
// it isn't quiet) only its own colours.
function colourwayOf(colors, level, quiet = false) {
  if (colors.length > 1 && colors.every((c) => MONOCHROME.includes(c))) {
    return new Set(MONOCHROME);
  }

  if (level === 1 && colors.length >= 3 && !quiet) {
    return new Set(colors);
  }

  const shared = COLOUR_ONLY_FAMILIES.filter((family) => colors.every((c) => family.includes(c)));

  return new Set([...colors, ...colors.flatMap((c) => CLOSE_SHADES[c] || []), ...shared.flat()]);
}

// The colours a real pattern lets the other pieces use at `level`, or null
// for no limit: its colourway at COLOURWAY_LEVELS, its colours' families at
// FAMILY_LEVELS, no limit after. A quiet pattern is one step looser
// (colourway with shades at level 1, families at 2, no limit from 3).
function allowedColours(pattern, level) {
  const colors = coloursOf(pattern);
  const quiet = isQuiet(pattern);
  const step = quiet && level > 1 ? level + 1 : level;

  if (COLOURWAY_LEVELS.includes(step)) return colourwayOf(colors, level, quiet);
  if (FAMILY_LEVELS.includes(step)) return new Set(colors.flatMap((c) => [...familyOf(c)]));

  return null;
}

// Two patterns share a colour: an exact colour or a close shade in both,
// looked at both ways round.
const shadeMatch = (c, d) => c === d || (CLOSE_SHADES[c] || []).includes(d) || (CLOSE_SHADES[d] || []).includes(c);
const sharesColour = (a, b) => coloursOf(a).some((c) => coloursOf(b).some((d) => shadeMatch(c, d)));

// The lowest level (2-5) two patterns can share an outfit at, or null for
// never. `a` and `b` are patternMeta results.
function pairMinLevel(a, b) {
  if (a.kind === "texture" || b.kind === "texture") return 2;
  if (a.kind === "simple" && b.kind === "simple") return SIMPLE_PAIR_LEVEL;
  if (a.kind === "simple" || b.kind === "simple") return SIMPLE_WITH_PATTERN_LEVEL;
  if (a.name === b.name) return null;

  if (a.kind === "classic" && b.kind === "classic") {
    const families = [a.family, b.family];

    if (families.includes("dot") && families.includes("check")) {
      return a.size !== b.size ? 4 : 5;
    }

    return 4;
  }

  if (a.kind === "classic" || b.kind === "classic") {
    const classic = a.kind === "classic" ? a : b;

    return classic.size === "small" ? 4 : 5;
  }

  return 5;
}

const isUntaggedOuter = (item) => item.type === "outer" && UNTAGGED_OUTERS.includes(item.subtype);

const isBusy = (item) => isRealPattern(item) && coloursOf(item).length >= BUSY_COLOURS;

// Too many patterns / patterned pieces at `level`, given how many real
// patterns, Simple pieces and patterned pieces in all the outfit has.
function tooManyPatterns(level, real, simple, all) {
  if (all > MAX_PATTERNED_PIECES[level]) return true;
  if (level === 1) return all > 1;

  // Two Simple pieces (and no real pattern) from SIMPLE_PAIR_LEVEL.
  if (real === 0 && simple === 2 && level >= SIMPLE_PAIR_LEVEL) return false;

  return real + simple > MAX_PATTERNS[level];
}

// The Simple pieces that count as plain at `level`: at
// SIMPLE_AS_PLAIN_LEVELS, those whose main colour every real pattern in the
// outfit allows - never a just-black-and-white one.
function simplePiecesAsPlain(items, realPatterns, level) {
  if (!SIMPLE_AS_PLAIN_LEVELS.includes(level) || !realPatterns.length) {
    return new Set();
  }

  return new Set(
    items.filter(
      (item) =>
        isSimple(item) &&
        !isBlackAndWhite(item) &&
        realPatterns.every((pattern) => {
          const allowed = allowedColours(pattern, level);
          return allowed === null || allowed.has(coloursOf(item)[0]);
        })
    )
  );
}

// The outfit's real patterns, the Simple pieces that count as plain and
// the pieces that count as patterned at `level`. Blue jeans are always
// plain.
function patternPieces(items, level) {
  const realPatterns = items.filter(isRealPattern);
  const asPlain = simplePiecesAsPlain(items.filter((item) => !isBlueJeans(item)), realPatterns, level);
  const patterned = items.filter((item) => isPatterned(item) && !isBlueJeans(item) && !asPlain.has(item));

  return { asPlain, patterned };
}

// Every colour a piece uses that a real 2+ colour pattern in the outfit
// doesn't allow at `level` (allowedColours), as { item, colour, pattern }.
// Untagged outers (coats) are left out; a Simple piece counted as plain
// only has its main colour checked.
function colourwayClashes(items, patterned, asPlain, level) {
  const clashes = [];

  for (const pattern of patterned.filter((item) => isRealPattern(item) && coloursOf(item).length > 1)) {
    const allowed = allowedColours(pattern, level);

    if (allowed === null) continue;

    for (const item of items) {
      if (item === pattern || isUntaggedOuter(item)) continue;

      const colours = asPlain.has(item) ? [coloursOf(item)[0]] : coloursOf(item);

      colours.filter((colour) => !allowed.has(colour)).forEach((colour) => clashes.push({ item, colour, pattern }));
    }
  }

  return clashes;
}

// Why these items break the pattern rules at `level` (resolved 1-5), or
// null if they pass.
function patternFailure(items, level = DEFAULT_PATTERN_LEVEL) {
  const { asPlain, patterned } = patternPieces(items, level);

  if (!patterned.length) return null;

  const real = patterned.filter(isRealPattern).length;
  const simple = patterned.filter(isSimple).length;

  if (tooManyPatterns(level, real, simple, patterned.length)) {
    return "too many patterns";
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

      // Two patterns (Simple included) share a colour at SHARED_COLOUR_LEVELS;
      // two Simple pieces from SIMPLE_PAIR_LEVEL up to there too.
      const bothCount = !isTexture(a) && !isTexture(b);
      const simplePair = isSimple(a) && isSimple(b) && level <= Math.max(...SHARED_COLOUR_LEVELS);
      const checked = bothCount && (SHARED_COLOUR_LEVELS.includes(level) || simplePair);

      if (checked && !sharesColour(a, b)) {
        return `${a.pattern} and ${b.pattern} share no colour`;
      }
    }
  }

  // Levels 1-2: a black / white / grey pattern keeps the outfit to those.
  const monochrome = patterned.some((item) => !isQuiet(item) && !isTexture(item) && isMonochrome(item));

  // Blue jeans are free here.
  if (COLOURWAY_LEVELS.includes(level) && monochrome) {
    const other = items
      .filter((item) => !isBlueJeans(item))
      .flatMap(coloursOf)
      .find((c) => !MONOCHROME.includes(c));

    if (other) return `${other} with a black and white pattern`;
  }

  // Every other piece keeps to each real 2+ colour pattern's colours -
  // blue jeans aside (jeansPatternMisfit).
  const clash = colourwayClashes(items, patterned, asPlain, level).find(({ item }) => !isBlueJeans(item));

  if (clash) return `${clash.colour} isn't in the ${clash.pattern.pattern} piece's colours`;

  return null;
}

// Whether blue jeans use a colour a real 2+ colour pattern in the outfit
// doesn't allow at `level` - allowed, but the outfit's score is capped
// (outfitScoreService.jeansScoreCap). A black / white / grey pattern never
// makes them a misfit.
function jeansPatternMisfit(items, level = DEFAULT_PATTERN_LEVEL) {
  if (!items.some(isBlueJeans)) return false;

  const { asPlain, patterned } = patternPieces(items, level);

  return colourwayClashes(items, patterned, asPlain, level).some(
    ({ item, pattern }) => isBlueJeans(item) && !isMonochrome(pattern)
  );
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
// A Simple piece counts as plain here.
// At ECHO_BONUS_ONLY_LEVELS (where the plain pieces already have to keep
// to the patterns' colour families) it's only the bonus, given when every
// added colour is in those families. Blue jeans are left out altogether -
// their blue neither earns the bonus nor costs anything.
const echoesAsPattern = (item) => isPatterned(item) && item.pattern !== SIMPLE;

function computePatternEchoAdjustment(allItems, level = DEFAULT_PATTERN_LEVEL) {
  const items = allItems.filter((item) => !isBlueJeans(item));
  const patterned = items.filter(echoesAsPattern);

  if (!patterned.length) return 0;

  const patternColours = new Set(patterned.flatMap((item) => item.colors || []));
  const added = new Set(
    items.filter((item) => !echoesAsPattern(item)).flatMap((item) => item.colors || []).filter((colour) => !patternColours.has(colour))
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
  savedPattern,
  patternMeta,
  familyOf,
  colourwayOf,
  allowedColours,
  sharesColour,
  pairMinLevel,
  patternFailure,
  passesPatternCheck,
  jeansPatternMisfit,
  computePatternEchoAdjustment,
};
