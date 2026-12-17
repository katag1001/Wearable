const mongoose = require("mongoose");
const { clothesKey } = require("../utils/clothesKey.js");
const { labelCodeField } = require("../utils/outfitLabels.js");
const { STORED_PATTERNS, PLAIN } = require("../constants/patternRules.js");
const FABRICS = require("../../shared/fabrics.json").map(({ name }) => name);
const { LENGTHS, RISES, SLEEVES } = require("../constants/proportions.js");

/* -------------------- ITEM ANALYSIS -------------------- */

// How a clothing item or pair of footwear was filled in from its photo
// (services/itemAnalysisService.js): the model, the prompt version and
// Gemini's own answer, kept as it was even after the user edits the item -
// so the answer can be compared with what the user kept. None for items
// added by hand.
const analysisSchema = new mongoose.Schema(
{
model: { type: String },
promptVersion: { type: String },
analysedAt: { type: Date },
answer: { type: mongoose.Schema.Types.Mixed },
},
{ _id: false }
);

/* -------------------- USER -------------------- */

const userSchema = new mongoose.Schema(
{
// Always lowercase (server/utils/normalizeEmail.js), so capitals never make
// a second account.
email: { type: String, unique: true, required: true, lowercase: true, trim: true },
password: { type: String, required: true },
// Every login token carries this number (`tv`); raising it on a password
// change or reset ends every older login (services/passwordService.js).
// Accounts made before it existed have none: counts as 0.
tokenVersion: { type: Number, default: 0 },
// A "Forgot password" code waiting to be used: its hash, when it stops
// working and how many wrong tries it has had. Cleared once used.
passwordReset: {
  type: new mongoose.Schema(
    {
      codeHash: { type: String },
      expiresAt: { type: Date },
      attempts: { type: Number, default: 0 },
    },
    { _id: false }
  ),
  default: undefined,
},
// What the apps greet the user by ("Hey Katy"). Not unique. Accounts made
// before sign-up asked for it have none.
firstName: { type: String, trim: true, maxlength: 50 },
// Admins can edit the current trends (web /trends page). Only ever set
// with server/scripts/setAdmin.js - no API changes it.
isAdmin: { type: Boolean, default: false },
},
{ strictQuery: false 

  });

/* -------------------- MATCH -------------------- */

