// server/services/proportionRules.js
//
// Proportion and fabric rules for automatic outfits, from the length /
// rise / offShoulder / sleeves the photo analysis records on each item
// and its fabric (lists in constants/proportions.js). Pure - no DB access.
//
//  - pairBlock: why two pieces can never be in the same automatic outfit,
//    or null. Pairwise, so matchService prunes on it during the search.
//  - outfitBlock: the same for a finished outfit (one colour + one
//    fabric, colour levels 4-5 only) - adding a piece can fix it, so it's
//    only checked at the end.
//  - pairAdjustments: changes to a pair's score (cropped top + high rise
//    ...), added to the matrix score in outfitScoreService.
//
// A missing value (an item analysed before these fields existed, or a
// field that doesn't apply) never blocks or adjusts anything - except a
// dress with no sleeves answer, which counts as having sleeves, so no top
// goes under it.

const {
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
  PROPORTION_ADJUSTMENTS: ADJ,
} = require("../constants/proportions.js");

const KNIT_LAYER_SET = new Set(KNIT_LAYERS);
const KNIT_FABRIC_SET = new Set(KNIT_FABRICS);
const SKIRT_SET = new Set(SKIRTS);
const WIDE_TROUSER_SET = new Set(WIDE_TROUSERS);
const SLEEVELESS_TYPE_SET = new Set(SLEEVELESS_TYPES);
const DRESS_SET = new Set(DRESSES);
const UNDER_DRESS_TOP_SET = new Set(UNDER_DRESS_TOPS);

const LENGTHED_ROLES = new Set(["top", "outer", "onepiece", "bottom"]);
const SLEEVED_ROLES = new Set(["top", "onepiece"]);

/* -------------------- an item's values -------------------- */

// Where it ends: from the type where the type decides it, else the analysis.
function lengthOf(item) {
  if (!LENGTHED_ROLES.has(item.type)) return null;
  if (TYPE_LENGTH[item.subtype]) return TYPE_LENGTH[item.subtype];
  return item.type !== "bottom" && LENGTHS.includes(item.length) ? item.length : null;
}

const lengthRank = (item) => LENGTHS.indexOf(lengthOf(item)); // -1 = not known
const riseOf = (item) => (item.type === "bottom" && RISES.includes(item.rise) ? item.rise : null);
const isOffShoulder = (item) => SLEEVED_ROLES.has(item.type) && item.offShoulder === true;
// Sleeveless / Regular / Big, or null when not known.
function sleevesOf(item) {
  if (!SLEEVED_ROLES.has(item.type)) return null;
  if (SLEEVELESS_TYPE_SET.has(item.subtype)) return "Sleeveless";
  return SLEEVES.includes(item.sleeves) ? item.sleeves : null;
}

const hasBigSleeves = (item) => sleevesOf(item) === "Big";
const isKnitTop = (item) =>
  item.type === "top" && (KNIT_FABRIC_SET.has(item.fabric) || KNIT_LAYER_SET.has(item.subtype));

const isCropped = (item) => lengthOf(item) === "Cropped";
const isLongTop = (item) => item.type === "top" && ["Thigh", "Knee"].includes(lengthOf(item));
const isCalfOrAnkle = (item) => ["Calf", "Ankle"].includes(lengthOf(item));
const isCroppedOuter = (item) =>
  item.type === "outer" && (isCropped(item) || ["Cropped jacket", "Bolero"].includes(item.subtype));
const isLongOuter = (item) => item.type === "outer" && ["Knee", "Calf", "Ankle"].includes(lengthOf(item));

// [inner, over] when the two are layered and the order is known, else null.
function layerOrder(a, b) {
  if (a.type === "top" && b.type === "outer") return [a, b];
  if (a.type === "outer" && b.type === "top") return [b, a];

  const ranks = a.type === "top" && b.type === "top" ? TOP_LAYER_RANK
    : a.type === "outer" && b.type === "outer" ? OUTER_LAYER_RANK
    : null;
  if (!ranks) return null;

  const ra = ranks[a.subtype];
  const rb = ranks[b.subtype];
  if (!ra || !rb || ra === rb) return null;
  return ra < rb ? [a, b] : [b, a];
}

/* -------------------- blocks -------------------- */

// `piece` is off the shoulder and `other` would go over it: any outerwear,
// or a top at the same or a higher layer.
function coversOffShoulder(piece, other) {
  if (!isOffShoulder(piece)) return false;
  if (other.type === "outer") return true;
  return other.type === "top" && piece.type === "top" &&
    (TOP_LAYER_RANK[other.subtype] || 0) >= (TOP_LAYER_RANK[piece.subtype] || 0);
}

