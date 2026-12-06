// server/constants/seasonality.js
//
// An outfit's four season flags (the Outfits page season buttons and
// filter) come from what it's made of, not from a setting on each item
// (services/seasonalityService.js):
//  - each fabric (shared/fabrics.json) and each colour palette
//    (shared/colorPalettes.json "seasons") belongs to some seasons, or none
//    (worn any time);
//  - the season temperature bands and the season-named types below.

const SEASONS = ["spring", "summer", "autumn", "winter"];

// An outfit fits a season's weather if its
// temperature range (min_temp-max_temp) overlaps the band. null = open.
const SEASON_TEMPERATURE_BANDS = {
  winter: { min: null, max: 12 },
  spring: { min: 8, max: 20 },
  autumn: { min: 8, max: 20 },
  summer: { min: 18, max: null },
};

// Types whose name ties them to seasons, as if they were a seasonal fabric.
const SEASON_NAMED_SUBTYPES = {
  "Winter dress": ["autumn", "winter"],
  "Winter mini skirt": ["autumn", "winter"],
  "Strappy summer dress": ["spring", "summer"],
  "Summer dress": ["spring", "summer"],
};

module.exports = {
  SEASONS,
  SEASON_TEMPERATURE_BANDS,
  SEASON_NAMED_SUBTYPES,
};
