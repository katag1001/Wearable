// server/constants/proportions.js
//
// The lists behind the proportion rules (services/proportionRules.js) and
// the texture score (services/textureScoreService.js): where pieces end,
// where trousers and skirts sit, which top goes under which, and which
// fabrics look good (or alike) together. The photo analysis fills in
// length / rise / offShoulder / sleeves on each item
// (services/analysisValidation.js); an item without them is never blocked
// or adjusted by them - except a dress with no sleeves answer, which
// counts as having sleeves (UNDER_DRESS_TOPS below).

// shared/proportions.json (the app's item form reads it too):
//  - LENGTHS: where a piece ends on the body, shortest first. Answered by
//    the analysis for tops, outerwear and dresses; TYPE_LENGTH overrides
//    it where the type already decides it (skirts, some dresses).
//  - RISES: where a bottom's waistband sits (trousers, jeans, shorts, skirts).
//  - SLEEVES: Sleeveless (or strapless), Regular or Big (puffed, balloon,
//    bell...) - tops and one-pieces.
const {
  lengths: LENGTHS,
  rises: RISES,
  sleeves: SLEEVES,
  typeLength: TYPE_LENGTH,
} = require("../../shared/proportions.json");

// Types that are always sleeveless, whatever the analysis said.
const SLEEVELESS_TYPES = ["Strappy summer dress"];

// Dresses, and the tops worn under one. Which top goes under which dress
// is the matrix's call (woman / unisex); the proportion rules only allow
// it when the dress is sleeveless - a dress with sleeves, or with no
// sleeves answer yet, never has a top under it.
const DRESSES = [
  "Strappy summer dress", "Summer dress", "Maxi dress", "Buttondown dress", "Shirt dress",
  "Wedding guest dress", "Evening dress", "Cocktail dress", "Winter dress", "Casual dress",
  "Work dress",
];
const UNDER_DRESS_TOPS = [
  "Long turtleneck", "Long-sleeve t-shirt", "Short t-shirt", "Thin turtleneck jumper",
];

// Which top is worn under which: a lower rank goes underneath. Two tops of
// the same rank (or one not listed) have no known order. Corset top is left
// out on purpose: it goes over a longer, tucked-in shirt or long-sleeve
// t-shirt, which the "layer underneath is longer" rule would otherwise block.
const TOP_LAYER_RANK = {
  "Short t-shirt": 1, "Long-sleeve t-shirt": 1, "3/4 sleeve top": 1, "Vest": 1, "Bodysuit": 1,
  "Short turtleneck": 1, "Long turtleneck": 1, "Turtleneck t-shirt": 1, "Halter/strappy top": 1,
  "Tube top": 1, "Croptop": 1, "Off-the-shoulder top": 1, "Tunic": 1, "Fancy top": 1, "Party top": 1,
  "Polo shirt": 1,
  "Buttondown shirt": 2, "Dress shirt": 2, "Denim shirt": 2, "Oversized shirt": 2, "Linen shirt": 2,
  "Short-sleeve buttondown": 2, "Corduroy shirt": 2,
  "Floaty blouse": 2, "Peasant/boho blouse": 2, "Fancy blouse": 2,
  "Hoodie/sweatshirt": 3, "Chunky knit jumper": 3, "Thick turtleneck jumper": 3,
  "Thin turtleneck jumper": 3, "Turtleneck jumper": 3, "Quarter-zip jumper": 3,
  "Warm cardigan": 3, "Fine-knit jumper": 3, "Light cardigan": 3, "Waistcoat": 3, "Knit vest/tank": 3,
};

// Jackets (1) go under coats (2).
const OUTER_LAYER_RANK = {
  "Tailored blazer": 1, "Longline blazer": 1, "Cropped jacket": 1, "Bolero": 1, "Bomber": 1,
  "Denim jacket": 1, "Fleece": 1, "Leather jacket": 1, "Shacket": 1, "Gilet": 1,
  "Lightweight down jacket": 1,
  "Poncho": 2, "Duffle coat": 2, "Rain coat": 2, "Classic trench": 2, "Long leather coat": 2,
  "Fur coat": 2, "Puffer coat": 2, "Wool coat": 2, "Parka": 2, "Spring coat": 2, "Knit coat": 2,
};

