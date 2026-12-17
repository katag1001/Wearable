const {
  parseList,
  parsePaging,
  parseSearch,
  searchRegex,
  anyOfCondition,
  combineConditions,
} = require("./queryHelpers.js");
const { knownLabels } = require("../utils/outfitLabels.js");

/*
 * Turns the My Clothes page's search / type button / filters / page
 * number (sent as query-string parameters on GET /clothing/) into a
 * MongoDB query. Paging and the rules shared with outfits live in
 * queryHelpers.js.
 */

const CLOTHING_TYPES = ["top", "outer", "bottom", "onepiece"];

/* -------------------- Parsing -------------------- */

const parseClothingQuery = (query = {}) => ({
  ...parsePaging(query),
  search: parseSearch(query.search),
  type: CLOTHING_TYPES.includes(query.type) ? query.type : null,
  colors: parseList(query.colors),
  patterns: parseList(query.patterns),
  tags: parseList(query.tags),
  subtypes: parseList(query.subtypes),
});

/* -------------------- Filter rules -------------------- */

// Each rule returns a condition, or null when that filter isn't in use.

const typeCondition = ({ type }) => (type ? { type } : null);

const colorsCondition = ({ colors }) => anyOfCondition("colors", colors);

// Each item has one pattern, so this is "is one of the chosen patterns".
const patternsCondition = ({ patterns }) => anyOfCondition("pattern", patterns);

// ITEM-TAGS: tags are stored as codes - a name with no code is dropped,
// and a filter of only such names matches nothing (an empty $in).
const tagsCondition = ({ tags = [] }) =>
  tags.length > 0 ? { tags: { $in: knownLabels("tags", tags) } } : null;

// Each item has one subtype, so this is "is one of the chosen subtypes".
const subtypesCondition = ({ subtypes }) =>
  anyOfCondition("subtype", subtypes);

// Name, any colour or the pattern contains the search text.
const searchCondition = ({ search }) => {
  if (!search) return null;

  const regex = searchRegex(search);

  return {
    $or: [
      { name: regex },
      { colors: regex },
      { pattern: regex },
    ],
  };
};

const FILTER_RULES = [
  typeCondition,
  colorsCondition,
  patternsCondition,
  tagsCondition,
  subtypesCondition,
  searchCondition,
];

const buildClothingFilter = (userId, filters) =>
  combineConditions(
    userId,
    FILTER_RULES.map((rule) => rule(filters))
  );

/* -------------------- Filter panel options -------------------- */

// The subtypes the user owns, grouped by type and sorted A-Z, e.g.
// { top: ["Shirt", "T-shirt"], bottom: ["Jeans"], outer: [], onepiece: [] }
const groupSubtypesByType = (items) => {
  const grouped = Object.fromEntries(
    CLOTHING_TYPES.map((type) => [type, new Set()])
  );

  items.forEach(({ type, subtype }) => {
    if (grouped[type] && subtype) {
      grouped[type].add(subtype);
    }
  });

  return Object.fromEntries(
    CLOTHING_TYPES.map((type) => [
      type,
      [...grouped[type]].sort((a, b) => a.localeCompare(b)),
    ])
  );
};

module.exports = {
  CLOTHING_TYPES,
  parseClothingQuery,
  buildClothingFilter,
  groupSubtypesByType,
};
