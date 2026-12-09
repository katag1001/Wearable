// server/constants/outerLayers.js
//
// Outer outers: the outermost layer, worn over a finished outfit and taken
// off indoors. Used by the matching (services/outerMatchService.js,
// services/layerVisibility.js, services/outerLayerService.js).
//
// This list is SEPARATE from the tags lists in constants/outerTags.js -
// that question (do an outer's occasion tags count?) is a different one,
// and a subtype can be an outer outer here whatever it is there.
//
//  - Outer outers are never part of the main outfit search. Outfits are
//    found without them, then each outer outer is tried over each outfit
//    (services/outerMatchService.js). An outer outer never makes an outfit
//    pass: the pieces under it must be an outfit on their own.
//  - Never two outer outers in one outfit.
//  - Every other outer (blazers, gilet, bomber, cropped jacket...) is an
//    "inner outer": an ordinary piece of the outfit.

const OUTER_OUTERS = [
  "Wool coat",
  "Puffer coat",
  "Parka",
  "Duffle coat",
  "Rain coat",
  "Classic trench",
  "Fur coat",
  "Long leather coat",
  "Spring coat",
  "Lightweight down jacket",
  "Knit coat",
  "Denim jacket",
  "Leather jacket",
];

// A neutral outer outer goes with most things: plain, and only these
// colours. When it's the only reason an outfit fails the colour rules, it
// still goes over it - with the colour score of the pieces under it, and
// the whole outfit's score capped at NEUTRAL_OUTER_SCORE_CAP, so a coat
// that properly fits the colours always scores higher (like the jeans rule,
// constants/jeansRules.js).
const NEUTRAL_OUTER_COLOURS = ["Black", "White", "Cream", "Tan"];
const NEUTRAL_OUTER_PATTERN = "Plain";
const NEUTRAL_OUTER_SCORE_CAP = 70;

module.exports = {
  OUTER_OUTERS,
  NEUTRAL_OUTER_COLOURS,
  NEUTRAL_OUTER_PATTERN,
  NEUTRAL_OUTER_SCORE_CAP,
};
