// server/services/collectionService.js
//
// The rules for the user's outfit collections (context/collections.md).
// Pure - no DB access; collectionControllers.js does the saving.
//
//  - Names: trimmed, 1 to COLLECTION_NAME_MAX characters, unique per user
//    ignoring capitals.
//  - Always listed alphabetically, ignoring capitals.
//  - A weekday preference can hold a collection as "collection:<id>".

const {
  COLLECTION_NAME_MAX,
  COLLECTION_DAY_PREFIX,
} = require("../constants/collections.js");
const { isValidId } = require("./queryHelpers.js");

// The name to save (trimmed, inner spaces collapsed), or null if it can't
// be one.
const cleanCollectionName = (name) => {
  if (typeof name !== "string") return null;

  const clean = name.trim().replace(/\s+/g, " ");

  return clean && clean.length <= COLLECTION_NAME_MAX ? clean : null;
};

// Whether `name` is already used by one of `collections` (other than the
// one with `exceptId` - a rename to its own name in other capitals is
// fine).
const isNameTaken = (collections, name, exceptId = null) => {
  const wanted = name.toLowerCase();

  return (collections || []).some(
    (collection) =>
      collection.name.toLowerCase() === wanted && String(collection._id) !== String(exceptId)
  );
};

const sortCollections = (collections) =>
  [...(collections || [])].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  );

// A weekday preference value for a collection.
const collectionDayValue = (collectionId) => `${COLLECTION_DAY_PREFIX}${collectionId}`;

// The collection id a weekday preference holds, or null (a tag, or
// nothing).
const collectionIdOfDay = (value) => {
  if (typeof value !== "string" || !value.startsWith(COLLECTION_DAY_PREFIX)) return null;

  const id = value.slice(COLLECTION_DAY_PREFIX.length);

  return isValidId(id) ? id : null;
};

// The ids in `ids` that are valid and unique, as strings.
const uniqueIds = (ids) => [
  ...new Set((Array.isArray(ids) ? ids : []).map(String).filter(isValidId)),
];

module.exports = {
  cleanCollectionName,
  isNameTaken,
  sortCollections,
  collectionDayValue,
  collectionIdOfDay,
  uniqueIds,
};