const matchSchema = new mongoose.Schema({
clothes: [
{
type: mongoose.Schema.Types.ObjectId,
ref: "Clothes",
required: true,
},
],

// A short fingerprint of the sorted clothing ids (server/utils/clothesKey.js),
// set automatically from `clothes` before every save. Unique per user, so
// the same outfit can never be saved twice.
clothesKey: { type: String, required: true },

userId: {
type: mongoose.Schema.Types.ObjectId,
ref: "User",
required: true,
},

// OUTFIT-STORAGE: colours, patterns and tags are stored as codes
// (constants/outfitLabelCodes.js) and read back as names
// (utils/outfitLabels.js). Assign a new array to change one - never push
// into it in place.
colors: { ...labelCodeField("colors"), required: true },
min_temp: { type: Number, required: true },
max_temp: { type: Number, required: true },
// min_temp/max_temp are without tights. True when the outfit's items allow
// tights, which suits a range colder by shared/tights.json's shift
// (services/tightsService.js). Set with the range.
tights: { type: Boolean, default: false },
// "Not with tights in this outfit", set by the user (Today's broken heart
// or the outfit's edit page). The outfit takes tights only when `tights`
// is true and this isn't.
noTights: { type: Boolean, default: false },

// The seasons the outfit belongs to, from its fabrics, colours, types and
// temperature range (services/seasonalityService.js outfitSeasonFlags) -
// for the Outfits page season buttons and filter.
spring: { type: Boolean, required: true },
summer: { type: Boolean, required: true },
autumn: { type: Boolean, required: true },
winter: { type: Boolean, required: true },

// Every item's pattern (services/outfitEvaluator.js describeOutfit).
patterns: { ...labelCodeField("patterns"), default: [] },
tags: { ...labelCodeField("tags"), required: false },

// The user's collections this outfit is in (Preferences.collections ids -
// context/collections.md). Only for choosing outfits: matching and scoring
// never read it. Being in one protects the outfit (matchProtection.js).
collections: { type: [mongoose.Schema.Types.ObjectId], default: [] },

lastWornDate: { type: Date, default: null },

timesWorn: { type: Number, default: 0 },
timesWornThisYear: { type: Number, default: 0 },
wornYear: { type: Number, default: null },

// The shoes worn with this outfit on the Today page, most recently worn
// first - shown first next time (services/matchFootwearService.js).
footwear: [{ type: mongoose.Schema.Types.ObjectId, ref: "Footwear" }],

// The days this outfit is planned for on the Plan tab: the user's local
// date ("2026-11-14") and the one shoe locked to that day (or null). One
// outfit per day per user. On the day the plan becomes a real "worn
// today" and is marked `worn` - kept, so the Plan tab still shows it -
// and removed once the day has passed (services/planService.js); a
// planned outfit is protected from rematching (matchProtection.js).
plannedFor: {
  type: [
    {
      _id: false,
      date: { type: String, required: true },
      footwear: { type: mongoose.Schema.Types.ObjectId, ref: "Footwear", default: null },
      worn: { type: Boolean, default: false },
    },
  ],
  default: [],
},

userMade: { type: Boolean, default: false },
// An automatic outfit made by putting an outer outer over an outfit the
// user made (services/outerMatchService.js): that outfit's id. Null
// otherwise.
basedOn: { type: mongoose.Schema.Types.ObjectId, ref: "Match", default: null },
favourite: { type: Boolean, default: false },
// True once the user has changed anything on the outfit by hand (edit page,
// too hot / too cold, not with tights). Like favourites, user-made and worn
// outfits, it's never deleted or re-scored by the app's automatic
// rematching (services/matchProtection.js).
userEdited: { type: Boolean, default: false },

// The outfit as the user arranged it in the outfit builder: each piece's
// centre and width on the outfit's canvas, the last piece in front
// (services/outfitLayoutService.js, shared/outfitLayout.json). `key` is a
// clothing item's id, "footwear" for whichever shoes are shown with it, or
// "sticker:<id>" for one of the app's stickers (the pictures live in the
// app; only the id is saved), or "text:<id>" for words added to it (with
// their `text`, `font` and `colour` - ids from shared/outfitLayout.json).
// `r`: a sticker's or words' turn, in radians (unset: upright). Unset:
// laid out automatically in rows. Saving one marks it userEdited.
layout: {
  type: [
    {
      _id: false,
      key: String,
      x: Number,
      y: Number,
      w: Number,
      r: Number,
      text: String,
      font: String,
      colour: String,
    },
  ],
  default: undefined,
},

// The background behind the arranged outfit: the id of one of the app's
// backgrounds (a plain colour or a pattern - they live in the app, not
// here). Unset: none.
background: { type: String, default: undefined },

// Scrolling past an outfit on the Today page rejects it, at most once a day
// (server/services/matchRejectionService.js).
rejectedCount: { type: Number, default: 0 },
lastRejectedDate: { type: Date, default: null },

// Set when the match is created (server/services/outfitScoreService.js
// and server/constants/scoring.js) and lowered each time it's rejected.
// Favouriting the outfit sets it outright
// (server/services/matchFavouriteService.js). Favourite items and palettes
// never change it - they only add points on Today
// (services/todayScoreService.js).
score: {
type: Number,
required: true,
min: 0,
max: 100,
validate: { validator: Number.isInteger, message: "score must be a whole number" },
},
}, {
// OUTFIT-STORAGE: responses and toObject() give the label names
// (utils/outfitLabels.js), without adding an `id` copy of `_id`.
toJSON: { getters: true, virtuals: false },
toObject: { getters: true, virtuals: false },
});

// OUTFIT-STORAGE (context/outfit-storage-plan.md): the indexes. Every
// outfit pays for each one, so there are only these - no index on userId
// alone (any query on userId alone uses the score index: a compound index
// serves queries on its first field).

// My Outfits pages through a user's matches highest score first
// (HIGHEST_SCORE_FIRST in server/services/queryHelpers.js).
matchSchema.index({ userId: 1, score: -1, _id: -1 });

matchSchema.index({ userId: 1, clothesKey: 1 }, { unique: true });

