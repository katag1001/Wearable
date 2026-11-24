import footwearMatrices from "../../shared/footwearMatrices.json";
import footwearScoring from "../../shared/footwearScoring.json";
import colorPalettes from "../../shared/colorPalettes.json";
import { FOOTWEAR_UNSUITABLE_RULES, FOOTWEAR_WEATHER_RULES } from "../constants/footwearWeather.js";
import { NOT_WITH_TIGHTS, TIGHTS_POINTS } from "../constants/footwearTights.js";
import { fitsColourLevel, palettesForLevel, resolveColourLevel } from "../utils/colourPalettes.js";
import {
  ADD_COLOUR_UP_TO,
  COLOUR_POINTS,
  FALLBACK_COLOUR_POINTS,
  OUTER_COLOUR_FROM,
  OUTER_COLOUR_POINTS,
  PATTERN_POINTS,
  SHOE_COLOUR_KEY,
} from "../constants/footwearColour.js";

/*
 * Orders every shoe for the outfit worn today.
 *
 * Shoes worn with this outfit before (the Match's `footwear`, most recent
 * first - server/services/matchFootwearService.js) come before everything
 * else, in that order, whatever the weather, tights or tag.
 *
 * Then groups:
 *   - unsuitable: every shoe today's weather doesn't penalise comes before
 *     every shoe it does, or that a FOOTWEAR_UNSUITABLE_RULES rule rules
 *     out - boots above 23°, sandals below 16° (constants/footwearWeather.js),
 *     and with tights,
 *     open shoes go to the bottom too (constants/footwearTights.js), so
 *     nothing else can lift an unsuitable shoe above a suitable one;
 *   - then, within each, shoes with today's tag come first. With no tag
 *     known, every shoe has it.
 *
 * Within a group, by score:
 *   baseline for the outfit's bottom (or one-piece) (shared/
 *   footwearMatrices.json, checked by server/constants/
 *   footwearScoreBaseline.js, neutral scores in shared/footwearScoring.json)
 *   + weather points + tights points + colour points + pattern points
 *   (constants/footwearColour.js, with the outfit palettes in
 *   shared/colorPalettes.json).
 *
 * Freshness (how recently a shoe was worn) deliberately plays no part -
 * people rewear the same shoes - and nothing is learned from which shoes
 * are worn or skipped.
 */

// Bump when the rules or numbers change, so shoe orders cached earlier in
// the day (core/footwear/footwearCache.js) are ranked again.
export const FOOTWEAR_RANKING_VERSION = 5;

const DEFAULT_GENDER = "unisex";

/* -------------------- Outfit -------------------- */

// The outfit item shoes are paired with: its bottom, else its one-piece.
// Null for an outfit with neither (e.g. a user-made outfit of tops).
export const getPairingSubtype = (clothes = []) =>
  clothes.find((item) => item?.type === "bottom")?.subtype ||
  clothes.find((item) => item?.type === "onepiece")?.subtype ||
  null;

// Every colour on the outfit's outers (several outers all count).
export const getOuterColours = (clothes = []) => [
  ...new Set(
    clothes
      .filter((item) => item?.type === "outer")
      .flatMap((item) => item.colors || [])
  ),
];

const hasPatternedStyle = (styles = []) =>
  styles.some(
    (style) => typeof style === "string" && style.toLowerCase() === "patterned"
  );

// An outfit is patterned if any of its items' patterns isn't Plain.
export const isOutfitPatterned = (match) =>
  (match?.patterns || []).some((pattern) => pattern !== "Plain");

// Shoes are Patterned whenever they have more than one colour.
const isShoePatterned = (item) =>
  hasPatternedStyle(item.styles) || (item.colors || []).length > 1;

/* -------------------- Pairing -------------------- */

export const getBaselineScore = (gender, bottomSubtype, footwearSubtype) => {
  if (!bottomSubtype) return footwearScoring.noBottomScore;

  const matrix = footwearMatrices[gender] || footwearMatrices[DEFAULT_GENDER];
  const score = matrix[bottomSubtype]?.[footwearSubtype];

  return Number.isInteger(score) ? score : footwearScoring.notInMatrixScore;
};

/* -------------------- Weather -------------------- */

export const getWeatherPoints = (footwearSubtype, weather) => {
  if (!weather) return 0;

  return FOOTWEAR_WEATHER_RULES
    .filter((rule) => rule.when(weather))
    .reduce((sum, rule) => sum + (rule.points[footwearSubtype] || 0), 0);
};

// True when a firm weather rule rules the shoe out today.
export const isWeatherUnsuitable = (footwearSubtype, weather) =>
  Boolean(weather) &&
  FOOTWEAR_UNSUITABLE_RULES.some(
    (rule) => rule.when(weather) && rule.footwear.includes(footwearSubtype)
  );

/* -------------------- Tights -------------------- */

export const getTightsPoints = (footwearSubtype, withTights) =>
  withTights ? TIGHTS_POINTS[footwearSubtype] || 0 : 0;

const isOpenWithTights = (footwearSubtype, withTights) =>
  Boolean(withTights) && NOT_WITH_TIGHTS.includes(footwearSubtype);

/* -------------------- Colour + pattern -------------------- */

