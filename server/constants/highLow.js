// server/constants/highLow.js
//
// High-low (formality) mixing - agreed 2026-11-26. Checked by
// services/highLowService.js, ONLY when outfits are made automatically:
// outfits people put together themselves are never blocked or warned about.
//
//  - Preferences.formalityMixing (1-5, the style quiz's mixing question):
//    1 Always matched · 2 Mostly matched · 3 Some mixing · 4 Mix often ·
//    5 Love high-low. Not answered: DEFAULT_FORMALITY_MIXING.
//  - NEVER rules block an automatic outfit whatever the preference.
//  - COMBOS are specific high-low mixes, each unlocked from a mixing level:
//    below it the outfit isn't made; from it, the combination's occasions
//    are added to the outfit's tags.
//  - From POSSIBLE_TAGS_FROM, the occasions the photo analysis graded
//    "possible" (Clothes.possibleTags) count as well as the "typical" ones
//    (Clothes.tags) when an outfit's tags are worked out.

const FORMALITY_MIXING_LEVELS = [1, 2, 3, 4, 5];
const DEFAULT_FORMALITY_MIXING = 3;
const POSSIBLE_TAGS_FROM = 3;

// The subtype groups the rules use.
const BLAZERS = ["Tailored blazer", "Longline blazer"];
const TEES = ["Short t-shirt", "Long-sleeve t-shirt", "Vest", "Turtleneck t-shirt", "3/4 sleeve top"];
const DRESS_SHIRT = "Dress shirt";
const CASUAL_SHIRTS = ["Buttondown shirt", "Oversized shirt", "Linen shirt", "Short-sleeve buttondown", "Corduroy shirt", "Denim shirt"];
const HOODIE = "Hoodie/sweatshirt";
const JEANS = [
  "Slim jeans", "Skinny jeans", "Straight leg jeans", "Tapered jeans", "Bootcut jeans", "Flared jeans",
  "Wide leg jeans", "Cropped jeans", "Barrel jeans", "Mom jeans", "Relaxed jeans", "Boyfriend jeans", "Baggy jeans",
];
// Dark, clean jeans: one of these cuts AND a dark main colour (the wash).
const SMART_JEANS_CUTS = ["Slim jeans", "Skinny jeans", "Straight leg jeans", "Tapered jeans"];
const DARK_WASHES = ["Dark Blue", "Navy", "Black", "Grey"];
const COATS = ["Wool coat", "Classic trench", "Duffle coat"];
const TAILORED_TROUSERS = ["Tailored trousers", "Wool trousers", "Tailored wide leg trousers"];
const SMART_BOTTOMS = [...TAILORED_TROUSERS, "Smart skirt"];
const FINE_KNITS = ["Fine-knit jumper", "Quarter-zip jumper", "Light cardigan", "Thin turtleneck jumper", "Turtleneck jumper"];
const JUMPERS = [...FINE_KNITS, "Chunky knit jumper", "Thick turtleneck jumper", "Warm cardigan"];
const SKIRTS = ["Mini skirt", "Winter mini skirt", "Floaty maxi skirt", "Fitted maxi skirt", "Smart skirt", "Midi-skirt"];
const DRESSES = [
  "Strappy summer dress", "Summer dress", "Maxi dress", "Buttondown dress", "Shirt dress", "Winter dress",
  "Casual dress", "Work dress", "Cocktail dress", "Evening dress", "Wedding guest dress",
];
const OCCASION_DRESSES = ["Cocktail dress", "Evening dress", "Wedding guest dress"];
const EVENING_PIECES = [...OCCASION_DRESSES, "Party top"];
const DRESSY_TOPS = ["Fancy blouse", "Fancy top", "Corset top"];
const SPORTSWEAR_FABRICS = ["Technical / nylon"];
const SATIN = "Satin / silky";
const SEQUINS = "Sequins / metallic";

// The occasions combinations add once unlocked.
const SMART_CASUAL = ["Elevated everyday", "Smart casual", "Day out", "Brunch / lunch", "City break"];
const SMART_EVENING = ["Smart casual", "Restaurant dinner", "Date night", "Drinks / night out"];
const ELEVATED = ["Elevated everyday", "Day out", "Brunch / lunch", "City break"];

