// server/services/highLowService.js
//
// High-low (formality) mixing for AUTOMATIC outfits - the never-rules, the
// high-low combinations and the mixing level that unlocks them. Lists and
// levels: constants/highLow.js. Pure: no DB access. Outfits people build
// themselves are never checked.
//
// Every rule depends only on which pieces are in the outfit, so adding a
// piece can only add a never-reason or a combination: a partial outfit that
// fails can be dropped straight away (matchService.isStillViable).

const {
  FORMALITY_MIXING_LEVELS,
  DEFAULT_FORMALITY_MIXING,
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
} = require("../constants/highLow.js");

const WOMAN = "woman";

// A saved Preferences.formalityMixing as a level 1-5 (the default for
// anything else).
function resolveFormalityMixing(level) {
  const value = Number(level);

  return FORMALITY_MIXING_LEVELS.includes(value) ? value : DEFAULT_FORMALITY_MIXING;
}

const isOne = (list) => (item) => list.includes(item.subtype);
const isPlain = (item) => !item.pattern || item.pattern === "Plain";
const isHoodie = (item) => item.subtype === HOODIE;
const isGraphic = (item) => item.pattern === "Graphic/slogan";
const isTee = isOne(TEES);
const isDarkSmartJeans = (item) =>
  SMART_JEANS_CUTS.includes(item.subtype) && DARK_WASHES.includes((item.colors || [])[0]);
const isOtherJeans = (item) => JEANS.includes(item.subtype) && !isDarkSmartJeans(item);
const isGymLeggings = (item) =>
  item.subtype === "Leggings" && (SPORTSWEAR_FABRICS.includes(item.fabric) || !isPlain(item));
const isSportBottom = (item) => item.subtype === "Sweatpants" || isGymLeggings(item);
const isSatinSkirtOrDress = (item) => [...SKIRTS, ...DRESSES].includes(item.subtype) && item.fabric === SATIN;