// The Plan tab's calendar and the day's plan (services/planService.js).
// Partial: only outfits that are planned are in it.
matchSchema.index(
  { userId: 1, "plannedFor.date": 1 },
  { partialFilterExpression: { "plannedFor.date": { $exists: true } } }
);

// Runs for save() and insertMany() alike.
matchSchema.pre("validate", function () {
  this.clothesKey = clothesKey(this.clothes);
});

// Outfits an outfit rebuild has found but not swapped in yet
// (services/outfitRebuildService.js) - the same fields and indexes as
// Match, in their own collection so nothing that reads Match ever sees
// them. Moved into Match in one go once the rebuild finishes.
const pendingMatchSchema = matchSchema.clone();

/* -------------------- CLOTHES -------------------- */

const clothesSchema = new mongoose.Schema({
name: { type: String, required: true },
// The item photo in Cloudflare R2 (services/photoKeys.js): the files are
// <imageKey>-900.webp and <imageKey>-300.webp. "" = no photo.
imageKey: { type: String, default: "" },
// PHOTO-MASK: which parts of the photo are clothing, as a small grid
// (services/photoMaskService.js) - so the outfit canvas only picks the
// piece on the clothing itself. Set by the server on saving a photo, never
// by the app. "" = none (no photo, no see-through parts, or not made yet).
photoMask: { type: String, default: "" },

// No index of its own: queries on userId alone use the { userId, _id }
// index below (a compound index serves queries on its first field).
userId: {
type: mongoose.Schema.Types.ObjectId,
ref: "User",
required: true,
},

// No temperature range here - only matches have one, worked out from their
// subtypes (server/services/presetTemperatureService.js).
colors: { type: [String], required: true },
// One of shared/patterns.json, or Simple (a 2+ colour piece called Plain -
// set on save, services/patternLevelService.js savedPattern). Items saved
// before this field existed have none and are read as Plain.
pattern: { type: String, enum: STORED_PATTERNS, default: PLAIN },
type: { type: String, required: true },
subtype: { type: String, required: true },

lastWornDate: { type: Date, default: null },
// ITEM-TAGS: stored as codes (constants/outfitLabelCodes.js TAG_CODES),
// read back as names (utils/outfitLabels.js). Assign a new array to change
// one - never push into it in place.
tags: { ...labelCodeField("tags"), required: false },
// Occasions the photo analysis graded "possible" (tags are its "typical"
// ones) - they count for people who mix more (services/occasionTagService.js).
possibleTags: { ...labelCodeField("tags"), default: [] },

timesWorn: { type: Number, default: 0 },
timesWornThisYear: { type: Number, default: 0 },
wornYear: { type: Number, default: null },

// The main fabric (shared/fabrics.json), "" until it's known. Seasonal
// fabrics decide which seasons the item's outfits belong to
// (services/seasonalityService.js).
fabric: {
  type: String,
  default: "",
  validate: {
    validator: (value) => value === "" || FABRICS.includes(value),
    message: "fabric must be one of shared/fabrics.json",
  },
},

// Outfits with a favourite item score FAVOURITE_ITEM_BONUS higher on Today
// (services/todayScoreService.js) - their saved score doesn't change.
favourite: { type: Boolean, default: false },

// Items the user marked as a mismatch with this one on the Today page.
// Stored on both items; automatic matching never pairs them
// (server/services/mismatchService.js). Outfits the user builds ignore it.
mismatchedWith: [{ type: mongoose.Schema.Types.ObjectId, ref: "Clothes" }],

// Where the piece ends and sits, off the shoulder and its sleeves, from
// the photo analysis - used by the proportion rules (services/proportionRules.js).
// Unset on items analysed before they existed (no rule applies then).
length: { type: String, enum: [...LENGTHS, null], default: undefined },
rise: { type: String, enum: [...RISES, null], default: undefined },
offShoulder: { type: Boolean },
sleeves: { type: String, enum: [...SLEEVES, null], default: undefined },

// "Would you wear this with tights?" from the item form - only asked for
// the skirts, dresses and shorts in shared/tights.json. Unset means that
// list's default (server/services/tightsService.js).
wearWithTights: { type: Boolean },

analysis: { type: analysisSchema, default: undefined },
}, {
// ITEM-TAGS: responses and toObject() give the tag names
// (utils/outfitLabels.js), without adding an `id` copy of `_id`.
toJSON: { getters: true, virtuals: false },
toObject: { getters: true, virtuals: false },
});

