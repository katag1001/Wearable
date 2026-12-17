// server/controllers/collectionControllers.js
//
// The user's outfit collections (context/collections.md): listing,
// making, renaming and deleting them, and putting outfits in or taking
// them out. The list lives on Preferences.collections; each outfit lists
// the ids of those it's in (Match.collections). Only for choosing outfits -
// nothing here touches matching or scores. The rules:
// services/collectionService.js.

const mongoose = require("mongoose");

const { Match, Preferences } = require("../models/AllModels.js");
const { COLLECTION_LIMIT } = require("../constants/collections.js");
const { CLOTHES_CARD_FIELDS } = require("../services/matchQueryService.js");
const { isValidId } = require("../services/queryHelpers.js");
const { outfitView } = require("../utils/storedMatch.js");
const {
  cleanCollectionName,
  collectionDayValue,
  isNameTaken,
  sortCollections,
  uniqueIds,
} = require("../services/collectionService.js");

const WEEK_DAYS = [
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
];

const badRequest = (res, message = "Invalid input data.") =>
  res.status(400).json({ message, success: false });

const notFound = (res) =>
  res.status(404).json({ message: "Collection not found.", success: false });

const nameTaken = (res) =>
  res.status(409).json({ message: "You already have a collection with that name.", success: false });

const serverError = (res, err) => {
  console.error(err);

  return res.status(500).json({ message: "Internal server error.", success: false });
};

const collectionsOf = async (userId) =>
  (await Preferences.findOne({ userId }).select("collections").lean())?.collections ?? [];

const findCollection = (collections, id) =>
  isValidId(id) ? collections.find((collection) => String(collection._id) === String(id)) : null;

// { _id, name } as the app gets it.
const shown = (collection) => ({ _id: collection._id, name: collection.name });

// GET /collections - every collection, alphabetical, with its outfit
// count and cover (its best-scored outfit, clothes populated for the
// card, or null).
exports.listCollections = async (req, res) => {
  const userId = req.user?.userId;

  try {
    const collections = sortCollections(await collectionsOf(userId));

    const listed = await Promise.all(
      collections.map(async (collection) => {
        const [count, cover] = await Promise.all([
          Match.countDocuments({ userId, collections: collection._id }),
          Match.findOne({ userId, collections: collection._id })
            .sort({ score: -1, _id: -1 })
            .populate("clothes", CLOTHES_CARD_FIELDS)
            .lean(),
        ]);

        // OUTFIT-STORAGE: a lean outfit - names and defaults put back.
        return { ...shown(collection), count, cover: outfitView(cover) };
      })
    );

    return res.json({ collections: listed });
  } catch (err) {
    return serverError(res, err);
  }
};

// POST /collections { name } - a new, empty collection. 409 if the name is
// taken. Responds { collection: { _id, name } }.
exports.createCollection = async (req, res) => {
  const userId = req.user?.userId;
  const name = cleanCollectionName(req.body?.name);

  if (!name) return badRequest(res);

  try {
    const collections = await collectionsOf(userId);

    if (isNameTaken(collections, name)) return nameTaken(res);

    if (collections.length >= COLLECTION_LIMIT) {
      return badRequest(res, `You can have up to ${COLLECTION_LIMIT} collections.`);
    }

    const collection = { _id: new mongoose.Types.ObjectId(), name, createdAt: new Date() };

    await Preferences.updateOne(
      { userId },
      { $push: { collections: collection }, $setOnInsert: { userId } },
      { upsert: true }
    );

    return res.status(201).json({ collection: shown(collection) });
  } catch (err) {
    return serverError(res, err);
  }
};

// PUT /collections/:id { name } - renames it. 409 if the name is taken.
exports.renameCollection = async (req, res) => {
  const userId = req.user?.userId;
  const name = cleanCollectionName(req.body?.name);

  if (!name) return badRequest(res);

  try {
    const collections = await collectionsOf(userId);
    const collection = findCollection(collections, req.params.id);

    if (!collection) return notFound(res);
    if (isNameTaken(collections, name, collection._id)) return nameTaken(res);

    await Preferences.updateOne(
      { userId, "collections._id": collection._id },
      { $set: { "collections.$.name": name } }
    );

    return res.json({ collection: { _id: collection._id, name } });
  } catch (err) {
    return serverError(res, err);
  }
};

// DELETE /collections/:id - the outfits stay, just out of it; weekdays
// defaulting to it go back to no tag.
exports.deleteCollection = async (req, res) => {
  const userId = req.user?.userId;

  try {
    const collections = await collectionsOf(userId);
    const collection = findCollection(collections, req.params.id);

    if (!collection) return notFound(res);

    const dayValue = collectionDayValue(collection._id);
    const preferences = await Preferences.findOne({ userId }).select(WEEK_DAYS.join(" ")).lean();
    const clearDays = Object.fromEntries(
      WEEK_DAYS.filter((day) => preferences?.[day] === dayValue).map((day) => [day, null])
    );

    await Promise.all([
      Preferences.updateOne(
        { userId },
        {
          $pull: { collections: { _id: collection._id } },
          ...(Object.keys(clearDays).length ? { $set: clearDays } : {}),
        }
      ),
      Match.updateMany({ userId, collections: collection._id }, { $pull: { collections: collection._id } }),
    ]);

    return res.json({ success: true });
  } catch (err) {
    return serverError(res, err);
  }
};

// PUT /collections/:id/outfits { add: [matchIds], remove: [matchIds] } -
// only the user's own outfits change. Responds { count } (outfits in it
// now).
exports.changeCollectionOutfits = async (req, res) => {
  const userId = req.user?.userId;
  const add = uniqueIds(req.body?.add);
  const remove = uniqueIds(req.body?.remove);

  if (!add.length && !remove.length) return badRequest(res);

  try {
    const collection = findCollection(await collectionsOf(userId), req.params.id);

    if (!collection) return notFound(res);

    await Promise.all([
      add.length
        ? Match.updateMany(
            { userId, _id: { $in: add } },
            { $addToSet: { collections: collection._id } }
          )
        : null,
      remove.length
        ? Match.updateMany(
            { userId, _id: { $in: remove.filter((id) => !add.includes(id)) } },
            { $pull: { collections: collection._id } }
          )
        : null,
    ]);

    const count = await Match.countDocuments({ userId, collections: collection._id });

    return res.json({ count });
  } catch (err) {
    return serverError(res, err);
  }
};