// Why `a` and `b` can never be in the same automatic outfit, or null.
function pairBlock(a, b) {
  if (coversOffShoulder(a, b) || coversOffShoulder(b, a)) {
    return "off the shoulder, with something over it";
  }

  if ((hasBigSleeves(a) && KNIT_LAYER_SET.has(b.subtype)) || (hasBigSleeves(b) && KNIT_LAYER_SET.has(a.subtype))) {
    return "big sleeves under a cardigan or jumper";
  }

  const dress = [a, b].find((item) => item.type === "onepiece" && DRESS_SET.has(item.subtype));
  const under = [a, b].find((item) => item.type === "top" && UNDER_DRESS_TOP_SET.has(item.subtype));
  if (dress && under && sleevesOf(dress) !== "Sleeveless") {
    return "a top under a dress with sleeves";
  }

  const order = layerOrder(a, b);
  if (order) {
    const [inner, over] = order;
    const ri = lengthRank(inner);
    const ro = lengthRank(over);
    if (ri >= 0 && ro >= 0 && ri > ro) return "the layer underneath is longer than the one over it";
  }

  const outer = a.type === "outer" ? a : b.type === "outer" ? b : null;
  const lower = [a, b].find((item) => item.type === "bottom" || item.type === "onepiece");
  if (outer && lower && ["Knee", "Calf"].includes(lengthOf(outer)) && lengthOf(lower) === "Ankle") {
    return "a mid-length coat with a long skirt or dress";
  }

  if ((a.fabric === "Velvet" && isKnitTop(b)) || (b.fabric === "Velvet" && isKnitTop(a))) {
    return "velvet with a knit top";
  }

  return null;
}

// Why a finished outfit can't be an automatic one, or null: one colour and
// one fabric all over (2+ pieces, every fabric known) - only for users at
// colour level ONE_COLOUR_FABRIC_BLOCK_FROM_LEVEL or above. With no level
// given, it applies.
function outfitBlock(items, colourLevel = null) {
  if (colourLevel != null && colourLevel < ONE_COLOUR_FABRIC_BLOCK_FROM_LEVEL) return null;
  if (items.length < 2) return null;

  const colours = new Set(items.flatMap((item) => item.colors || []));
  const fabrics = items.map((item) => item.fabric);

  if (colours.size === 1 && fabrics.every(Boolean) && new Set(fabrics).size === 1) {
    return "one colour and one fabric";
  }

  return null;
}

/* -------------------- pair score changes -------------------- */

// [{ amount, why }] for one pair - empty when nothing applies.
function pairAdjustments(a, b) {
  if (a.type === b.type) return [];

  const pick = (type) => (a.type === type ? a : b.type === type ? b : null);
  const top = pick("top");
  const bottom = pick("bottom");
  const outer = pick("outer");
  const onepiece = pick("onepiece");
  const notes = [];

  if (top && bottom) {
    const rise = riseOf(bottom);
    const skirt = SKIRT_SET.has(bottom.subtype);

    if (isCropped(top) && rise === "High") notes.push({ amount: ADJ.croppedTopHighRise, why: "cropped top + high rise" });
    if (isCropped(top) && rise === "Low") notes.push({ amount: ADJ.croppedTopLowRise, why: "cropped top + low rise" });
    if (isLongTop(top) && !skirt && (rise === "Low" || rise === "Mid")) {
      notes.push({ amount: ADJ.longTopLowOrMidRiseTrousers, why: "long top + low/mid rise trousers" });
    }
    if (isCropped(top) && skirt && isCalfOrAnkle(bottom)) notes.push({ amount: ADJ.croppedTopLongSkirt, why: "cropped top + midi/maxi skirt" });
    if (isLongTop(top) && skirt && isCalfOrAnkle(bottom)) notes.push({ amount: ADJ.longTopLongSkirt, why: "long top + midi/maxi skirt" });
  }

  if (outer) {
    const lower = bottom || onepiece;
    if (lower && isCroppedOuter(outer) && (isCalfOrAnkle(lower) || WIDE_TROUSER_SET.has(lower.subtype))) {
      notes.push({ amount: ADJ.croppedJacketWideOrLong, why: "cropped jacket + wide trousers or midi/maxi" });
    }
    if (top && isLongOuter(outer) && isCropped(top)) notes.push({ amount: ADJ.longCoatCroppedTop, why: "long coat over a cropped top" });
  }

  return notes;
}

const pairAdjustmentTotal = (a, b) => pairAdjustments(a, b).reduce((sum, { amount }) => sum + amount, 0);

module.exports = {
  lengthOf,
  sleevesOf,
  layerOrder,
  pairBlock,
  outfitBlock,
  pairAdjustments,
  pairAdjustmentTotal,
};
