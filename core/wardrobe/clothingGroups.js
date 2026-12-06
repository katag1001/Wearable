// core/wardrobe/clothingGroups.js
//
// The one row of clothing groups the user browses by, in the Wardrobe
// and Build outfit (and the Plan tab's Build your own), in place of the
// type and subtype rows. Only for browsing: every item keeps its type and
// subtype (shared/subtypesByGender.json), and matching, scoring, analysis
// and the item form still use those.
//
// A group is a set of subtypes (subtype names never repeat across types,
// so the subtypes alone say which items are in it - a men's waistcoat,
// stored as a top, sits under Jackets). One-pieces is the whole type.
// Every group always shows; one with nothing in it just shows nothing.
// Pure.

const SHIRTS = [
  "Buttondown shirt", "Dress shirt", "Oversized shirt", "Linen shirt",
  "Short-sleeve buttondown", "Corduroy shirt", "Denim shirt",
  "Floaty blouse", "Peasant/boho blouse", "Fancy blouse",
];

const TOPS = [
  "Short t-shirt", "Long-sleeve t-shirt", "Polo shirt", "Turtleneck t-shirt",
  "Short turtleneck", "Long turtleneck", "3/4 sleeve top", "Vest",
  "Knit vest/tank", "Halter/strappy top", "Tube top", "Corset top", "Croptop",
  "Off-the-shoulder top", "Bodysuit", "Tunic", "Fancy top", "Party top",
];

const JUMPERS = [
  "Hoodie/sweatshirt", "Chunky knit jumper", "Fine-knit jumper",
  "Quarter-zip jumper", "Turtleneck jumper", "Thick turtleneck jumper",
  "Thin turtleneck jumper", "Warm cardigan", "Light cardigan",
];

const TROUSERS = [
  "Slim jeans", "Straight leg jeans", "Tapered jeans", "Relaxed jeans",
  "Bootcut jeans", "Cropped jeans", "Flared jeans", "Barrel jeans",
  "Wide leg jeans", "Baggy jeans", "Skinny jeans", "Mom jeans",
  "Boyfriend jeans", "Leather trousers", "Tailored trousers", "Wool trousers",
  "Cropped trousers", "Floaty trousers", "Tailored wide leg trousers",
  "Flared trousers", "Cargo pants", "Linen pants", "Chinos", "Leggings",
  "Sweatpants", "Ski/snow pants",
];

const SHORTS = [
  "Shorts", "Denim shorts", "Linen shorts", "Cargo shorts", "Skater shorts",
  "Fancy Shorts", "Casual shorts",
];

const SKIRTS = [
  "Mini skirt", "Winter mini skirt", "Floaty maxi skirt", "Fitted maxi skirt",
  "Smart skirt", "Midi-skirt",
];

const JACKETS = [
  "Tailored blazer", "Longline blazer", "Cropped jacket", "Denim jacket",
  "Leather jacket", "Lightweight down jacket", "Bomber", "Shacket", "Fleece",
  "Bolero", "Gilet",
];

const COATS = [
  "Duffle coat", "Rain coat", "Classic trench", "Long leather coat",
  "Fur coat", "Puffer coat", "Wool coat", "Spring coat", "Knit coat",
  "Parka", "Poncho",
];

// Waistcoats: Jackets for men, Tops for everyone else.
const WAISTCOAT = "Waistcoat";

/*
 * The groups for a gender ("man", "woman", "unisex"), in order:
 * [{ key, label, subtypes }] - `subtypes` null for a whole type (`type`).
 * Skirts only for women and unisex.
 */
export const clothingGroupsFor = (gender = "unisex") => {
  const isMan = gender === "man";

  return [
    { key: "shirts", label: isMan ? "Shirts" : "Shirts & blouses", subtypes: SHIRTS },
    { key: "tops", label: "Tops", subtypes: isMan ? TOPS : [...TOPS, WAISTCOAT] },
    { key: "jumpers", label: "Jumpers & cardigans", subtypes: JUMPERS },
    { key: "trousers", label: "Trousers", subtypes: TROUSERS },
    { key: "shorts", label: "Shorts", subtypes: SHORTS },
    ...(isMan ? [] : [{ key: "skirts", label: "Skirts", subtypes: SKIRTS }]),
    { key: "onepieces", label: "One-pieces", type: "onepiece", subtypes: null },
    { key: "jackets", label: "Jackets", subtypes: isMan ? [...JACKETS, WAISTCOAT] : JACKETS },
    { key: "coats", label: "Coats", subtypes: COATS },
  ];
};

// The group with this key for the gender, or null.
export const clothingGroup = (key, gender) =>
  clothingGroupsFor(gender).find((group) => group.key === key) ?? null;

// Whether an item ({ type, subtype }) is in the group.
export const isInGroup = (item, group) =>
  group.subtypes ? group.subtypes.includes(item.subtype) : item.type === group.type;
