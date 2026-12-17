// server/constants/outfitLabelCodes.js
//
// OUTFIT-STORAGE (context/outfit-storage-plan.md, 2026-12-17): an outfit
// (Match / PendingMatch) stores its tags, colours and patterns as numbers -
// a name's code is its place in the list below. The schema turns names into
// codes on the way in and back into names on the way out
// (utils/outfitLabels.js), so the rest of the code only ever sees names.
//
// APPEND ONLY. Never reorder, remove or reuse a place: saved outfits would
// change meaning. A new tag / colour / pattern goes on the END of its list;
// a renamed one keeps its place (just change the text). specs/
// outfitLabelCodes.spec.js fails when a name in shared/occasionTags.json,
// shared/colors.json or constants/patternRules.js has no code here.

const TAG_CODES = [
  "Comfy casual", // 0
  "Elevated everyday",
  "Smart casual",
  "Errands",
  "Work from home",
  "Business casual", // 5
  "Formal office",
  "Brunch / lunch",
  "Day out",
  "Garden party / daytime event",
  "Casual dinner", // 10
  "Restaurant dinner",
  "Date night",
  "Drinks / night out",
  "Gig / concert",
  "Party", // 15
  "Cocktail party",
  "Festive party",
  "Wedding guest",
  "Formal / black tie",
  "Travel day", // 20
  "City break",
  "Beach / pool",
  "Festival",
  "Gym / sport",
  "Outdoor / hiking", // 25
  "Lounge / home",
];

const COLOUR_CODES = [
  "White", // 0
  "Cream",
  "Silver",
  "Grey",
  "Black",
  "Tan", // 5
  "Camel",
  "Gold",
  "Copper",
  "Brown",
  "Peach", // 10
  "Orange",
  "Butter Yellow",
  "Bright Yellow",
  "Lime Green",
  "Green", // 15
  "Olive Green",
  "Forest Green",
  "Turquoise",
  "Teal",
  "Light Blue", // 20
  "Bright Blue",
  "Dark Blue",
  "Navy",
  "Lilac",
  "Purple", // 25
  "Baby Pink",
  "Bright Pink",
  "Fuchsia",
  "Bright Red",
  "Dark Red", // 30
  "Burgundy",
];

const PATTERN_CODES = [
  "Plain", // 0
  "Pin stripe",
  "Bold stripe",
  "Small dot",
  "Bold dot",
  "Check", // 5
  "Houndstooth",
  "Plaid",
  "Argyle",
  "Small floral",
  "Bold floral", // 10
  "Leopard",
  "Tiger",
  "Zebra",
  "Cow",
  "Giraffe", // 15
  "Fawn",
  "Snake",
  "Folk print",
  "Geometric",
  "Camo", // 20
  "Tie dye",
  "Graphic/slogan",
  "Embroidered",
  "Lace/broderie",
  "Simple", // 25
];

module.exports = { TAG_CODES, COLOUR_CODES, PATTERN_CODES };
