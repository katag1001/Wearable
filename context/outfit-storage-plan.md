# Outfit storage - Plan A: same outfits, stored leaner

**Status 2026-12-17: steps 1-5 BUILT (uncommitted). Migration RUN on the
dev database 2026-12-17** (31 outfits; old indexes dropped; plan index
partial and used by all three plan queries - checked with explain()).
Code comments are marked `OUTFIT-STORAGE`. Tests pass. Test wardrobe
(batch 15) rerun: same 3,159 outfits and scores; a stored outfit is
**352 B (was ~890 B)** before indexes. Still to do: user commits + server
deploys, then run the script once more (the old server may have saved
old-style outfits meanwhile - it only changes those), then delete it.
The per-outfit figure in context/cost-plan.md (and its page) is still
the old ~1.4 KB.

Made 2026-12-17. Goal: store every outfit (Match / PendingMatch) in far
fewer bytes, with nothing changing for the user and no limit on outfits.
Plans B (optional layers/coats inside one outfit) and C (compact candidate
list) come later.

## Where the bytes go today

Measured on the 103-piece test wardrobe (results-batch-15, real matching,
in memory): ~3,190 outfits, **~890 B of data + ~760 B of indexes each**.

| Part | Bytes | Fix |
|---|---|---|
| tags (≈10 names as text) | ~251 | 2 - codes |
| unused interaction fields stored as 0 / false / null / [] | ~290 | 1 - leave out |
| topCount, bottomCount, onepieceCount, outerCount, hasOuter, type | ~123 | 3 - delete |
| clothesKey (+ its index) | ~80 | 4 - short hash |
| colors, patterns (names) | ~92 | 2 - codes |
| 7 indexes, 3 of them useless | ~760 | 5 - clean up |

Expected after A: **~330 B data + ~350 B indexes ≈ 0.7 KB an outfit
(was ~1.65 KB): about 60% less.**

## 1. Leave unused fields out

Fields that are only ever set by the user or by wear/plan/reject:
`favourite, userMade, userEdited, noTights, tights, basedOn, collections,
footwear, plannedFor, timesWorn, timesWornThisYear, wornYear, lastWornDate,
rejectedCount, lastRejectedDate`.

- **Automatic outfits are saved without them** when they hold their
  default. One helper (`server/utils/storedMatch.js`): builds each outfit
  with `new Match(doc)` (so casting, setters and validation still run),
  sets `clothesKey`, takes the plain object, drops every field above that
  equals its default, and inserts with `insertMany(..., { lean: true })`
  (Mongoose would otherwise add the defaults back).
