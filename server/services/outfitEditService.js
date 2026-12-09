// server/services/outfitEditService.js
//
// Editing an outfit's items and shoes by hand (the outfit screen's pencil,
// which opens Build outfit with the outfit already picked). The rules:
//
//  - Only the shoes changed: the same outfit - nothing else changes. A
//    newly picked pair goes to the front of its shoes; unticking the pair
//    it started with takes that pair off (Today then picks shoes for it).
//  - The clothes changed, and the outfit has never been worn
//    (hasWearHistory):
//     - that set of clothes isn't an outfit yet: this outfit changes in
//       place - described again from its new items (temperature, tags,
//       seasons, tights), user-made, scored
//       USER_MADE_SCORE (FAVOURITE_OUTFIT_SCORE if it's a favourite). It
//       keeps its favourite, plans, collections and place on Today.
//     - it is: that outfit is used instead and this one is deleted. It
//       becomes user-made (its score never drops), keeps its own wear
//       history, and takes this one's favourite, plans, collections,
//       place on Today and shoes (the picked pair first).
//  - The clothes changed, and the outfit has been worn: it's kept exactly
//    as it was. The edit is a new user-made outfit - or the outfit those
//    clothes already make - with no wear history of its own. It takes the
//    plans not yet worn, the collections (they come off the kept outfit -
//    context/collections.md) and the place on Today (unless the outfit was worn
//    today - then Today is left alone), and only the picked pair of shoes.
//  - The outfit the edit ends up as, if it's on Today and isn't worn
//    today, is checked against today's weather again
//    (todaySelectionService.todayFitOf) and comes off today's list
//    (hidden, as "too hot" does - nothing takes its place) if it no longer
//    fits. It's never on the list twice.
//  - Its pairs learn from it, as a hand-built outfit's do
//    (matchScoreService.js). Taking an item out teaches nothing - the
//    broken heart is for that.
//
// No messages for any of it: the user just sees the outfit they made.

const { Match, Clothes, Footwear, Today } = require("../models/AllModels.js");
const { clothesKey } = require("../utils/clothesKey.js");
const { getColorRules } = require("../utils/colorPalettes.js");
const {
  USER_MADE_SCORE,
  FAVOURITE_OUTFIT_SCORE,
} = require("../constants/scoring.js");
const { describeOutfit } = require("./outfitEvaluator.js");
const {
  getBaselineMatrixForUser,
  getUserMatchingPreferences,
  recordOutfitCreated,
  recordOutfitClaimed,
} = require("./matchScoreService.js");
const { uniqueIds, withShoeFirst } = require("./matchFootwearService.js");
const { isValidId } = require("./queryHelpers.js");
const { resolveTodayStart } = require("./matchRejectionService.js");
const { todayFitOf } = require("./todaySelectionService.js");
const { TODAY_BUILD_CLOTHES_FIELDS } = require("./dayOutfitService.js");

/* -------------------- Pure rules -------------------- */

// Whether the outfit has ever been worn: worn at least once, a last-worn
// date, or a planned day that was worn.
const hasWearHistory = (match) =>
  (match.timesWorn || 0) > 0 ||
  match.lastWornDate != null ||
  (match.plannedFor || []).some((day) => day.worn);

const wornSince = (match, todayStart) =>
  match.lastWornDate != null && new Date(match.lastWornDate) >= todayStart;

// The shoe change the edit page asked for, from `footwear` in the body:
// undefined - no change; a shoe id - that pair picked; null - the pair it
// started with unticked.
const shoeChangeOf = (footwear) => {
  if (footwear === undefined) return { kind: "none" };
  if (footwear === null) return { kind: "unticked" };
  return isValidId(footwear) ? { kind: "picked", id: String(footwear) } : { kind: "none" };
};

// The outfit's shoes after the change. `startedWith`: the pair the edit
// page started with ticked (its first), unticked by "unticked".
const shoesAfter = (footwear = [], change, startedWith = null) => {
  const list = footwear.map(String);

  if (change.kind === "picked") return withShoeFirst(list, change.id);
  if (change.kind === "unticked" && startedWith) {
    return list.filter((id) => id !== String(startedWith));
  }
  return list;
};

