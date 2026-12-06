// server/services/colourLevelService.js
//
// The colour rules for an automatic outfit at the user's colour level
// (Preferences.colour, 1-5). Pure: no DB access. Used for the colour check
// (styleColorService.passesColorCheck) and the colour score
// (outfitScoreService.computeColourScore), so both always agree.
//
// In order:
//  1. A single piece (a one-piece on its own) always passes.
//  2. Bright pieces: every brightColours colour on every piece counts
//     (BRIGHT_COLOUR_ADJUSTMENTS) - at levels 1-2, two or more rejects.
//  3. Black and White on their own always pass (BLACK_WHITE_SCORE).
//  4. The colours must all fit one of the level's palettes. The calmest
//     mark among the palettes they fit (neutral, then colour, then bright)
//     decides the colour cap (maxColors) and the colour-count score
//     (COLOUR_COUNT_SCORES); the best tier among that mark's palettes
//     decides the tier score (PALETTE_TIER_SCORES).
//  5. Blue jeans never block: an outfit that only fails because of their
//     blue passes on its other pieces, marked jeansMisfit (see colourFit).
//
// Every rule only gets stricter as pieces are added, so a failing partial
// outfit can be dropped straight away (matchService.isStillViable).

const {
  COLOUR_COUNT_SCORES,
  PALETTE_TIER_SCORES,
  BRIGHT_COLOUR_ADJUSTMENTS,
} = require("../constants/scoring.js");
const { paletteFits, BRIGHT_COLOURS, PALETTE_MARKS } = require("../utils/colorPalettes.js");
const { hasBlueJeans, withoutBlueJeans } = require("./jeansRule.js");

function distinctColours(items) {
  return [...new Set(items.flatMap((item) => item.colors || []))];
}

// The entry for `count` in a list, using the last entry for anything past
// the end.
function entryFor(list, count) {
  return list[Math.min(count, list.length - 1)];
}

// Every bright colour on every piece - the same colour on two pieces is 2.
function countBrightPieces(items) {
  return items.reduce(
    (count, item) => count + (item.colors || []).filter((colour) => BRIGHT_COLOURS.includes(colour)).length,
    0
  );
}

// The bright-colour change for this many bright pieces, or null (rejected).
function brightAdjustmentFor(brightPieces, level) {
  return entryFor(BRIGHT_COLOUR_ADJUSTMENTS[level], brightPieces);
}

function isBlackAndWhite(colours) {
  return colours.length === 2 && colours.includes("Black") && colours.includes("White");
}

function computeColourCountScore(colourCount, level, mark) {
  return entryFor(COLOUR_COUNT_SCORES[mark][level], Math.max(colourCount, 1) - 1);
}

// Within the cap for that mark at this level (null = no cap).
const withinCap = (colourCount, mark, colorRules) =>
  colorRules.maxColors[mark] === null || colourCount <= colorRules.maxColors[mark];

// How these items fare at `colorRules` (utils/colorPalettes.js
// getColorRules). { passes, reason } plus, when it passes, what the colour
// score is made of: { single } for one piece, { blackWhite } for Black and
// White alone, else { mark, palette, countScore, tierScore,
// brightAdjustment }.
//
// Blue jeans (services/jeansRule.js): the outfit is checked with them
// counted first. If it only fails because of them, it's judged on its
// other pieces instead and marked `jeansMisfit` (the whole score is then
// capped - outfitScoreService.jeansScoreCap). Still monotonic: a set that
// fails both ways fails both ways with more pieces too.
function colourFit(items, colorRules) {
  if (items.length <= 1) {
    return { passes: true, single: true };
  }

  const fit = fitColours(items, colorRules);

  if (fit.passes || !hasBlueJeans(items)) {
    return fit;
  }

  const rest = withoutBlueJeans(items);
  const restFit = rest.length ? fitColours(rest, colorRules) : { passes: false };

  return restFit.passes ? { ...restFit, jeansMisfit: true } : fit;
}

// colourFit for 1+ pieces, without the single-piece shortcut - a top
// judged on its own once the blue jeans are left out still gets a colour
// score.
function fitColours(items, colorRules) {
  const { level } = colorRules;
  const colours = distinctColours(items);
  const brightPieces = countBrightPieces(items);
  const brightAdjustment = brightAdjustmentFor(brightPieces, level);

  if (brightAdjustment === null) {
    return { passes: false, reason: `${brightPieces} bright pieces` };
  }

  if (isBlackAndWhite(colours)) {
    return { passes: true, blackWhite: true, brightAdjustment };
  }

  const fitting = colorRules.palettes.filter((palette) => paletteFits(palette, colours));

  if (!fitting.length) {
    return { passes: false, reason: "no palette has these colours together" };
  }

  const mark = PALETTE_MARKS.find((candidate) => fitting.some((palette) => palette.mark === candidate));

  if (!withinCap(colours.length, mark, colorRules)) {
    return { passes: false, reason: `${colours.length} colours is over the ${mark} cap` };
  }

  const tierScores = PALETTE_TIER_SCORES[level];
  const palette = fitting
    .filter((candidate) => candidate.mark === mark)
    .reduce((best, candidate) => (tierScores[candidate.tier] > tierScores[best.tier] ? candidate : best));

  return {
    passes: true,
    mark,
    palette,
    countScore: computeColourCountScore(colours.length, level, mark),
    tierScore: tierScores[palette.tier],
    brightAdjustment,
  };
}

module.exports = {
  colourFit,
  countBrightPieces,
  brightAdjustmentFor,
  computeColourCountScore,
  isBlackAndWhite,
};
