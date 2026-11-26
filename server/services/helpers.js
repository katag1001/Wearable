// api/services/helpers.js
//
// Small pure helpers shared by the outfit-matching services. No DB access -
// callers pass already-loaded clothing items.

const { TAG_REQUIREMENTS } = require("../constants/occasionTags.js");
const { TAGGED_OUTERS } = require("../constants/outerTags.js");
const { POSSIBLE_TAGS_FROM } = require("../constants/highLow.js");
const { resolveFormalityMixing, highLowOccasions } = require("./highLowService.js");

const taggedOuters = new Set(TAGGED_OUTERS);

// Most outers don't take part in an outfit's tags: a coat goes over whatever
// is underneath, so it can't rule an occasion in or out. The TAGGED_OUTERS
// (constants/outerTags.js), like blazers, count exactly like a top.
const wearables = (items) =>
  items.filter((item) => item.type !== "outer" || taggedOuters.has(item.subtype));

// An item's occasions at a mixing level: its typical ones (tags), plus from
// POSSIBLE_TAGS_FROM the ones the photo analysis graded "possible".
const itemTags = (item, mixing) =>
  mixing >= POSSIBLE_TAGS_FROM ? [...(item.tags || []), ...(item.possibleTags || [])] : item.tags || [];

// Tags held by every top, bottom, onepiece and tagged outer. An item with no
// tags means nothing is shared.
function overlapTags(items, mixing) {
  const [first, ...rest] = wearables(items);

  if (!first) {
    return [];
  }

  return [...new Set(itemTags(first, mixing))].filter(tag =>
    rest.every(item => itemTags(item, mixing).includes(tag))
  );
}

const requirementMet = (tag, items, gender) => {
  const requirement = TAG_REQUIREMENTS[tag];

  if (!requirement) return true;
  if (requirement.genders && !requirement.genders.includes(gender)) return true;

  return requirement.met(items);
};

// A finished outfit's occasion tags: the overlap of its tops, bottoms,
// onepieces and tagged outers (possible occasions included from
// POSSIBLE_TAGS_FROM), plus the occasions of any high-low combination the
// mixing level unlocks (services/highLowService.js), without any tag whose
// required piece (constants/occasionTags.js) is missing. `gender` picks the
// gender-specific requirements; `formalityMixing` is Preferences.formalityMixing.
function computeMatchTags(items, gender = null, formalityMixing = null) {
  const mixing = resolveFormalityMixing(formalityMixing);
  const tags = new Set([...overlapTags(items, mixing), ...highLowOccasions(items, gender, mixing)]);

  return [...tags].filter((tag) => requirementMet(tag, items, gender));
}

// True if the tops, bottoms, onepieces and tagged outers still share at
// least one tag (a set of untagged outers only always does), or an unlocked
// high-low combination gives them occasions. Checked early during a search;
// requirements aren't checked here (adding a blazer later can bring a tag
// back), so they're only applied to finished outfits (computeMatchTags).
// The overlap only shrinks as pieces are added; a high-low combination
// completed by a later piece can't rescue a partial outfit that has
// already been dropped, so the search may miss such an outfit (never makes
// a wrong one).
function hasSharedTag(items, { gender = null, formalityMixing = null } = {}) {
  const mixing = resolveFormalityMixing(formalityMixing);

  return (
    wearables(items).length === 0 ||
    overlapTags(items, mixing).length > 0 ||
    highLowOccasions(items, gender, mixing).length > 0
  );
}

module.exports = {
  computeMatchTags,
  hasSharedTag
};
