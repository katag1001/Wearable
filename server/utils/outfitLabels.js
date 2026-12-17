// server/utils/outfitLabels.js
//
// OUTFIT-STORAGE (context/outfit-storage-plan.md, 2026-12-17): an outfit's
// tags, colours and patterns are stored as small numbers
// (constants/outfitLabelCodes.js) instead of their names.
//
// labelCodeField(names) is the Match schema definition for one such list:
//  - in: each name becomes its code - on new outfits, `$set` updates and
//    query filters ({ tags: "Errands" }, $in, $all) alike. A name with no
//    code is dropped from a saved list (it couldn't be shown anyway); in a
//    filter it would be a cast error, so callers drop unknown names first
//    (knownLabels).
//  - out: the getter turns codes back into names, for server code and (via
//    the schema's toJSON / toObject getters) for every response.
// The getter hands back a NEW plain array each time: change these lists by
// assigning a new array, never by pushing into `match.tags` in place.
//
// `.lean()` reads skip getters: decodeLabels does it by hand for those.

const { TAG_CODES, COLOUR_CODES, PATTERN_CODES } = require("../constants/outfitLabelCodes.js");

const LABEL_LISTS = { tags: TAG_CODES, colors: COLOUR_CODES, patterns: PATTERN_CODES };

const codeMaps = Object.fromEntries(
  Object.entries(LABEL_LISTS).map(([field, names]) => [field, new Map(names.map((name, code) => [name, code]))])
);

function labelCodeField(field) {
  const names = LABEL_LISTS[field];
  const codes = codeMaps[field];

  const toCode = (value) => (typeof value === "string" && codes.has(value) ? codes.get(value) : value);
  const isKnown = (value) => typeof value !== "string" || codes.has(value);
  const toName = (value) => (typeof value === "number" ? names[value] ?? value : value);

  return {
    type: [{ type: Number, set: toCode }],
    set: (list) => (Array.isArray(list) ? list.filter(isKnown) : list),
    get: (list) => (Array.isArray(list) ? list.map(toName) : list),
  };
}

// The names in `list` that `field` has a code for.
function knownLabels(field, list = []) {
  return list.filter((name) => codeMaps[field].has(name));
}

// Every name of `field` that `regex` finds.
function labelsMatching(field, regex) {
  return LABEL_LISTS[field].filter((name) => regex.test(name));
}

// Codes -> names, for a list read without getters (lean reads, distinct).
function decodeLabels(field, list) {
  const names = LABEL_LISTS[field];

  return Array.isArray(list) ? list.map((value) => (typeof value === "number" ? names[value] ?? value : value)) : list;
}

module.exports = { LABEL_FIELDS: Object.keys(LABEL_LISTS), labelCodeField, knownLabels, labelsMatching, decodeLabels };