// A merge's shoes: the picked pair first, then the outfit's own, then the
// edited one's (less the pair unticked).
const mergedShoes = ({ target = [], edited = [], change, startedWith = null }) =>
  shoesAfter(uniqueIds([...target, ...edited]), change, startedWith);

// The score of an outfit edited in place - only its favourite counts
// besides being user-made.
const editedInPlaceScore = (match) =>
  Math.max(USER_MADE_SCORE, match.favourite ? FAVOURITE_OUTFIT_SCORE : 0);

// The score of an outfit the edit claims - it never drops.
const claimedScore = (match) =>
  Math.max(USER_MADE_SCORE, match.score || 0, match.favourite ? FAVOURITE_OUTFIT_SCORE : 0);

// Both outfits' collections, each once.
const withCollections = (own = [], taken = []) => {
  const seen = new Set(own.map(String));

  return [...own, ...taken.filter((id) => !seen.has(String(id)))];
};

// The edited outfit's plans that move to the outfit the edit becomes:
// every one for an outfit never worn, otherwise those not worn yet.

const movablePlans = (plannedFor = [], worn) =>
  worn ? plannedFor.filter((day) => !day.worn) : plannedFor;

/* -------------------- Today -------------------- */

// Moves the edited outfit's place on Today to `targetId` (dropping it if
// the target is on the list already), then checks the target against
// today's weather. `today`: { min_temp_today, max_temp_today } from the
// client, or null (no forecast - it isn't checked); nor is a target worn
// today. Returns whether the target is on today's list afterwards.
const updateTodayList = async ({ userId, fromId, target, today, todayStart, temperature }) => {
  const targetId = target._id;

  if (String(fromId) !== String(targetId)) {
    const targetListed = await Today.exists({ userId, matchId: targetId });

    if (targetListed) {
      await Today.deleteMany({ userId, matchId: fromId });
    } else {
      await Today.updateMany({ userId, matchId: fromId }, { $set: { matchId: targetId } });
    }
  }

  const entries = await Today.find({ userId, matchId: targetId, hidden: { $ne: true } });

  if (!entries.length) return false;

  const hasWeather =
    typeof today?.min_temp_today === "number" && typeof today?.max_temp_today === "number";

  if (!hasWeather || wornSince(target, todayStart)) return true;

  await target.populate("clothes", TODAY_BUILD_CLOTHES_FIELDS);

  const fit = todayFitOf(
    target,
    { min: today.min_temp_today, max: today.max_temp_today },
    temperature
  );

  await Today.updateMany(
    { _id: { $in: entries.map((entry) => entry._id) } },
    { $set: fit ? { withTights: fit.withTights } : { hidden: true } }
  );

  return Boolean(fit);
};

/* -------------------- The edit -------------------- */

// The user's own shoe among `change`, or no change.
const ownedShoeChange = async (userId, change) => {
  if (change.kind !== "picked") return change;

  const owned = await Footwear.exists({ _id: change.id, userId });

  return owned ? change : { kind: "none" };
};