// My Clothes pages through a user's items newest first
// (server/services/queryHelpers.js).
clothesSchema.index({ userId: 1, _id: -1 });

/* -------------------- TODAY -------------------- */

// One document per outfit in today's list - a user has up to
// TODAY_OUTFIT_LIMIT (server/constants/todayOutfits.js). createToday
// (allControllers.js) builds the set once per day; getToday returns it in
// `rank` order.
const todaySchema = new mongoose.Schema({

  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },

  matchId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Match",
    required: true,
  },

  // True when the outfit only made today's list thanks to its tights range
  // (services/tightsService.js) - the Today card says "Wear with tights".
  withTights: {
    type: Boolean,
    default: false,
  },

  // Hidden by "too hot" / "too cold" on the Today page
  // (server/services/temperatureFeedbackService.js). Kept rather than
  // deleted, so today's list still counts as built; getToday leaves it out.
  hidden: {
    type: Boolean,
    default: false,
  },

  // Built from a collection (context/collections.md): the outfit doesn't
  // fit today's weather - the collection's fitting outfits come first,
  // then these, and the card says so.
  outsideWeather: {
    type: Boolean,
    default: false,
  },

  // WEATHER-NOTES (new): the outfit fits today's weather (a close match or
  // 90%+ of the day - todaySelectionService.fitsToday). Today's outfits that
  // fit come first; the app puts the "someFit" notice on the first that
  // doesn't. Lists built before this have none (read as fitting).
  fitsToday: {
    type: Boolean,
    default: true,
  },

  // 0 = best. Lists built before ranking moved to the server have none.
  rank: {
    type: Number,
    default: null,
  },

  // The trend the outfit is on - Today's Trends button says so, using the
  // trend's label as the whole note, with its picture (TREND-IMAGE:
  // imageKey, or null). null otherwise. TODAY-ACTIONS: for everyone (was
  // only users who care a lot about trends).
  trendNote: {
    type: { label: String, plural: Boolean, imageKey: String },
    default: null,
  },

  dateCreated: {
    type: Date,
    default: Date.now,
  },

});

/* -------------------- PREFERENCES -------------------- */