// Each combination: its id (the review page's), the lowest mixing level
// that gets it (1 = everyone) and the occasions it adds. Which pieces make
// it is in services/highLowService.js.
const COMBOS = {
  // Men, or both.
  M1: { title: "Blazer + dark slim jeans", level: 2, occasions: [...SMART_CASUAL, ...SMART_EVENING, "Business casual"] },
  M2: { title: "Blazer + light or relaxed jeans", level: 4, occasions: SMART_CASUAL },
  M3: { title: "Dress shirt + dark slim jeans", level: 2, occasions: [...SMART_CASUAL, ...SMART_EVENING] },
  M4: { title: "Plain t-shirt under a blazer", level: 2, occasions: [...SMART_CASUAL, "Date night"] },
  M4b: { title: "Patterned t-shirt under a blazer", level: 4, occasions: SMART_CASUAL },
  M5: { title: "Hoodie under a blazer (men)", level: 4, occasions: SMART_CASUAL },
  M6: { title: "Hoodie under a wool coat or trench", level: 2, occasions: ELEVATED },
  M7: { title: "Sweatshirt or hoodie over a casual shirt", level: 2, occasions: ELEVATED },
  M9: { title: "Tailored trousers + hoodie or sweatshirt", level: 3, occasions: SMART_CASUAL },
  M10a: { title: "Down jacket with tailoring", level: 1, occasions: [] },
  M10b: { title: "Puffer coat over tailoring", level: 5, occasions: [] },
  M11: { title: "Casual shirt open over a t-shirt", level: 1, occasions: [] },
  M12: { title: "Knit over a dress shirt", level: 1, occasions: ["Business casual", "Smart casual"] },
  // Outer outers (agreed 2026-12-07; the type tables give each pair 70 so
  // the mixing level decides).
  M13: { title: "Hoodie under a fur coat", level: 3, occasions: ELEVATED },
  M14: { title: "Fur coat with jeans", level: 3, occasions: ELEVATED },
  M15: { title: "Wool coat or trench with joggers", level: 4, occasions: ELEVATED },
  M16: { title: "Puffer coat with a mini skirt", level: 3, occasions: [] },
  // Women.
  W1: { title: "Satin skirt or dress + jumper", level: 2, occasions: SMART_CASUAL },
  W2: { title: "Satin skirt or dress + sweatshirt", level: 3, occasions: ELEVATED },
  W3: { title: "Sequins or a party piece in the daytime", level: 3, occasions: ELEVATED },
  W4: { title: "Blazer with plain leggings", level: 4, occasions: ELEVATED },
  W4b: { title: "Blazer with gym leggings", level: 5, occasions: ELEVATED },
  W5: { title: "Blazer with joggers", level: 5, occasions: ELEVATED },
  W6: { title: "Hoodie under a blazer (women)", level: 3, occasions: SMART_CASUAL },
  W6b: { title: "Graphic hoodie under a blazer (women)", level: 5, occasions: ELEVATED },
  W7a: { title: "Tailored trousers or smart skirt + plain t-shirt", level: 2, occasions: SMART_CASUAL },
  W7b: { title: "Tailored trousers or smart skirt + sweatshirt or graphic t-shirt", level: 3, occasions: SMART_CASUAL },
  W8: { title: "Dressy blouse or top + jeans", level: 1, occasions: ["Drinks / night out", "Date night", "Casual dinner", "Elevated everyday"] },
  W9: { title: "Occasion dress + denim jacket or chunky knit", level: 4, occasions: ELEVATED },
  W10: { title: "Leather jacket over a dress", level: 1, occasions: ["Drinks / night out", "Date night", "Gig / concert"] },
  W10b: { title: "Leather jacket over an evening dress", level: 4, occasions: [] },
};

module.exports = {
  FORMALITY_MIXING_LEVELS,
  DEFAULT_FORMALITY_MIXING,
  POSSIBLE_TAGS_FROM,
  BLAZERS,
  TEES,
  DRESS_SHIRT,
  CASUAL_SHIRTS,
  HOODIE,
  JEANS,
  SMART_JEANS_CUTS,
  DARK_WASHES,
  COATS,
  TAILORED_TROUSERS,
  SMART_BOTTOMS,
  FINE_KNITS,
  JUMPERS,
  SKIRTS,
  DRESSES,
  OCCASION_DRESSES,
  EVENING_PIECES,
  DRESSY_TOPS,
  SPORTSWEAR_FABRICS,
  SATIN,
  SEQUINS,
  COMBOS,
};
