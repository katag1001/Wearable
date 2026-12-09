// core/collections/collectionRules.js
//
// The app's copy of the collection rules the server checks
// (server/services/collectionService.js, server/constants/collections.js).

// The longest a collection's name may be (it has to fit Today's header).
export const COLLECTION_NAME_MAX = 30;

// A weekday preference set to a collection is stored as this + its id.
const COLLECTION_DAY_PREFIX = "collection:";

// The name to save (trimmed, inner spaces collapsed), or "" if it can't
// be one.
export const cleanCollectionName = (name) => {
  const clean = String(name ?? "").trim().replace(/\s+/g, " ");

  return clean.length <= COLLECTION_NAME_MAX ? clean : "";
};

export const collectionDayValue = (collectionId) => `${COLLECTION_DAY_PREFIX}${collectionId}`;

// The collection id a weekday preference holds, or null (a tag or
// nothing).
export const collectionIdOfDay = (value) =>
  typeof value === "string" && value.startsWith(COLLECTION_DAY_PREFIX)
    ? value.slice(COLLECTION_DAY_PREFIX.length) || null
    : null;

// The weekday value's own words: the collection's name, the tag, or null.
export const dayChoiceName = (value, collections = []) => {
  const collectionId = collectionIdOfDay(value);

  if (!collectionId) return value || null;

  return collections.find((collection) => collection._id === collectionId)?.name ?? null;
};