const preferencesSchema = new mongoose.Schema({

  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    unique: true,
    index: true,
  },

  // Each weekday's default for Today: a tag name, or "collection:<id>" for
  // one of the user's collections (services/collectionService.js).
  monday: { type: String, default: null },
  tuesday: { type: String, default: null },
  wednesday: { type: String, default: null },
  thursday: { type: String, default: null },
  friday: { type: String, default: null },
  saturday: { type: String, default: null },
  sunday: { type: String, default: null },

  gender: { type: String, enum: ["man", "woman", "unisex"], default: null },
  // How much colour they like: 1 (mostly neutrals) to 5 (lots of bold
  // colour) - picks the palettes and colour scores (utils/colorPalettes.js).
  colour: { type: Number, min: 1, max: 5, default: null },
  // How much pattern they like: 1 (mostly plain) to 5 (lots) - picks the
  // pattern rules (constants/patternRules.js).
  pattern: { type: Number, min: 1, max: 5, default: null },
  // How much they mix smart and casual: 1 (always matched) to 5 (love
  // high-low) - the high-low rules for automatic outfits and which occasions
  // count (constants/highLow.js). null = DEFAULT_FORMALITY_MIXING.
  formalityMixing: { type: Number, min: 1, max: 5, default: null },
  // 1 (always too cold) to 5 (always too hot) - shifts every saved outfit
  // temperature range (TEMPERATURE_PREFERENCE_SHIFT).
  temperature: { type: Number, min: 1, max: 5, default: null },

  // How much current trends matter (1 = not at all ... 5 = absolutely) -
  // Today's trend points (constants/trends.js). Optional: unanswered has
  // no effect.
  trends: { type: Number, min: 1, max: 5, default: null },

  // Whether new item photos may be analysed by AI (Gemini): null until the
  // user answers the consent prompt shown before their first add, then
  // true / false (changeable in Settings). Opted out (false), photos only
  // have their background removed and the user fills the item in
  // (controllers/analysisControllers.js).
  aiAnalysis: { type: Boolean, default: null },

  // Today's processed photos (services/analysisQuotaService.js): the UTC
  // day ("2026-11-02") and how many were processed on it.
  analysisDay: { type: String, default: null },
  analysisCount: { type: Number, default: 0 },

  // The notice for the Today list built at `builtAt`, when not all of it
  // fits the weather (services/todaySelectionService.js): the level
  // ("noneFit" / "someFit") and weather band ("cold" / "mild" / "hot") of
  // the message to show (shared/todayMessages.json). level null = no notice.
  // WEATHER-NOTES: was "few" / "shopping" (kept in the enum for lists
  // saved before - the app no longer shows them).
  todayNotice: {
    level: { type: String, enum: ["noneFit", "someFit", "few", "shopping", null], default: null },
    band: { type: String, enum: ["cold", "mild", "hot", null], default: null },
    builtAt: { type: Date, default: null },
  },

  // The user's outfit collections (context/collections.md): each outfit
  // lists the ids of those it's in (Match.collections). Kept here so an
  // empty one stays.
  collections: {
    type: [
      {
        name: { type: String, required: true, trim: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    default: [],
  },

  // The collection today's list was built from (picked on Today, or the
  // weekday's default - allControllers buildToday), and when. Stale once
  // builtAt is before today; id null = built for a tag.
  todayCollection: {
    id: { type: mongoose.Schema.Types.ObjectId, default: null },
    builtAt: { type: Date, default: null },
  },

  // The outfit rebuild a preference change started
  // (services/outfitRebuildService.js), or null when none is running. The
  // app carries it out a chunk at a time (POST /preferences/rebuild).
  // `refreshTemperatures`: the temperature ranges are still to be worked
  // out again (services/outfitTemperatureRefreshService.js).
  // `allItems`: every outfit is rebuilt; otherwise only the ones with an
  // item in `scopeItemIds`. `remainingItemIds`: the items still to match.
  // `startedAt`: outfits saved before it are the ones replaced.
  outfitRebuild: {
    type: {
      refreshTemperatures: { type: Boolean, default: false },
      allItems: { type: Boolean, default: false },
      scopeItemIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Clothes" }],
      remainingItemIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Clothes" }],
      total: { type: Number, default: 0 },
      startedAt: { type: Date, default: null },
    },
    default: null,
  },

});

/* -------------------- MATCH SCORE -------------------- */
//
// A user's personal adjustment to the score of one pair of clothing
// subtypes (`adjustment`), learned from building, claiming, favouriting
// and mismatches. The pair's score is the gender's baseline
// (server/constants/matchScoreBaseline.js) plus it, kept between 0 and
// 100. Only a gender change wipes it. Storage is sparse - a document only
// exists once a user has built, claimed, favourited or deleted an outfit
// containing that pair,
// and never for a pair that can't be matched. subtypeA/subtypeB are always
// stored in a canonical (alphabetical) order - see
// matrixService.canonicalPairKey - so a pair is never split across two
// documents.

const matchScoreSchema = new mongoose.Schema({

  // No index of its own: the { userId, subtypeA, subtypeB } index below
  // serves queries on userId alone.
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },

  subtypeA: { type: String, required: true },
  subtypeB: { type: String, required: true },

  adjustment: { type: Number, default: 0 },

  // Set by "Always mismatch [these] with [those]" (mismatchService.js):
  // while the pair is under MIN_PAIR_SCORE, proportion bonuses can't lift
  // it back over. Cleared once the pair's score climbs back to the gate.
  blocked: { type: Boolean, default: false },

});

matchScoreSchema.index(
  { userId: 1, subtypeA: 1, subtypeB: 1 },
  { unique: true }
);


/* -------------------- FOOTWEAR -------------------- */

// Kept apart from Clothes: footwear is never matched into outfits, so it has
// no role (`type`) - just a subtype from shared/footwearByGender.json. The
// Today page suggests shoes for the worn outfit and marks them worn.
const footwearSchema = new mongoose.Schema({
name: { type: String, required: true },
// The item photo in Cloudflare R2 (services/photoKeys.js): the files are
// <imageKey>-900.webp and <imageKey>-300.webp. "" = no photo.
imageKey: { type: String, default: "" },
// PHOTO-MASK: as on clothes (services/photoMaskService.js).
photoMask: { type: String, default: "" },

// No index of its own: the { userId, _id } index below serves queries on
// userId alone.
userId: {
type: mongoose.Schema.Types.ObjectId,
ref: "User",
required: true,
},

colors: { type: [String], required: true },
styles: { type: [String], required: true },
subtype: { type: String, required: true },

lastWornDate: { type: Date, default: null },
// ITEM-TAGS: codes, as on clothes.
tags: { ...labelCodeField("tags"), required: false },

timesWorn: { type: Number, default: 0 },
timesWornThisYear: { type: Number, default: 0 },
wornYear: { type: Number, default: null },

analysis: { type: analysisSchema, default: undefined },
}, {
// ITEM-TAGS: responses and toObject() give the tag names
// (utils/outfitLabels.js), without adding an `id` copy of `_id`.
toJSON: { getters: true, virtuals: false },
toObject: { getters: true, virtuals: false },
});

// The Footwear tab pages through a user's footwear newest first.
footwearSchema.index({ userId: 1, _id: -1 });


/* -------------------- TRENDS -------------------- */

// The current trends, shared by every user (services/trendService.js).
// Edited by admins on the web /trends page. Each piece describes one item;
// an empty list means "any".
const trendPieceSchema = new mongoose.Schema(
  {
    subtype: { type: [String], default: [] },
    colour: { type: [String], default: [] },
    pattern: { type: [String], default: [] },
    fabric: { type: [String], default: [] },
    // Shoe types - a shoe trend (a note only, never points).
    footwear: { type: [String], default: [] },
  },
  { _id: false }
);

const trendSchema = new mongoose.Schema({
  // How Today's note names it ("Long-sleeve tops with flared jeans").
  label: { type: String, required: true, trim: true },
  // "are" rather than "is" in the note.
  plural: { type: Boolean, default: false },
  // Who it counts for ("woman" / "unisex" / "man"); empty = everyone.
  genders: { type: [String], default: [] },
  pieces: { type: [trendPieceSchema], required: true },
  added: { type: Date, default: Date.now },
  // Stops counting after this (TREND_DEFAULT_MONTHS after it's added
  // unless set).
  until: { type: Date, required: true },
  // TREND-IMAGE (new): its optional picture's key in R2 (trends/...webp -
  // services/trendImageService.js), shown in the app's Trends bubble.
  imageKey: { type: String, default: null },
});

// Weather shared between users (services/weatherService.js), each document
// deleted by MongoDB once `deleteAt` passes:
//   "forecast:<lat>,<lon>" - an area's MET Norway forecast (data.series)
//   "typical:<lat>,<lon>"  - an area's typical-weather table (data.table)
//   "met-rate:<second>"    - calls to MET Norway in that second (count)
//   "met-pause"            - no MET Norway calls until freshUntil
const weatherCacheSchema = new mongoose.Schema(
  {
    _id: { type: String },
    kind: { type: String },
    data: { type: mongoose.Schema.Types.Mixed },
    // Reused without asking again until then (MET Norway's Expires).
    freshUntil: { type: Date },
    // MET Norway's Last-Modified, sent back as If-Modified-Since.
    lastModified: { type: String },
    count: { type: Number },
    // Someone is fetching this area until then.
    lockUntil: { type: Date },
    deleteAt: { type: Date, index: { expires: 0 } },
  },
  { versionKey: false }
);


/* -------------------- MODELS -------------------- */

module.exports = {
User: mongoose.model("User", userSchema),
Match: mongoose.model("Match", matchSchema),
PendingMatch: mongoose.model("PendingMatch", pendingMatchSchema),
Today: mongoose.model("Today", todaySchema),
Clothes: mongoose.model("Clothes", clothesSchema),
Footwear: mongoose.model("Footwear", footwearSchema),
Preferences: mongoose.model("Preferences", preferencesSchema),
MatchScore: mongoose.model("MatchScore", matchScoreSchema),
Trend: mongoose.model("Trend", trendSchema),
WeatherCache: mongoose.model("WeatherCache", weatherCacheSchema),
};