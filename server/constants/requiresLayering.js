// server/constants/requiresLayering.js
//
// Hardcoded single-item rules. Like the role rules in compatibilityRules.js,
// these are never changed by user behaviour.
//
// REQUIRES_LAYERING - tops/outers that can never be the only item in their
// role. They always need a second item of the same role (e.g. Warm cardigan
// needs a t-shirt or similar underneath), so they only appear in shapes
// with 2 tops (or 2 outers).
//
// REQUIRES_TOP - onepieces that must always be worn with a top (e.g.
// Overalls), so they only appear in the onepiece + top shapes.
//
// REQUIRES_OUTER - items that must always be worn with an outer (e.g.
// Ski/snow pants), so they only appear in shapes with an outer.
//
// REQUIRES_SHIRT_WITH_TROUSERS - tops that can't be worn with full-length
// bottoms (anything but SHORTS) unless one of SHIRTS is in the outfit too
// (e.g. a man's vest: fine with shorts, with trousers only under a shirt).
// Checked on the finished outfit only - adding a shirt can fix it, so it
// can't prune a partial one.

const REQUIRES_LAYERING = {
  man: ["Warm cardigan", "Chunky knit jumper", "Waistcoat"],
  woman: ["Warm cardigan", "Chunky knit jumper", "Thick turtleneck jumper"],
  unisex: ["Warm cardigan", "Chunky knit jumper", "Thick turtleneck jumper"],
};

const REQUIRES_TOP = {
  man: ["Overalls"],
  woman: ["Overalls"],
  unisex: ["Overalls"],
};

const REQUIRES_OUTER = {
  man: ["Ski/snow pants"],
  woman: ["Ski/snow pants"],
  unisex: ["Ski/snow pants"],
};

const REQUIRES_SHIRT_WITH_TROUSERS = {
  man: ["Vest"],
  woman: [],
  unisex: [],
};

const SHIRTS = [
  "Buttondown shirt", "Dress shirt", "Oversized shirt", "Linen shirt", "Denim shirt",
  "Short-sleeve buttondown", "Corduroy shirt",
];

const SHORTS = [
  "Shorts", "Casual shorts", "Denim shorts", "Linen shorts", "Cargo shorts",
  "Skater shorts", "Fancy Shorts",
];

function getRequiresLayeringSet(gender) {
  return new Set(REQUIRES_LAYERING[gender] || []);
}

function getRequiresTopSet(gender) {
  return new Set(REQUIRES_TOP[gender] || []);
}

function getRequiresOuterSet(gender) {
  return new Set(REQUIRES_OUTER[gender] || []);
}

// All the rule sets for one gender, in the shape matrixService expects.
function getLayeringRules(gender) {
  return {
    requiresLayeringSet: getRequiresLayeringSet(gender),
    requiresTopSet: getRequiresTopSet(gender),
    requiresOuterSet: getRequiresOuterSet(gender),
    requiresShirtWithTrousersSet: new Set(REQUIRES_SHIRT_WITH_TROUSERS[gender] || []),
  };
}

module.exports = {
  REQUIRES_LAYERING,
  REQUIRES_TOP,
  REQUIRES_OUTER,
  REQUIRES_SHIRT_WITH_TROUSERS,
  SHIRTS,
  SHORTS,
  getRequiresLayeringSet,
  getRequiresTopSet,
  getRequiresOuterSet,
  getLayeringRules,
};
