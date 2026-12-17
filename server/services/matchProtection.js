// server/services/matchProtection.js
//
// Outfits the user has interacted with: favourited, built
// themselves, worn, changed by hand (userEdited - which includes arranging
// it in the outfit builder, outfitLayoutService.js), planned for a day on
// the Plan tab (plannedFor) or put in one of their collections
// (collections - context/collections.md). The app's automatic clean-ups and
// rematching (matchRefreshService) never delete or re-score these - they
// may only refresh the labels copied from the items (colours, seasons,
// ...). A mismatch is the user's own call and keeps only favourites, user-built outfits, those in a
// collection and planned ones (mismatchService.js). The one-off scripts in
// server/scripts are separate and say for themselves what they keep.

const { MATCH_FIELDS } = require("../constants/editableFields.js");

// Fields on the outfit edit page. Favouriting and wearing are their own
// kind of interaction, covered by isProtectedMatch directly.
const USER_EDIT_FIELDS = MATCH_FIELDS.filter((field) => !["favourite", "lastWornDate"].includes(field));

// Every field isProtectedMatch reads. A query whose outfits go through
// isProtectedMatch must select ALL of them - a field left out of a
// projection reads as missing, and the outfit would look unprotected
// (matchRefreshService.js selects them with this list).
const PROTECTION_FIELDS = [
  "favourite",
  "userMade",
  "userEdited",
  "lastWornDate",
  "timesWorn",
  "plannedFor",
  "collections",
];

function isProtectedMatch(match) {
  return (
    !!match.favourite ||
    !!match.userMade ||
    !!match.userEdited ||
    match.lastWornDate != null ||
    (match.timesWorn || 0) > 0 ||
    (match.plannedFor || []).length > 0 ||
    (match.collections || []).length > 0
  );
}

// The matches isProtectedMatch says no to, as a database filter.
const UNPROTECTED_MATCH_FILTER = {
  favourite: { $ne: true },
  userMade: { $ne: true },
  userEdited: { $ne: true },
  lastWornDate: null,
  timesWorn: { $not: { $gt: 0 } },
  "plannedFor.0": { $exists: false },
  "collections.0": { $exists: false },
};

// Arrays compare as sets, so re-saving the same tags in another order
// isn't an edit.
const comparable = (value) =>
  Array.isArray(value) ? [...value].map(String).sort().join("\u0000") : String(value ?? "");

// True if `fields` (from the edit page) actually change one of the
// outfit's editable values - saving the page untouched isn't an edit.
function isManualEdit(match, fields) {
  return USER_EDIT_FIELDS.some(
    (field) => field in fields && comparable(fields[field]) !== comparable(match[field])
  );
}

module.exports = {
  USER_EDIT_FIELDS,
  PROTECTION_FIELDS,
  UNPROTECTED_MATCH_FILTER,
  isProtectedMatch,
  isManualEdit,
};