// `clothesIds`: the edited outfit's clothes; `footwear`: shoeChangeOf's
// input; `today`: { min_temp_today, max_temp_today, today_start } or
// null. Resolves null if there's no such outfit, { error } for bad input,
// else { matchId, deletedId, today } - `deletedId` the edited outfit if
// it was deleted, `today` null when Today was left alone, else
// { fromId, onList }: the edited outfit's place on Today now belongs to
// matchId, which is (onList) or isn't on today's list.
const editOutfit = async ({ userId, matchId, clothesIds, footwear, today = null }) => {
  if (!isValidId(matchId)) return null;

  const original = await Match.findOne({ _id: matchId, userId });

  if (!original) return null;

  const ids = uniqueIds((Array.isArray(clothesIds) ? clothesIds : []).filter(isValidId));

  if (!ids.length) return { error: "Choose at least one item." };

  const change = await ownedShoeChange(userId, shoeChangeOf(footwear));
  const startedWith = original.footwear?.[0] ?? null;

  // Only the shoes.
  if (clothesKey(ids) === original.clothesKey) {
    original.footwear = shoesAfter(original.footwear, change, startedWith);
    await original.save();

    return { matchId: original._id, deletedId: null, today: null, clothesChanged: false };
  }

  const clothes = await Clothes.find({ _id: { $in: ids }, userId });

  if (clothes.length !== ids.length) {
    return { error: "One or more clothing items could not be found." };
  }

  const todayStart = resolveTodayStart(today?.today_start);
  const worn = hasWearHistory(original);
  const wornToday = wornSince(original, todayStart);

  const [existing, preferences, baselineMatrix] = await Promise.all([
    Match.findOne({ userId, clothesKey: clothesKey(ids) }),
    getUserMatchingPreferences(userId),
    getBaselineMatrixForUser(userId),
  ]);

  const describe = () =>
    describeOutfit(clothes, {
      isUserMade: true,
      temperaturePreference: preferences.temperature,
      gender: preferences.gender,
      colorRules: getColorRules(preferences.colour),
      formalityMixing: preferences.formalityMixing,
    });

  const plans = movablePlans(original.plannedFor, worn);
  let target;

  if (existing) {
    const wasUserMade = !!existing.userMade;

    existing.userMade = true;

    if (!worn) {
      existing.favourite = existing.favourite || !!original.favourite;
      existing.footwear = mergedShoes({
        target: existing.footwear,
        edited: original.footwear,
        change,
        startedWith,
      });
    } else {
      existing.footwear = shoesAfter(existing.footwear, change);
    }

    existing.plannedFor = [...(existing.plannedFor || []), ...plans];
    existing.collections = withCollections(existing.collections, original.collections);
    existing.score = claimedScore(existing);
    target = existing;

    if (!wasUserMade) await recordOutfitClaimed(userId, clothes, baselineMatrix);
  } else if (!worn) {
    // In place - it has no wear history to reset.
    Object.assign(original, describe());
    original.footwear = shoesAfter(original.footwear, change, startedWith);
    original.userMade = true;
    original.score = editedInPlaceScore(original);
    target = original;

    await recordOutfitCreated(userId, clothes, baselineMatrix);
  } else {
    target = new Match({
      ...describe(),
      userId,
      userMade: true,
      score: USER_MADE_SCORE,
      footwear: change.kind === "picked" ? [change.id] : [],
      plannedFor: plans,
      collections: original.collections || [],
    });

    await recordOutfitCreated(userId, clothes, baselineMatrix);
  }

  // The plans and collections that moved come off the outfit that's kept.
  const movedCollections = (original.collections || []).length > 0;

  if (worn && target !== original && (plans.length || movedCollections)) {
    original.plannedFor = original.plannedFor.filter((day) => day.worn);
    original.collections = [];
    await original.save();
  }

  await target.save();

  // Worn today: that's the outfit Today shows - leave it alone.
  const todayResult = wornToday
    ? null
    : {
        fromId: original._id,
        onList: await updateTodayList({
          userId,
          fromId: original._id,
          target,
          today,
          todayStart,
          temperature: preferences.temperature,
        }),
      };

  const deleted = !worn && target !== original;

  if (deleted) await Match.deleteOne({ _id: original._id, userId });

  // clothesChanged: the outfit it ends up as is user-made, so the
  // controller puts the user's outer outers over it
  // (matchService.addOutersToOutfit).
  return {
    matchId: target._id,
    deletedId: deleted ? original._id : null,
    today: todayResult,
    clothesChanged: true,
  };
};

module.exports = {
  hasWearHistory,
  shoeChangeOf,
  shoesAfter,
  mergedShoes,
  editedInPlaceScore,
  claimedScore,
  movablePlans,
  editOutfit,
};
