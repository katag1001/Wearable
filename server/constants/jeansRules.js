// server/constants/jeansRules.js
//
// The numbers and lists for the blue jeans rule (services/jeansRule.js).
// Blue jeans go with nearly anything, so their blue never blocks an
// outfit's colours - an outfit whose colours only fail because of them is
// kept, with its whole score capped at JEANS_MISFIT_SCORE_CAP.

const subtypesByGender = require("../../shared/subtypesByGender.json");
const { PLAIN, SIMPLE } = require("./patternRules.js");

// The only colours a blue jeans piece may have (any mix of them).
const JEANS_BLUES = ["Light Blue", "Dark Blue", "Navy"];

// A bottom in this fabric counts as denim - jeans, denim skirts, denim
// shorts. Denim jackets and shirts aren't bottoms, so never count.
const DENIM_FABRIC = "Denim";

// Every bottom subtype named "... jeans", for every gender - always denim
// for this rule, whatever fabric was saved. New jeans subtypes join
// automatically.
const JEANS_SUBTYPES = [
  ...new Set(
    Object.values(subtypesByGender).flatMap((roles) => (roles.bottom || []).filter((name) => /jeans$/i.test(name)))
  ),
];

// Blue jeans may be Plain, or Simple (2+ colours called Plain - here a
// two-tone wash, since every colour must be one of JEANS_BLUES). Any real
// pattern, lace, embroidery or slogan makes them ordinary trousers.
const JEANS_PATTERNS = [PLAIN, SIMPLE];

// The highest whole score an automatic outfit gets when the jeans' blue
// doesn't fit its colours (palette, colour cap or a pattern's colours).
const JEANS_MISFIT_SCORE_CAP = 70;

module.exports = {
  JEANS_BLUES,
  DENIM_FABRIC,
  JEANS_SUBTYPES,
  JEANS_PATTERNS,
  JEANS_MISFIT_SCORE_CAP,
};
