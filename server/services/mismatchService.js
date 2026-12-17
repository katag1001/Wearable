// server/services/mismatchService.js
//
// "Mismatch" - the broken heart on the Today page or on an outfit's
// expanded card: the user picks two clothing items from the outfit that
// should never be worn together.
//
//  - Each item's `mismatchedWith` gets the other's id, and automatic
//    matching never pairs them again (areMismatched, used by
//    matchService.pairsWithAll and outfitEvaluator.validateOutfit - the
//    checks are in mismatchRules.js). This is the one thing the user does
//    that changes what can be matched - the matrix compatibility check
//    itself still never reads it.
//  - Every outfit with both items is deleted, with its Today entries -
//    except favourites, outfits the user built, outfits in one of the
//    user's collections and outfits planned for a day (Plan tab - added
//    2026-12-17, so a plan never disappears silently), which stay (the
//    outfit on screen too). Worn and hand-edited outfits are deleted: unlike the
//    automatic rematching (matchProtection.js), this is the user saying
//    the items don't go together. If the outfit on screen is kept, it's
//    hidden from today's list instead.
//  - Their subtype pair's personal adjustment drops by
//    LEARNING_DELTAS.mismatched (constants/scoring.js). Nothing else in the
//    outfit changes.
//  - With "Always mismatch [these] with [those]" ticked (`alwaysForSubtypes`)
//    the same goes for the two subtypes: every outfit with an item of each
//    is deleted (same favourite / user-built rule), and the subtype pair's
//    score drops to at most MISMATCHED_SUBTYPE_PAIR_SCORE - under the pair
//    gate, so automatic matching stops pairing them. Nothing is added to
//    other items' `mismatchedWith`, so user-built outfits with the pair can
//    lift the score back and the subtypes can match again.
//
// Outfits the user builds never check mismatches. Deleting an item takes
// it off every other item's list (forgetMismatches).

const { Clothes, Match, Today } = require("../models/AllModels.js");
const { isValidId } = require("./queryHelpers.js");
const { deleteMatches } = require("./matchLifecycleService.js");
const {
  getBaselineMatrixForUser,
  recordMismatch,
  capSubtypePairScore,
} = require("./matchScoreService.js");
const { MISMATCHED_SUBTYPE_PAIR_SCORE } = require("../constants/scoring.js");

/* -------------------- Marking a mismatch -------------------- */

// The two clothing ids from the request, if they're two different items
// in the outfit; otherwise null.
function parseMismatchPair(clothesIds, outfitClothes) {
  if (!Array.isArray(clothesIds) || clothesIds.length !== 2) {
    return null;
  }

  const pair = clothesIds.map(String);
  const inOutfit = new Set(outfitClothes.map(String));

  if (pair[0] === pair[1] || !pair.every((id) => isValidId(id) && inOutfit.has(id))) {
    return null;
  }

  return pair;
}

// The outfits to delete: every one with both items, apart from favourites,
// user-built ones, those in a collection and planned ones.
function mismatchedOutfitsFilter(userId, pair) {
  return {
    userId,
    clothes: { $all: pair },
    favourite: { $ne: true },
    userMade: { $ne: true },
    // In one of the user's collections (context/collections.md).
    "collections.0": { $exists: false },
    // Planned for a day on the Plan tab.
    "plannedFor.0": { $exists: false },
  };
}

// "Always mismatch": the outfits to delete are every one with an item of
// each subtype (`idsA`, `idsB` - the user's clothes of each), apart from
// favourites, user-built ones, those in a collection and planned ones.
function mismatchedSubtypesFilter(userId, idsA, idsB) {
  return {
    userId,
    $and: [{ clothes: { $in: idsA } }, { clothes: { $in: idsB } }],
    favourite: { $ne: true },
    userMade: { $ne: true },
    // In one of the user's collections (context/collections.md).
    "collections.0": { $exists: false },
    // Planned for a day on the Plan tab.
    "plannedFor.0": { $exists: false },
  };
}

// Whether "Always mismatch" applies to these two items - not for two of
// the same subtype, which are never matched together anyway.
function appliesToSubtypes(itemA, itemB) {
  return Boolean(itemA.subtype && itemB.subtype && itemA.subtype !== itemB.subtype);
}

async function idsOfSubtype(userId, subtype) {
  const clothes = await Clothes.find({ userId, subtype }).select("_id");
  return clothes.map((item) => item._id);
}

// Returns { deletedMatchIds } (the outfit on screen among them unless it's
// a favourite, user-built, in a collection or planned), or { notFound: true } / { invalid: true }.
async function markMismatch(userId, matchId, clothesIds, { alwaysForSubtypes = false } = {}) {
  const match = await Match.findOne({ _id: matchId, userId }).select("clothes");

  if (!match) {
    return { notFound: true };
  }

  const pair = parseMismatchPair(clothesIds, match.clothes);

  if (!pair) {
    return { invalid: true };
  }

  const items = await Clothes.find({ _id: { $in: pair }, userId });

  if (items.length !== 2) {
    return { invalid: true };
  }

  const [itemA, itemB] = items;

  await Clothes.bulkWrite([
    {
      updateOne: {
        filter: { _id: itemA._id, userId },
        update: { $addToSet: { mismatchedWith: itemB._id } },
      },
    },
    {
      updateOne: {
        filter: { _id: itemB._id, userId },
        update: { $addToSet: { mismatchedWith: itemA._id } },
      },
    },
  ]);

  const forSubtypes = alwaysForSubtypes && appliesToSubtypes(itemA, itemB);

  const filter = forSubtypes
    ? mismatchedSubtypesFilter(
        userId,
        await idsOfSubtype(userId, itemA.subtype),
        await idsOfSubtype(userId, itemB.subtype)
      )
    : mismatchedOutfitsFilter(userId, pair);

  const outfits = await Match.find(filter).select("_id");
  const deletedMatchIds = outfits.map((outfit) => outfit._id);

  if (deletedMatchIds.length) {
    await deleteMatches({ _id: { $in: deletedMatchIds }, userId });
    await Today.deleteMany({ userId, matchId: { $in: deletedMatchIds } });
  }

  if (!deletedMatchIds.some((id) => id.equals(match._id))) {
    await Today.updateMany({ userId, matchId: match._id }, { $set: { hidden: true } });
  }

  const baselineMatrix = await getBaselineMatrixForUser(userId);

  await recordMismatch(userId, itemA, itemB, baselineMatrix);

  if (forSubtypes) {
    await capSubtypePairScore(userId, itemA, itemB, MISMATCHED_SUBTYPE_PAIR_SCORE, baselineMatrix);
  }

  return { deletedMatchIds: deletedMatchIds.map(String) };
}

/* -------------------- Deleting an item -------------------- */

async function forgetMismatches(userId, itemId) {
  await Clothes.updateMany(
    { userId, mismatchedWith: itemId },
    { $pull: { mismatchedWith: itemId } }
  );
}

module.exports = {
  parseMismatchPair,
  mismatchedOutfitsFilter,
  mismatchedSubtypesFilter,
  appliesToSubtypes,
  markMismatch,
  forgetMismatches,
};
