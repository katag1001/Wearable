// server/constants/formality.js
//
// How formal a piece is, worked out from what the photo analysis already
// gives (services/formalityService.js) - never asked of Gemini.
//
// Every piece gets a score from 0 to 100%. The subtype sets the starting
// score, then fabric, pattern, colour, occasion tags and (for jeans) the
// wash move it up or down in percentage points. The score then falls into
// one of ten 10-point levels:
//
//   1   0-9    Lounge            sweatpants, leggings, fleeces, flipflops
//   2   10-19  Relaxed           hoodies, skater shorts, walking boots
//   3   20-29  Casual            tees, cargo pants, light-wash jeans, puffers
//   4   30-39  Everyday          long-sleeve tees, chunky knits, casual dresses
//   5   40-49  Smart casual      polos, chinos, quarter-zips, dark jeans
//   6   50-59  Polished          fine knits, midi skirts, turtlenecks, ankle boots
//   7   60-69  Smart             crisp shirts, smart skirts, trench, loafers
//   8   70-79  Sharp             blazers, tailored trousers, fancy blouses, heels
//   9   80-89  Dressy            party tops, wedding guest and cocktail dresses
//   10  90-100 Evening           evening dresses, sequins on dressy pieces

const MIN_SCORE = 0;
const MAX_SCORE = 100;
const LEVEL_SIZE = 10;

const FORMALITY_LEVELS = {
  1: "Lounge",
  2: "Relaxed",
  3: "Casual",
  4: "Everyday",
  5: "Smart casual",
  6: "Polished",
  7: "Smart",
  8: "Sharp",
  9: "Dressy",
  10: "Evening",
};

// The starting score for every subtype, clothing and footwear, all genders.
// Jeans start from their cut; their wash is added below.
const SUBTYPE_FORMALITY = {
  // Tops
  "Hoodie/sweatshirt": 10,
  "Chunky knit jumper": 35,
  "Thick turtleneck jumper": 45,
  "Thin turtleneck jumper": 55,
  "Turtleneck jumper": 52,
  "Warm cardigan": 35,
  "Fine-knit jumper": 50,
  "Quarter-zip jumper": 45,
  "Light cardigan": 48,
  "Buttondown shirt": 65,
  "Denim shirt": 32,
  "Oversized shirt": 35,
  "Linen shirt": 45,
  "Short-sleeve buttondown": 35,
  "Corduroy shirt": 40,
  "Floaty blouse": 50,
  "Peasant/boho blouse": 38,
  "Fancy blouse": 70,
  "Fancy top": 70,
  "Party top": 82,
  "Waistcoat": 65,
  "Short turtleneck": 48,
  "Long turtleneck": 50,
  "Turtleneck t-shirt": 45,
  "Bodysuit": 45,
  "Short t-shirt": 28,
  "Polo shirt": 45,
  "Long-sleeve t-shirt": 30,
  "3/4 sleeve top": 35,
  "Vest": 22,
  "Knit vest/tank": 42,
  "Halter/strappy top": 32,
  "Tube top": 30,
  "Croptop": 25,
  "Off-the-shoulder top": 35,
  "Tunic": 32,

  // Skirts
  "Mini skirt": 32,
  "Winter mini skirt": 38,
  "Floaty maxi skirt": 38,
  "Fitted maxi skirt": 52,
  "Smart skirt": 68,
  "Midi-skirt": 50,

  // Jeans, by cut: slim and straight are the smartest, baggy the least
  "Slim jeans": 38,
  "Skinny jeans": 35,
  "Straight leg jeans": 36,
  "Tapered jeans": 36,
  "Bootcut jeans": 33,
  "Flared jeans": 33,
  "Wide leg jeans": 33,
  "Cropped jeans": 30,
  "Barrel jeans": 30,
  "Mom jeans": 29,
  "Relaxed jeans": 28,
  "Boyfriend jeans": 28,
  "Baggy jeans": 27,

  // Trousers and shorts
  "Cropped trousers": 50,
  "Leather trousers": 55,
  "Floaty trousers": 48,
  "Tailored wide leg trousers": 68,
  "Flared trousers": 52,
  "Tailored trousers": 70,
  "Wool trousers": 68,
  "Chinos": 48,
  "Cargo pants": 25,
  "Linen pants": 38,
  "Leggings": 10,
  "Sweatpants": 8,
  "Ski/snow pants": 8,
  "Fancy Shorts": 50,
  "Casual shorts": 25,
  "Shorts": 25,
  "Denim shorts": 22,
  "Linen shorts": 30,
  "Cargo shorts": 20,
  "Skater shorts": 12,

  // One-pieces
  "Jumpsuit": 55,
  "Playsuit": 35,
  "Romper": 32,
  "Overalls": 22,
  "Strappy summer dress": 32,
  "Summer dress": 35,
  "Casual dress": 32,
  "Maxi dress": 48,
  "Buttondown dress": 50,
  "Shirt dress": 50,
  "Winter dress": 52,
  "Work dress": 68,
  "Wedding guest dress": 85,
  "Cocktail dress": 88,
  "Evening dress": 95,

  // Outerwear
  "Fleece": 10,
  "Puffer coat": 25,
  "Parka": 25,
  "Lightweight down jacket": 28,
  "Denim jacket": 28,
  "Poncho": 30,
  "Rain coat": 30,
  "Bomber": 30,
  "Gilet": 30,
  "Shacket": 35,
  "Leather jacket": 40,
  "Duffle coat": 50,
  "Knit coat": 50,
  "Spring coat": 52,
  "Cropped jacket": 52,
  "Long leather coat": 58,
  "Classic trench": 66,
  "Wool coat": 68,
  "Longline blazer": 70,
  "Fur coat": 70,
  "Bolero": 70,
  "Tailored blazer": 72,

  // Footwear
  "Flipflops": 5,
  "Snow boots": 12,
  "Walking boots": 15,
  "Casual trainers": 28,
  "Sandals": 30,
  "Smart trainers": 45,
  "Ankle boots": 50,
  "Boots": 50,
  "Ballerinas": 52,
  "Knee-high boots": 55,
  "Loafers": 65,
  "Heeled boots": 66,
  "Heeled sandals": 70,
  "Heels": 75,
  "Formal shoes": 88,
};