// { never: [reasons], combos: [ids] } for these items. `gender` picks the
// men's or women's version of a rule ("unisex" follows the men's).
function evaluateHighLow(items, gender) {
  const has = (test) => items.some(test);
  const never = [];
  const combos = [];
  const women = gender === WOMAN;

  const blazer = has(isOne(BLAZERS));
  const tee = has(isTee);
  const plainTee = has((item) => isTee(item) && isPlain(item));
  const dressShirt = has(isOne([DRESS_SHIRT]));
  const casualShirt = has(isOne(CASUAL_SHIRTS));
  const hoodie = has(isHoodie);
  const graphicHoodie = has((item) => isHoodie(item) && isGraphic(item));
  const tailoring = blazer || dressShirt || has(isOne(TAILORED_TROUSERS));

  // Never, whatever the preference.
  if (dressShirt && tee) never.push("a dress shirt with a t-shirt");
  if (blazer && (dressShirt || casualShirt) && tee) never.push("a shirt and a t-shirt under a blazer");
  if (hoodie && has(isOne(["Fleece"]))) never.push("a hoodie with a fleece");
  if (dressShirt && has(isSportBottom)) never.push("a dress shirt with sportswear");
  if ((has(isOne(EVENING_PIECES)) || has((item) => item.fabric === SEQUINS)) && (has(isSportBottom) || has(isOne(["Fleece"])))) {
    never.push("evening wear with sportswear");
  }
  if (dressShirt && hoodie) never.push("a hoodie or sweatshirt with a dress shirt");
  if (dressShirt && has(isOtherJeans)) never.push("a dress shirt with light or relaxed jeans");
  if (!women && blazer && graphicHoodie) never.push("a graphic hoodie under a blazer");
  if (!women && blazer && has(isOne(["Sweatpants"]))) never.push("joggers with a blazer");
  if (women && has(isOne(["Puffer coat"])) && has(isOne(OCCASION_DRESSES))) never.push("a puffer coat over an occasion dress");
  if (women && has(isOne(DRESSY_TOPS)) && has(isOne(["Leggings", "Sweatpants"]))) never.push("a dressy top with leggings or joggers");

  // High-low combinations.
  if (blazer && has(isDarkSmartJeans)) combos.push("M1");
  if (blazer && has(isOtherJeans)) combos.push("M2");
  if (dressShirt && has(isDarkSmartJeans)) combos.push("M3");
  if (blazer && plainTee) combos.push("M4");
  if (blazer && has((item) => isTee(item) && !isPlain(item))) combos.push("M4b");
  if (blazer && hoodie) combos.push(women ? (graphicHoodie ? "W6b" : "W6") : "M5");
  if (hoodie && has(isOne(COATS))) combos.push("M6");
  if (hoodie && casualShirt) combos.push("M7");
  if (hoodie && has(isOne(TAILORED_TROUSERS))) combos.push("M9");
  if (tailoring && has(isOne(["Lightweight down jacket"]))) combos.push("M10a");
  if (tailoring && has(isOne(["Puffer coat"]))) combos.push("M10b");
  if (casualShirt && tee) combos.push("M11");
  if (dressShirt && has(isOne(FINE_KNITS))) combos.push("M12");
  if (hoodie && has(isOne(["Fur coat"]))) combos.push("M13");
  if (has(isOne(["Fur coat"])) && has(isOne(JEANS))) combos.push("M14");
  if (has(isOne(["Wool coat", "Classic trench"])) && has(isOne(["Sweatpants"]))) combos.push("M15");
  if (has(isOne(["Puffer coat"])) && has(isOne(["Mini skirt", "Winter mini skirt"]))) combos.push("M16");

  if (women) {
    const satin = has(isSatinSkirtOrDress);
    const sequins = has((item) => item.fabric === SEQUINS) || has(isOne(["Party top"]));

    if (satin && has(isOne(JUMPERS))) combos.push("W1");
    if (satin && hoodie) combos.push("W2");
    if (sequins && (has(isOne(JEANS)) || has(isOne(JUMPERS)) || plainTee)) combos.push("W3");
    if (blazer && has(isOne(["Leggings"]))) combos.push(has(isGymLeggings) ? "W4b" : "W4");
    if (blazer && has(isOne(["Sweatpants"]))) combos.push("W5");
    if (has(isOne(SMART_BOTTOMS)) && plainTee) combos.push("W7a");
    if (has(isOne(SMART_BOTTOMS)) && (hoodie || has((item) => isTee(item) && isGraphic(item)))) combos.push("W7b");
    if (has(isOne(DRESSY_TOPS)) && has(isOne(JEANS))) combos.push("W8");
    if (has(isOne(OCCASION_DRESSES)) && has(isOne(["Denim jacket", "Chunky knit jumper", "Warm cardigan"]))) combos.push("W9");
    if (has(isOne(["Leather jacket"])) && has(isOne(DRESSES))) {
      combos.push(has(isOne(["Evening dress"])) ? "W10b" : "W10");
    }
  }

  return { never, combos };
}

// The lowest mixing level these items need (1 = everyone), or null when a
// never-rule blocks them.
function mixingNeeded(items, gender) {
  const { never, combos } = evaluateHighLow(items, gender);

  if (never.length) return null;

  return Math.max(1, ...combos.map((id) => COMBOS[id].level));
}

// Whether an automatic outfit with these items can be made at `mixing`.
function passesHighLow(items, gender, mixing = DEFAULT_FORMALITY_MIXING) {
  const needed = mixingNeeded(items, gender);

  return needed !== null && needed <= resolveFormalityMixing(mixing);
}

// The occasions the combinations unlocked at `mixing` add to an outfit.
function highLowOccasions(items, gender, mixing = DEFAULT_FORMALITY_MIXING) {
  const level = resolveFormalityMixing(mixing);
  const { never, combos } = evaluateHighLow(items, gender);

  if (never.length) return [];

  return [...new Set(combos.filter((id) => COMBOS[id].level <= level).flatMap((id) => COMBOS[id].occasions))];
}

module.exports = {
  resolveFormalityMixing,
  evaluateHighLow,
  mixingNeeded,
  passesHighLow,
  highLowOccasions,
};