// Cardigans, jumpers and hoodies: never over big sleeves.
const KNIT_LAYERS = [
  "Hoodie/sweatshirt", "Chunky knit jumper", "Thick turtleneck jumper", "Thin turtleneck jumper",
  "Turtleneck jumper", "Quarter-zip jumper", "Warm cardigan", "Fine-knit jumper", "Light cardigan",
];

// Knitted fabrics: a top in one of these counts as a knit top.
const KNIT_FABRICS = ["Fine knit", "Chunky knit", "Crochet / open knit"];

const SKIRTS = [
  "Mini skirt", "Winter mini skirt", "Smart skirt", "Midi-skirt", "Floaty maxi skirt", "Fitted maxi skirt",
];

const WIDE_TROUSERS = [
  "Wide leg jeans", "Baggy jeans", "Flared jeans", "Tailored wide leg trousers", "Floaty trousers",
  "Flared trousers",
];

// The "one colour + one fabric" outfit block (services/proportionRules.js
// outfitBlock) applies from this colour level up (Preferences.colour, 1 =
// least colour). Below it, tonal outfits in one fabric are allowed - the
// texture score (one fabric throughout) still ranks them lower.
const ONE_COLOUR_FABRIC_BLOCK_FROM_LEVEL = 4;

// Pair score changes (services/proportionRules.js pairAdjustments).
const PROPORTION_ADJUSTMENTS = {
  croppedTopHighRise: 5,
  croppedTopLowRise: -5,
  longTopLowOrMidRiseTrousers: 5,
  croppedTopLongSkirt: 5,
  longTopLongSkirt: -5,
  croppedJacketWideOrLong: 5,
  longCoatCroppedTop: -5,
};

/* -------------------- texture -------------------- */

// Score for the mix of fabrics in an outfit (services/textureScoreService.js).
const TEXTURE_SCORES = {
  greatPair: 95,
  different: 75,
  lookAlike: 55,
  oneFabric: 20,
  // Fewer than two pieces with a known fabric.
  unknown: 70,
};

// Fabrics that read as the same texture next to each other.
const LOOK_ALIKE_FABRICS = [
  ["Cotton / plain woven", "Jersey"],
  ["Fine knit", "Jersey"],
  ["Wool / felted", "Tweed / boucle"],
  ["Satin / silky", "Sequins / metallic"],
  ["Shearling / fleece", "Faux fur"],
  ["Linen", "Seersucker", "Broderie / eyelet"],
  ["Chunky knit", "Crochet / open knit"],
];

// Combinations that look especially good: any of `a` with any of `b`.
const GREAT_FABRIC_PAIRS = [
  { a: ["Wool / felted", "Tweed / boucle", "Chunky knit", "Fine knit"], b: ["Denim"], label: "wool with denim" },
  { a: ["Suede"], b: ["Cotton / plain woven", "Jersey"], label: "suede with cotton" },
  { a: ["Leather / faux leather"], b: ["Chunky knit", "Fine knit", "Crochet / open knit"], label: "leather with knitwear" },
  { a: ["Linen"], b: ["Cotton / plain woven", "Denim"], label: "linen with heavier cotton" },
  { a: ["Corduroy"], b: ["Cotton / plain woven", "Jersey", "Fine knit", "Satin / silky"], label: "corduroy with smoother fabric" },
];

module.exports = {
  LENGTHS,
  RISES,
  SLEEVES,
  TYPE_LENGTH,
  SLEEVELESS_TYPES,
  DRESSES,
  UNDER_DRESS_TOPS,
  TOP_LAYER_RANK,
  OUTER_LAYER_RANK,
  KNIT_LAYERS,
  KNIT_FABRICS,
  SKIRTS,
  WIDE_TROUSERS,
  ONE_COLOUR_FABRIC_BLOCK_FROM_LEVEL,
  PROPORTION_ADJUSTMENTS,
  TEXTURE_SCORES,
  LOOK_ALIKE_FABRICS,
  GREAT_FABRIC_PAIRS,
};
