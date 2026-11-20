// server/services/textureScoreService.js
//
// The texture score (0-100) of an automatic outfit: outfits look better
// when they mix materials. From every piece's fabric (shorts, dresses and
// outerwear included - footwear isn't part of an outfit's score), with the
// scores and fabric groups in constants/proportions.js:
//
//   a great pair (wool with denim, suede with cotton...)   greatPair
//   two or more fabrics that look different                 different
//   two or more fabrics, but they look alike                lookAlike
//   one fabric throughout                                   oneFabric
//   fewer than two pieces with a known fabric               unknown
//
// A single piece has no texture score (null). Pure - no DB access.

const { TEXTURE_SCORES, LOOK_ALIKE_FABRICS, GREAT_FABRIC_PAIRS } = require("../constants/proportions.js");

const lookAlike = (f, g) => LOOK_ALIKE_FABRICS.some((group) => group.includes(f) && group.includes(g));

const pairsOf = (list) => list.flatMap((f, i) => list.slice(i + 1).map((g) => [f, g]));

// { score, why } for the outfit, or null for a single piece.
function computeTextureScore(items) {
  if (items.length < 2) return null;

  const known = items.map((item) => item.fabric).filter(Boolean);
  const fabrics = [...new Set(known)];

  if (known.length < 2) return { score: TEXTURE_SCORES.unknown, why: "fabric not known" };
  if (fabrics.length === 1) return { score: TEXTURE_SCORES.oneFabric, why: `one fabric (${fabrics[0]})` };

  const great = GREAT_FABRIC_PAIRS.find(
    ({ a, b }) => fabrics.some((f) => a.includes(f)) && fabrics.some((f) => b.includes(f))
  );
  if (great) return { score: TEXTURE_SCORES.greatPair, why: `great pair: ${great.label}` };

  return pairsOf(fabrics).some(([f, g]) => !lookAlike(f, g))
    ? { score: TEXTURE_SCORES.different, why: "different fabrics" }
    : { score: TEXTURE_SCORES.lookAlike, why: "fabrics that look alike" };
}

module.exports = { computeTextureScore };
