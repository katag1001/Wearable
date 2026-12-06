// server/services/seasonalityService.js
//
// Which seasons an outfit belongs to, from its fabrics, colours, types and
// temperature range (constants/seasonality.js). Pure - no DB access.
// outfitSeasonFlags: the outfit's spring/summer/autumn/winter flags, saved
// on the match for the Outfits page season buttons and filter.

const FABRIC_LIST = require("../../shared/fabrics.json");
const {
  SEASONS,
  SEASON_TEMPERATURE_BANDS,
  SEASON_NAMED_SUBTYPES,
} = require("../constants/seasonality.js");
const { paletteFits } = require("../utils/colorPalettes.js");

const FABRICS = FABRIC_LIST.map(({ name }) => name);
const FABRIC_SEASONS = new Map(FABRIC_LIST.map(({ name, seasons }) => [name, seasons]));

// The seasons an item's fabric belongs to; [] = any time (or no fabric yet).
const fabricSeasonsOf = (item) => FABRIC_SEASONS.get(item?.fabric) || [];

const belongsElsewhere = (seasons, season) => seasons.length > 0 && !seasons.includes(season);

// The palettes (of the user's level) the outfit's colours fit.
const fittingPalettes = (colours, palettes) =>
  colours.length ? palettes.filter((palette) => paletteFits(palette, colours)) : [];

const overlapsBand = ({ min_temp, max_temp }, { min, max }) =>
  (min === null || max_temp >= min) && (max === null || min_temp <= max);

// True unless something ties the outfit to other seasons: a fabric or a
// season-named type belonging elsewhere, colours that only fit other
// seasons' palettes, or a temperature range outside the season's band.
function fitsSeason({ items, colours, palettes, range }, season) {
  const tiedElsewhere = items.some(
    (item) =>
      belongsElsewhere(fabricSeasonsOf(item), season) ||
      belongsElsewhere(SEASON_NAMED_SUBTYPES[item.subtype] || [], season)
  );

  const fitting = fittingPalettes(colours, palettes);
  const coloursElsewhere =
    fitting.length > 0 && fitting.every((palette) => belongsElsewhere(palette.seasons || [], season));

  return !tiedElsewhere && !coloursElsewhere && overlapsBand(range, SEASON_TEMPERATURE_BANDS[season]);
}

// { spring, summer, autumn, winter } for an outfit. `range` is its
// { min_temp, max_temp }.
function outfitSeasonFlags({ items, colours, palettes, range }) {
  return Object.fromEntries(
    SEASONS.map((season) => [season, fitsSeason({ items, colours, palettes, range }, season)])
  );
}

module.exports = {
  FABRICS,
  fabricSeasonsOf,
  outfitSeasonFlags,
};