- Used by `matchService.saveMatchesBestFirst` (new items, new coats,
  coats over a user's outfit, and rebuilds into PendingMatch) and by the
  rebuild swap (`outfitRebuildService.swapInRebuiltOutfits`, which moves
  PendingMatch docs into Match - also lean, so they stay sparse).
- **Schema defaults stay**, so every outfit read through Mongoose still
  shows `favourite: false`, `timesWorn: 0`, `footwear: []` and so on -
  the app and the server code see exactly what they see now.
- Checked: every database filter on these fields already works with a
  missing field (`$ne: true`, `lastWornDate: null`, `"plannedFor.0":
  {$exists: false}` ...); the few `.lean()` reads already use `|| []` or
  only truthiness.
- Known and accepted: when an outfit is saved with `.save()` after the
  user does something to it (plan, wear, edit...), Mongoose writes its
  defaults back. Those outfits are few - the untouched ones stay small.
- Season flags (`spring`...) are **required** and stay stored.
- User-made outfits keep being saved as now (few, and always "touched").

## 2. Tags, colours and patterns as codes

- New append-only lists, `server/constants/outfitLabelCodes.js`: one
  array each for tags, colours and patterns; a name's code is its place
  in the array. **Never reorder or remove** - a new name goes on the end,
  a renamed one keeps its place. A spec checks every name in
  `shared/occasionTags.json`, `shared/colors.json` and the stored pattern
  list has a code, so adding Mustard (or a tag) without a code fails the
  tests.
- Match schema: `tags`, `colors`, `patterns` become arrays of numbers,
  each element with a setter (name -> code, codes pass through) and the
  array with a getter (codes -> names). Schema options
  `toJSON` / `toObject`: `{ getters: true, virtuals: false }`.
- Checked offline with Mongoose 9.10.2: new docs, `$set` updates, and
  filters (`{tags: "Errands"}`, `$in`, `$all`) all turn names into codes
  automatically; reads and `res.json` give names back. So matching,
  Today, tag feedback, the edit page, filters and the app all keep using
  names - nothing changes for them.
- Changes needed:
  - **My Outfits search** (`matchQueryService.buildSearchCondition`): the
    regex can't search numbers - find which tag / colour / pattern names
    match the search text first, then `$in` their codes.
  - **Filter lists** (`?tags=`, `?colors=`, `?patterns=`): unknown names
    are dropped before the query (a cast error would otherwise be a 500;
    today they just match nothing).
  - No code pushes into these arrays in place (checked) - with the
    getter that would be lost; reassigning is fine. A comment says so.
- Cost: turning ~10 codes per outfit into names is a list lookup - well
  under a millisecond for Today's 150 outfits; reads get a little faster
  as there are fewer bytes.

## 3. Delete the leftover fields

`type` (always "match"), `topCount`, `bottomCount`, `onepieceCount`,
`outerCount`, `hasOuter`. Nothing reads them (searched server, core,
mobile, web). Removed from the schema, `outfitEvaluator.describeOutfit`,
`matchRefreshService` (ROLE_COUNT_FIELDS and the `type` entry of
ITEM_FIELD_TO_OUTFIT_FIELDS) and the specs that expect them.

## 4. clothesKey as a short hash

`server/utils/clothesKey.js`: still the sorted ids joined, then SHA-256,
first 16 characters of base64url (96 bits) - ~80 B down to ~16 B, and the
unique `userId + clothesKey` index shrinks with it. Same rule: the same
outfit can never be saved twice. Everything goes through this one
function, so callers don't change. `matchClothesKey.spec.js` updated.

## 5. Indexes

- Remove `index: true` from `userId` - every query on `userId` alone can
  use the `userId + score` index (a compound index serves any query on its
  first field).
- `userId + plannedFor.date` becomes **partial** (only outfits that are
  planned). Check with `explain()` that the plan queries still use it; if
  not, add `$exists: true` to their `plannedFor.date` condition.
- Kept: `_id`, `userId + score + _id`, `userId + clothesKey` (unique),
  partial `userId + plannedFor.date`.
- Dropped by `syncIndexes()` (step 6): `userId_1`, and the two left in
  Atlas from old schemas - `userId_1__id_-1` (2026-10-06 paging) and
  `userId_1_favourite_-1_score_-1__id_-1` (2026-10-23 ratings).
- PendingMatch is a clone of the schema, so it gets all of this too.

## 6. Existing outfits (test data) - one-off script

`server/scripts/migrateOutfitStorage.js`, run once **after the server
change is deployed** (old docs would otherwise not be found by code
filters and their keys wouldn't dedupe). For Match and PendingMatch:

- names -> codes in tags / colors / patterns (reports any name with no
  code, e.g. a retired tag, and drops it);
- clothesKey recomputed with the hash;
- `$unset` the 6 deleted fields, and every field from step 1 that holds
  its default;
- then `Match.syncIndexes()` and `PendingMatch.syncIndexes()`;
- prints sizes before / after (`$collStats`).

It doesn't rematch or rescore anything. Deleted after it has run
(one-off script rule).

## 7. Checks

- `npm run test:server`, specs updated: outfitEvaluator, matchClothesKey,
  matchQueryService, matchRefreshService, matchService, plus the new
  codes spec and a storedMatch spec (defaults left out, codes stored,
  names read back).
- In-memory run of the test wardrobe again: same outfits and scores as
  before, smaller docs.
- After the migration: sizes, `explain()` on the Today, My Outfits and
  Plan queries, and a quick look in the app (Today, My Outfits search +
  tag filter, an outfit's tags, Plan).
- Update the unit figure in `context/cost-plan.md` (~1.4 KB per outfit)
  with the new measurement.

## Order

1. Code: 3, 4, 2, 1, 5 (each with its specs), then the migration script.
2. User reviews and commits; server deploys.
3. Run the migration (user's go-ahead), check, delete the script.
No new APK or eas update: the app gets the same JSON as before.

## Follow-up 2026-12-17: items and leftovers (ITEM-TAGS) - BUILT, migrated

Code comments are marked `ITEM-TAGS`. Run on the dev database with
`server/scripts/migrateItemStorage.js --confirm` (one-off).

- **Item tags as codes:** clothes `tags` + `possibleTags` and footwear
  `tags` use the same append-only TAG_CODES as outfits
  (`labelCodeField("tags")`, toJSON / toObject getters). Raw reads put the
  names back with `itemView` / `decodeLabels`: the clothes and footwear
  filter options (distinct), the Today shoe list
  (`footwearControllers` lean), the planned shoe on the Plan list and the
  temperature refresh's lean wardrobe. Tag filters drop names with no code
  (`knownLabels`).
- **Matching speed:** reading tags through the getter millions of times
  slowed matching ~35%, so `processMatches` / `addOutersToOutfit` turn the
  wardrobe into plain objects once (`plainItem`). Test wardrobe: 2.1 s
  (was ~4.9 s on documents before this work), same 3,159 outfits.
- **Indexes:** no userId-only index on clothes, footwear or match scores
  (their compound indexes start with userId). Dropped by the script.
- **Today `scoreBreakdown`** removed (test-only): no longer saved; the
  score itself (todayScoreService) is unchanged.
- **Preferences `favouriteColourFamilies`** removed from the saved data
  (not in the schema since 2026-12-06).
- **`footwearscores`** collection (empty, model removed in 2cb42fd) dropped.

Both migration scripts are kept until the server is deployed: run each
once more then (the old deployed code may have saved old-style data
meanwhile), then delete them.
