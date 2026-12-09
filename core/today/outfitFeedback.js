// core/today/outfitFeedback.js
//
// The broken heart on the Today page: "dislike", "too hot", "too cold", "mismatch",
// (for an outfit there thanks to tights) "can't wear this with tights" or
// (for an outfit with today's tag) "not appropriate for [tag]" for the
// outfit on screen. Each takes outfits off today's list and moves on to
// the next. Server rules: dislikeService.js, temperatureFeedbackService.js,
// mismatchService.js, tightsFeedbackService.js and tagFeedbackService.js.

// "Dislike this outfit": it's deleted, whatever it is.
export const DISLIKE = "dislike";

export const TOO_HOT = "too_hot";
export const TOO_COLD = "too_cold";

// "Can't wear this with tights": just this outfit, or never with its
// skirt, dress or shorts.
export const NO_TIGHTS_OUTFIT = "outfit";
export const NO_TIGHTS_ITEM = "item";

// "Not appropriate for [tag]": today's tag comes off the outfit.
export const NOT_FOR_TAG = "not_for_tag";

// How many items a mismatch is between.
export const MISMATCH_ITEM_COUNT = 2;

// A subtype as a lower-case plural for "Always mismatch crop tops with
// waistcoats": each part of "Hoodie/sweatshirt" gets its own plural, and
// names already ending in s ("Slim jeans") stay as they are.
const pluralWord = (word) => {
  if (/(ss|x|ch|sh)$/.test(word)) return `${word}es`;
  if (word.endsWith("s")) return word;
  return `${word}s`;
};

export const pluralSubtype = (subtype) =>
  String(subtype).toLowerCase().split("/").map(pluralWord).join("/");

// The "Always mismatch ..." label for two picked items, or null when it
// doesn't apply (a subtype missing, or both the same subtype).
export const alwaysMismatchLabel = (itemA, itemB) => {
  const a = itemA?.subtype;
  const b = itemB?.subtype;

  if (!a || !b || a === b) return null;

  return `Always mismatch ${pluralSubtype(a)} with ${pluralSubtype(b)}`;
};

const isIn = (ids) => {
  const set = new Set(ids.map(String));

  return (outfit) => set.has(String(outfit?.matchId?._id));
};

export const withoutOutfits = (outfits, matchIds) => {
  const removed = isIn(matchIds);

  return outfits.filter((outfit) => !removed(outfit));
};

// Where to be in `list` once `matchIds` are gone from it: the outfit that
// was next moves into the current one's place - wrapping to the first if
// the last one went.
export const indexAfterRemoving = (list, currentIndex, matchIds) => {
  const removed = isIn(matchIds);

  const removedBefore = list.slice(0, currentIndex).filter(removed).length;
  const remaining = list.filter((outfit) => !removed(outfit)).length;

  return remaining > 0 ? (currentIndex - removedBefore) % remaining : 0;
};