export { resolveColourLevel };

const fitsAPalette = (colors, palettes) =>
  palettes.some((palette) => colors.every((color) => palette.colours.includes(color)));

// Which points table applies: the outer one for an outfit with an outer
// and OUTER_COLOUR_FROM up to ADD_COLOUR_UP_TO colours, else add or match
// by the outfit's colour count.
const colourPointsFor = (outfitColors, outerColors, level) => {
  const count = outfitColors.length;

  if (count > ADD_COLOUR_UP_TO[SHOE_COLOUR_KEY[level]]) return COLOUR_POINTS.matchColours;

  return outerColors.length > 0 && count >= OUTER_COLOUR_FROM
    ? OUTER_COLOUR_POINTS
    : COLOUR_POINTS.addColour;
};

// { fits, points } for one shoe against the outfit's colours. `fits` is
// false when outfit + shoe break the level's palettes or colour cap.
export const getColourResult = (
  item,
  outfitColors = [],
  level,
  outerColors = []
) => {
  const palettes = palettesForLevel(level);
  // The plain "colour" palette cap, for outfits that fit no palette.
  const maxColors = colorPalettes.maxColors.colour[level];

  const shoeColors = item.colors || [];
  const combined = [...new Set([...outfitColors, ...shoeColors])];
  const addsColour = combined.length > outfitColors.length;

  // Outfit + shoe must fit the level's palettes and the cap of the calmest
  // palette mark they fit (fitsColourLevel). An outfit that already fits no
  // palette (e.g. one the user built) is judged on the colour cap only.
  const fits = fitsAPalette(outfitColors, palettes)
    ? fitsColourLevel(combined, level)
    : maxColors === null || combined.length <= maxColors;

  const points = colourPointsFor(outfitColors, outerColors, level);

  if (!fits) return { fits, points: points.doesNotFit };

  if (
    points === OUTER_COLOUR_POINTS &&
    shoeColors.some((color) => outerColors.includes(color))
  ) {
    return { fits, points: points.outerColour };
  }

  return {
    fits,
    points: addsColour ? points.newColourFits : points.outfitColoursOnly,
  };
};

// Black, then white, then brown - for when no shoe fits the outfit.
export const getFallbackColourPoints = (item) =>
  Math.max(
    0,
    ...(item.colors || []).map((color) => FALLBACK_COLOUR_POINTS[color] || 0)
  );

export const getPatternPoints = (item, outfitPatterned, level) => {
  if (!isShoePatterned(item)) return 0;

  return outfitPatterned
    ? PATTERN_POINTS.patternedOutfit[SHOE_COLOUR_KEY[level]]
    : PATTERN_POINTS.plainOutfit;
};

/* -------------------- Tag -------------------- */

// `todayTag`: one tag, or a list (a planned day's plan - any of them).
const hasTag = (item, todayTag) => {
  const wanted = (Array.isArray(todayTag) ? todayTag : [todayTag])
    .filter(Boolean)
    .map((tag) => tag.trim().toLowerCase());

  if (!wanted.length) return true;

  return (item.tags || []).some((tag) => wanted.includes(tag.trim().toLowerCase()));
};

const tagGroup = (item, todayTag) => (hasTag(item, todayTag) ? 0 : 1);

/* -------------------- Ranking -------------------- */

// context: { gender, bottomSubtype, weather, todayTag,
// withTights, outfitColors, outerColors, outfitPatterned, colourLevel,
// rememberedIds }.
// Returns a new array; ties keep their original order (newest first).
export const rankFootwear = (items = [], context = {}) => {
  const level = resolveColourLevel(context.colourLevel);
  const rememberedIds = (context.rememberedIds || []).map(String);

  // A remembered shoe's place in the list; every other shoe after them.
  const rememberedRank = (item) => {
    const place = rememberedIds.indexOf(String(item._id));

    return place === -1 ? rememberedIds.length : place;
  };

  const scored = items.map((item, index) => {
    const weatherPoints = getWeatherPoints(item.subtype, context.weather);
    const unsuitable =
      weatherPoints < 0 ||
      isWeatherUnsuitable(item.subtype, context.weather) ||
      isOpenWithTights(item.subtype, context.withTights);

    return {
      item,
      index,
      remembered: rememberedRank(item),
      group:
        (unsuitable ? 2 : 0) +
        tagGroup(item, context.todayTag),
      colour: getColourResult(
        item,
        context.outfitColors,
        level,
        context.outerColors
      ),
      score:
        getBaselineScore(context.gender, context.bottomSubtype, item.subtype) +
        weatherPoints +
        getTightsPoints(item.subtype, context.withTights) +
        getPatternPoints(item, context.outfitPatterned, level),
    };
  });

  // No shoe fits the outfit's colours - prefer black, white, then brown.
  const anyFits = scored.some((entry) => entry.colour.fits);

  return scored
    .map((entry) => ({
      ...entry,
      score:
        entry.score +
        (anyFits
          ? entry.colour.points
          : getFallbackColourPoints(entry.item)),
    }))
    .sort(
      (a, b) =>
        a.remembered - b.remembered ||
        a.group - b.group ||
        b.score - a.score ||
        a.index - b.index
    )
    .map(({ item }) => item);
};
