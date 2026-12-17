// server/utils/storedMatch.js
//
// OUTFIT-STORAGE (context/outfit-storage-plan.md, 2026-12-17): saving
// automatic outfits without the fields they don't use yet.
//
// Most outfits are never touched, yet every one used to store a dozen
// fields at their defaults (not favourite, never worn, no plans...). Now an
// automatic outfit is saved WITHOUT any field in SPARSE_DEFAULTS that holds
// its default. The schema defaults stay, so an outfit read through
// Mongoose still shows `favourite: false`, `footwear: []` and so on - the
// rest of the code and the app see no difference. Every database filter on
// these fields already treats a missing field like its default ($ne: true,
// null, "plannedFor.0": {$exists: false}...).
//
// When the user does something to an outfit and it's saved with .save(),
// Mongoose writes its defaults back - fine, those outfits are few.
//
// `.lean()` reads get neither the defaults nor the label names: outfitView
// puts both back for a lean outfit that goes to the app.

const { LABEL_FIELDS, decodeLabels } = require("./outfitLabels.js");

const SPARSE_DEFAULTS = {
  favourite: false,
  userMade: false,
  userEdited: false,
  noTights: false,
  tights: false,
  basedOn: null,
  collections: [],
  footwear: [],
  plannedFor: [],
  timesWorn: 0,
  timesWornThisYear: 0,
  wornYear: null,
  lastWornDate: null,
  rejectedCount: 0,
  lastRejectedDate: null,
};

const isDefault = (value, fallback) =>
  Array.isArray(fallback) ? Array.isArray(value) && value.length === 0 : value === fallback || value === undefined;

// One outfit as it's stored: cast, validated (which also sets clothesKey)
// and without its default-valued fields.
async function toStoredMatch(data, Model) {
  const doc = new Model(data);

  await doc.validate();

  const stored = doc.toObject({ getters: false, virtuals: false, depopulate: true, versionKey: false });

  Object.entries(SPARSE_DEFAULTS).forEach(([field, fallback]) => {
    if (field in stored && isDefault(stored[field], fallback)) {
      delete stored[field];
    }
  });

  return stored;
}

// Saves outfits the way toStoredMatch builds them. `lean: true` stops
// Mongoose adding the defaults back; the outfits were already cast and
// validated. As before (unordered insertMany), an outfit that fails
// validation is skipped and the rest are saved. Errors as
// Model.insertMany's.
async function insertStoredMatches(matches, Model) {
  const results = await Promise.allSettled(matches.map((match) => toStoredMatch(match, Model)));
  const stored = results.filter((result) => result.status === "fulfilled").map((result) => result.value);

  if (!stored.length) return [];

  return Model.insertMany(stored, { ordered: false, lean: true });
}

// A lean outfit read back as the app expects it: label names, and the
// defaults of the fields left out.
function outfitView(match) {
  if (!match) return match;

  const view = { ...match };

  Object.entries(SPARSE_DEFAULTS).forEach(([field, fallback]) => {
    if (view[field] === undefined) {
      view[field] = Array.isArray(fallback) ? [] : fallback;
    }
  });

  LABEL_FIELDS.forEach((field) => {
    if (field in view) view[field] = decodeLabels(field, view[field]);
  });

  return view;
}

module.exports = { SPARSE_DEFAULTS, toStoredMatch, insertStoredMatches, outfitView };
