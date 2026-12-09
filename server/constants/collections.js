// server/constants/collections.js
//
// The numbers behind outfit collections (context/collections.md,
// services/collectionService.js). The app has its own copy of the name
// length and the weekday prefix (core/collections/collectionRules.js).

// The longest a collection's name may be - it has to fit Today's header.
const COLLECTION_NAME_MAX = 30;

// The most collections one user can have.
const COLLECTION_LIMIT = 50;

// A weekday preference set to a collection is stored as this + its id.
const COLLECTION_DAY_PREFIX = "collection:";

module.exports = { COLLECTION_NAME_MAX, COLLECTION_LIMIT, COLLECTION_DAY_PREFIX };