// Where each fabric naturally sits. A fabric pulls the piece 40% of the way
// from its starting score towards this, by 20 points at most - so a fabric
// that's normal for the piece (jersey on a t-shirt, denim on jeans) barely
// moves it, and an unusual one (satin on a midi skirt, denim on a blazer)
// does. Cotton / plain woven and "Not sure" say nothing.
const FABRIC_FORMALITY = {
  "Sequins / metallic": 92,
  "Satin / silky": 82,
  "Velvet": 75,
  "Wool / felted": 65,
  "Tweed / boucle": 60,
  "Leather / faux leather": 55,
  "Suede": 55,
  "Faux fur": 55,
  "Fine knit": 52,
  "Linen": 42,
  "Broderie / eyelet": 42,
  "Corduroy": 42,
  "Seersucker": 40,
  "Chunky knit": 35,
  "Denim": 32,
  "Crochet / open knit": 32,
  "Jersey": 30,
  "Technical / nylon": 20,
  "Shearling / fleece": 18,
};

const FABRIC_PULL = 0.4;
const MAX_FABRIC_CHANGE = 20;

// Classic, traditional patterns (stripes and checks from tailoring, argyle)
// make a piece dressier; loud or playful ones make it more casual. Dots,
// florals, animal prints, lace and embroidery change nothing. Old pattern
// names are read through LEGACY_PATTERNS (constants/patternRules.js) first.
const PATTERN_FORMALITY = {
  "Pin stripe": 8,
  "Check": 8,
  "Plaid": 8,
  "Argyle": 8,
  "Houndstooth": 8,
  "Bold stripe": -8,
  "Bold dot": -8,
  "Folk print": -8,
  "Geometric": -8,
  "Camo": -15,
  "Tie dye": -15,
  "Graphic/slogan": -15,
};

// Colour, kept small, and bright colours never count as casual (that would
// work against people who love colour):
//  - every colour a dark neutral → +4
//  - 3+ colours on a piece whose pattern didn't already count → -4
const DARK_NEUTRALS = ["Black", "Navy", "Grey", "Dark Blue", "Brown", "Burgundy", "Forest Green", "Dark Red"];
const DARK_NEUTRAL_CHANGE = 4;
const MANY_COLOURS = 3;
const MANY_COLOURS_CHANGE = -4;

// Pattern and colour both describe the surface, so together they move a
// piece 10 points at most (checked, dark tailored trousers aren't evening
// wear).
const MAX_SURFACE_CHANGE = 10;

// Only the subtype, fabric and occasion tags can make a piece evening wear:
// if they don't reach this, pattern, colour and wash stop just under it.
const EVENING_SCORE = 80;

// Jeans: the wash, from the main colour, replaces the colour rule above.
// Gemini answers Light Blue for a light wash and Dark Blue for mid and
// dark washes. Any other colour (red, green...) changes nothing.
const JEANS = [
  "Slim jeans", "Skinny jeans", "Straight leg jeans", "Tapered jeans", "Bootcut jeans",
  "Flared jeans", "Wide leg jeans", "Cropped jeans", "Barrel jeans", "Mom jeans",
  "Relaxed jeans", "Boyfriend jeans", "Baggy jeans",
];

const JEANS_WASH = {
  "Black": 12,
  "Navy": 10,
  "Dark Blue": 10,
  "Grey": 5,
  "White": 4,
  "Cream": 4,
  "Light Blue": -6,
};

// How formal each occasion tag is, as a score. Gemini ticks many occasions
// per piece, so only the dressiest one ticked counts:
//  - 35+ points above the starting score → +8 (a hoodie that's good for
//    "Elevated everyday" is a smart one)
//  - 10+ points below it → -8 (a "blazer" only good for errands)
const OCCASION_FORMALITY = {
  "Lounge / home": 10,
  "Gym / sport": 10,
  "Beach / pool": 10,
  "Outdoor / hiking": 10,
  "Comfy casual": 30,
  "Errands": 30,
  "Work from home": 30,
  "Travel day": 30,
  "Festival": 30,
  "Gig / concert": 30,
  "Day out": 30,
  "City break": 30,
  "Elevated everyday": 50,
  "Smart casual": 50,
  "Brunch / lunch": 50,
  "Casual dinner": 50,
  "Business casual": 70,
  "Formal office": 70,
  "Restaurant dinner": 70,
  "Date night": 70,
  "Drinks / night out": 70,
  "Garden party / daytime event": 70,
  "Party": 70,
  "Festive party": 70,
  "Cocktail party": 90,
  "Wedding guest": 90,
  "Formal / black tie": 90,
};

const OCCASION_UP_GAP = 35;
const OCCASION_DOWN_GAP = 10;
const OCCASION_CHANGE = 8;

module.exports = {
  MIN_SCORE,
  MAX_SCORE,
  LEVEL_SIZE,
  FORMALITY_LEVELS,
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
};
