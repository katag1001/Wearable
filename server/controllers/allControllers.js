const validator = require("validator");
// ACCOUNT: passwords, login tokens and emails (context/account-and-passwords-plan.md).
const {
  hashPassword,
  newPasswordProblem,
  passwordMatches,
  signLoginToken,
} = require("../services/passwordService.js");
const { checkLoginToken, tokenFromHeader } = require("../services/sessionService.js");
const { normalizeEmail } = require("../utils/normalizeEmail.js");

const { User, Match, PendingMatch, Today, Clothes, Preferences, Footwear } = require("../models/AllModels.js");
const { processMatches, addOutersToOutfit } = require("../services/matchService");
const { waitUntil } = require("@vercel/functions");
const { deleteAllFootwearForUser } = require("./footwearControllers.js");
const {
  deleteReplacedImage,
  destroyItemImages,
  imageProblem,
} = require("../services/imageService.js");
const { deleteUserFiles } = require("../services/photoService.js");
const { withPhotoMask } = require("../services/photoMaskService.js"); // PHOTO-MASK
const { pickFields } = require("../services/requestFields.js");
const { savedPattern } = require("../services/patternLevelService.js");
const {
  CLOTHING_FIELDS,
  MATCH_FIELDS,
  WORN_SNAPSHOT_FIELDS,
} = require("../constants/editableFields.js");
const { describeOutfit } = require("../services/outfitEvaluator.js");
const {
  getBaselineMatrixForUser,
  getUserMatchingPreferences,
  recordOutfitCreated,
  recordOutfitClaimed,
  recordOutfitFavourited,
  wipeUserScores,
} = require("../services/matchScoreService.js");
const { USER_MADE_SCORE } = require("../constants/scoring.js");
const {
  preferencesAfter,
  planPreferenceChange,
  rebuildItemsFor,
} = require("../services/preferenceChangeService.js");
const {
  continueOutfitRebuild,
  getOutfitRebuild,
  rebuildStatus,
  startOutfitRebuild,
} = require("../services/outfitRebuildService.js");
const { getColorRules } = require("../utils/colorPalettes.js");
const { decodeLabels } = require("../utils/outfitLabels.js"); // OUTFIT-STORAGE
const {
  findPage,
  parseIdList,
  isValidId,
  HIGHEST_SCORE_FIRST,
} = require("../services/queryHelpers.js");
const {
  CLOTHES_CARD_FIELDS,
  parseMatchQuery,
  buildMatchFilter,
  findClothesIdsMatchingSearch,
  groupClothesByType,
} = require("../services/matchQueryService.js");
const {
  parseClothingQuery,
  buildClothingFilter,
  groupSubtypesByType,
} = require("../services/clothingQueryService.js");
const { deleteMatches } = require("../services/matchLifecycleService.js");
const { markMismatch, forgetMismatches } = require("../services/mismatchService.js");
const { isManualEdit } = require("../services/matchProtection.js");
const { cleanLayout, cleanBackground } = require("../services/outfitLayoutService.js");
const { editOutfit } = require("../services/outfitEditService.js");
const {
  isTemperatureFeel,
  applyTemperatureFeedback,
} = require("../services/temperatureFeedbackService.js");
const { isTightsScope, applyTightsFeedback } = require("../services/tightsFeedbackService.js");
const { isTag, applyTagFeedback } = require("../services/tagFeedbackService.js");
const {
  changedMatchingFields,
  refreshMatchesForItem,
} = require("../services/matchRefreshService.js");
const { todayFitOf, fitsToday } = require("../services/todaySelectionService.js"); // WEATHER-NOTES: fitsToday
const { hasEnoughForTag, reorderForTag } = require("../services/todayTagService.js");
const { withUserLock } = require("../services/userLock.js");
const { OCCASION_TAGS } = require("../constants/occasionTags.js");
const { DEFAULT_TODAY_TAG, SMALL_WARDROBE_PIECES } = require("../constants/todayOutfits.js");
const {
  resolveTodayStart,
  applyRejection,
  undoRejection,
  keepRejectedOutOfTop,
} = require("../services/matchRejectionService.js");
const { applyFavouriteScore } = require("../services/matchFavouriteService.js");
const { dislikeMatch } = require("../services/dislikeService.js");
const { countWear, wearClothes } = require("../services/wearService.js");
const { setMatchShoes, withShoeFirst } = require("../services/matchFootwearService.js");
const { applyDuePlans, isPlanDate } = require("../services/planService.js");
const { selectCollectionForDay } = require("../services/collectionDayService.js");
const {
  currentTodayCollection,
  findCollection,
  loadTodayCollectionPreferences,
  weekdayCollection,
} = require("../services/todayCollectionService.js");
const {
  selectOutfitsForDay,
  todayScorer,
  TODAY_BUILD_CLOTHES_FIELDS,
  TODAY_CLOTHES_FIELDS,
} = require("../services/dayOutfitService.js");

// Matching runs after the response is sent. waitUntil keeps the Vercel
// function alive until it finishes (up to the function's max duration);
// outside Vercel it does nothing and the promise simply runs on.
function matchInBackground(item, allItems) {
  waitUntil(
    processMatches(item, allItems)
      .then(() => console.log("Match processing completed."))
      .catch((err) => console.error("Match processing failed:", err.message))
  );
}

// The user's outer outers put over an outfit they've just made or edited
// (matchService.addOutersToOutfit), after the response, like matching.
function outersInBackground(userId, matchId) {
  waitUntil(
    addOutersToOutfit(userId, matchId)
      .catch((err) => console.error("Adding outer layers failed:", err.message))
  );
}


/* -------------------- AUTH HELPER -------------------- */

// Also sends the user's first name, so a session restored on app start
// has it ("" if the account has none, or the database can't be reached).
// A token from before a password change is refused with SESSION_ENDED
// (services/sessionService.js).
exports.verify_token = async (req, res) => {
let result;

try {
result = await checkLoginToken(tokenFromHeader(req.headers.authorization), "firstName");
} catch (err) {
console.error("verify_token: couldn't check the login -", err.message);
return res.status(500).json({ ok: false, message: "Couldn't check your login. Please try again." });
}

if (!result.ok) {
return res.status(result.status).json(result.body);
}

return res.json({ ok: true, decoded: result.decoded, firstName: result.user.firstName || "" });
};

/* -------------------- USER CONTROLLERS -------------------- */

// The same limit as the User schema's firstName.
const MAX_FIRST_NAME_LENGTH = 50;

exports.createItemregister = async (req, res) => {
  const { password, password2 } = req.body;
  // ACCOUNT: lowercase, so capitals can't make a second account.
  const email = normalizeEmail(req.body.email);
  const firstName =
    typeof req.body.firstName === "string" ? req.body.firstName.trim() : "";

  if (!firstName || !email || !password || !password2) {
    return res.status(400).json({
      ok: false,
      message: "All fields required",
    });
  }

  if (firstName.length > MAX_FIRST_NAME_LENGTH) {
    return res.status(400).json({
      ok: false,
      message: `First name must be ${MAX_FIRST_NAME_LENGTH} characters or fewer`,
    });
  }

  // ACCOUNT: the new-password rules (8+ characters, matching).
  const passwordProblem = newPasswordProblem(password, password2);

  if (passwordProblem) {
    return res.status(400).json({
      ok: false,
      message: passwordProblem,
    });
  }

  if (!validator.isEmail(email)) {
    return res.status(400).json({
      ok: false,
      message: "Invalid email",
    });
  }

  try {
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        ok: false,
        message: "User exists!",
      });
    }

    // Create the user
    await User.create({
      email,
      password: await hashPassword(password),
      firstName,
    });

    return res.json({
      ok: true,
      message: "Successfully registered",
    });

  } catch (error) {
    console.error("❌ Registration error:", error);

    return res.status(500).json({
      ok: false,
      message: "Registration failed",
      error: error.message,
    });
  }
};

exports.deleteUser = async (req, res) => {
  const userId = req.user?.userId;

  if (!userId) {
    return res.status(401).json({
      ok: false,
      message: "Unauthorized",
    });
  }

  try {
    // 1. Find all clothing items belonging to the user
    const clothes = await Clothes.find({ userId }).select(
      "_id imageKey"
    );

    // 2. Delete all clothing photos (failures are logged)
    for (const item of clothes) {
      await destroyItemImages(item, "account deleted");
    }

    // 3. Delete all matches belonging to the user (and any an unfinished
    // outfit rebuild found)
    await Match.deleteMany({ userId });
    await PendingMatch.deleteMany({ userId });

    // 4. Delete all Today entries belonging to the user
    await Today.deleteMany({ userId });

    // 5. Delete all clothes belonging to the user
    await Clothes.deleteMany({ userId });

    // 6. Delete all footwear (and its images) belonging to the user
    await deleteAllFootwearForUser(userId);

    // 6b. Delete every other file of theirs in photo storage (uploads and
    // photos never saved to an item)
    await deleteUserFiles(userId);

    // 7. Delete the user's preferences
    await Preferences.deleteOne({ userId });

    // 8. Finally delete the user
    const deletedUser = await User.findByIdAndDelete(userId);

    if (!deletedUser) {
      return res.status(404).json({
        ok: false,
        message: "User not found",
      });
    }

    return res.json({
      ok: true,
      message: "User and all associated data deleted successfully",
    });

  } catch (error) {
    console.error("❌ Delete user error:", error);

    return res.status(500).json({
      ok: false,
      message: "Failed to delete user",
      error: error.message,
    });
  }
};

// The password length is NOT checked here - older short passwords still
// work; the 8-character rule is only for setting a new one.
exports.login = async (req, res) => {
const { password } = req.body;
const email = normalizeEmail(req.body.email); // ACCOUNT

if (!email || !password) {
return res.status(400).json({ ok: false, message: "All fields are required" });
}

if (!validator.isEmail(email)) {
return res.status(400).json({ ok: false, message: "Invalid email provided" });
}

try {
const user = await User.findOne({ email });
if (!user) {
return res.status(401).json({ ok: false, message: "Invalid credentials" });
}

const match = await passwordMatches(password, user.password);
if (!match) {
  return res.status(401).json({ ok: false, message: "Invalid credentials" });
}

// ACCOUNT: carries the user's tokenVersion (services/passwordService.js).
const token = signLoginToken(user);

return res.json({
  ok: true,
  message: "welcome back",
  token,
  email: user.email,
  firstName: user.firstName || "",
});

} catch (error) {
return res.status(500).json({ ok: false, error: error.message });
}
};

/* -------------------- CLOTHING CONTROLLERS -------------------- */

exports.createItem = async (req, res) => {
const userId = req.user?.userId;
const { name, type } = req.body;

console.log("[add clothing] server: request received", { userId, name, type, body: req.body });

if (!userId) {
console.log("[add clothing] server: stopped - no userId");
return res.status(401).json({ error: "Unauthorized" });
}

if (!type) {
console.log("[add clothing] server: stopped - missing type");
return res.status(400).json({ error: "Missing type" });
}

try {
const fields = pickFields(req.body, CLOTHING_FIELDS);

// A 2+ colour piece called Plain is saved as Simple, before it's matched.
fields.pattern = savedPattern(fields.pattern, fields.colors);

const existingItem = await Clothes.findOne({
name: String(name ?? ""),
type: String(type),
userId,
});

if (existingItem) {
  console.log("[add clothing] server: stopped - duplicate of", existingItem._id);
  // 409 so the client treats it as a failed save (shows the error and
  // cleans up the image it just uploaded) rather than "Item created".
  return res.status(409).json({
    error: "You already have an item with this name and type",
    item: existingItem,
  });
}

const imageError = await imageProblem(fields, userId);
if (imageError) {
  return res.status(409).json({ error: imageError });
}

const item = new Clothes({
  // PHOTO-MASK: with its photo's clothing mask (services/photoMaskService.js).
  ...(await withPhotoMask(fields)),
  userId,
});

await item.save();

console.log("[add clothing] server: saved item", item._id);

const allItems = await Clothes.find({ userId });

console.log("[add clothing] server: starting background matching against", allItems.length, "items");

matchInBackground(item, allItems);

return res.json({ ...item.toObject(), processing: true });

} catch (error) {
console.error("[add clothing] server: FAILED", error);
return res.status(500).json({ error: error.message });
}
};

// Without ?page= this returns every item as a plain array (used by Build
// Outfits and Stats). With ?page= it returns one page of the filtered
// items plus counts - see server/services/clothingQueryService.js.
exports.getAllItems = async (req, res) => {
const userId = req.user?.userId;

if (!userId) {
return res.status(401).json({ error: "Unauthorized" });
}

try {
if (req.query.page === undefined) {
const items = await Clothes.find({ userId });
return res.json(items);
}

const filters = parseClothingQuery(req.query);

const result = await findPage({
Model: Clothes,
userId,
filter: buildClothingFilter(userId, filters),
paging: filters,
listKey: "items",
});

return res.json(result);
} catch (error) {
return res.status(500).json({ error: error.message });
}
};

// The choices shown in the My Clothes filter panel, worked out on the
// server so the page doesn't need every item to build them.
exports.getClothingFilterOptions = async (req, res) => {
const userId = req.user?.userId;

if (!userId) {
return res.status(401).json({ error: "Unauthorized" });
}

try {
const [colors, patterns, tags, typesAndSubtypes] = await Promise.all([
Clothes.distinct("colors", { userId }),
Clothes.distinct("pattern", { userId }),
Clothes.distinct("tags", { userId }),
Clothes.find({ userId }).select("type subtype").lean(),
]);

return res.json({
colors,
patterns,
tags,
subtypesByType: groupSubtypesByType(typesAndSubtypes),
});
} catch (error) {
return res.status(500).json({ error: error.message });
}
};

exports.getItemById = async (req, res) => {
const userId = req.user?.userId;

try {
const item = await Clothes.findOne({
_id: req.params.id,
userId,
});

if (!item) return res.json({ message: "Item not found" });

return res.json(item);

} catch (error) {
return res.status(500).json({ error: error.message });
}
};

exports.updateItem = async (req, res) => {
const userId = req.user?.userId;
const { id } = req.params;

try {
const existingItem = await Clothes.findOne({
_id: id,
userId,
});

if (!existingItem) {
return res.json({ message: "Item not found" });
}

const fields = pickFields(req.body, CLOTHING_FIELDS);

// New colours or pattern: Simple / Plain is worked out again from both.
if (fields.pattern !== undefined || fields.colors !== undefined) {
  fields.pattern = savedPattern(fields.pattern ?? existingItem.pattern, fields.colors ?? existingItem.colors);
}

const imageError =
  fields.imageKey !== undefined && fields.imageKey !== existingItem.imageKey
    ? await imageProblem(fields, userId, { exceptId: existingItem._id })
    : null;

if (imageError) {
  return res.status(409).json({ error: imageError });
}

const updatedItem = await Clothes.findOneAndUpdate(
{ _id: id, userId },
// PHOTO-MASK: a new photo gets its clothing mask (was { $set: fields }).
{ $set: await withPhotoMask(fields, existingItem.imageKey) },
{ new: true, runValidators: true }
);

// A new image was uploaded - the old one is no longer used.
await deleteReplacedImage(existingItem, updatedItem);

// Only a change to a field matching reads (not e.g. the name) re-checks the
// item's outfits and searches for new ones.
const changedFields = changedMatchingFields(existingItem, updatedItem);

if (changedFields.length) {
  try {
    await refreshMatchesForItem(updatedItem, changedFields);
  } catch (error) {
    console.error("Match refresh failed:", error.message);
  }

  const allItems = await Clothes.find({ userId });

  matchInBackground(updatedItem, allItems);
}

return res.json(updatedItem);

} catch (error) {
return res.status(500).json({ error: error.message });
}
};

exports.deleteItem = async (req, res) => {
  const userId = req.user?.userId;
  const { id } = req.params;

  try {
    const item = await Clothes.findOne({
      _id: id,
      userId,
    });

    console.log("item found:", !!item);

    if (!item) {
      return res.status(404).json({
        error: "Item not found",
      });
    }

    console.log("Deleting its photo...");
    await destroyItemImages(item, "item deleted");

    console.log("Deleting matches...");
    await deleteMatches({ clothes: item._id, userId });
    await forgetMismatches(userId, item._id);

    console.log("Deleting clothing...");
    await Clothes.deleteOne({
      _id: id,
      userId,
    });

    console.log("DELETE SUCCESS");

    return res.json({
      message: "Item, image, and related matches deleted successfully",
    });

  } catch (error) {
    console.error("DELETE CLOTHING ERROR:", error);
    console.error("Stack:", error.stack);

    return res.status(500).json({
      error: error.message,
    });
  }
};


/* -------------------- MATCH CONTROLLERS -------------------- */

// The pair of shoes picked in Build Outfit (`footwear`: ids - one pair, the
// first) goes to the front of the outfit's shoes, which Today then shows
// first with it; any shoes it had stay behind it
// (services/matchFootwearService.js). Returns the match to send back.
const withPickedShoes = async (userId, match, footwearIds) => {
  if (!Array.isArray(footwearIds) || !footwearIds.length) return match;

  const previous = (match.footwear || []).map(String);
  const footwear = await setMatchShoes(userId, match._id, withShoeFirst(previous, footwearIds[0]));

  if (footwear) match.footwear = footwear;

  return match;
};

// Body: `clothes` (ids), optionally `footwear` (shoe ids, best first).
exports.createMatch = async (req, res) => {
  const userId = req.user?.userId;

  if (!userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const clothesIds = parseIdList(req.body?.clothes).sort();

    if (!clothesIds.length) {
      return res.status(400).json({ error: "Choose at least one item." });
    }

    // Check if this exact match already exists
    const existingMatches = await Match.find({
      userId,
      clothes: { $size: clothesIds.length },
    }).select("clothes userMade footwear");

    const duplicate = existingMatches.find((match) => {
      const existingClothes = match.clothes
        .map((id) => id.toString())
        .sort();

      return (
        existingClothes.length === clothesIds.length &&
        existingClothes.every((id, index) => id === clothesIds[index])
      );
    });

    // Built before, now with shoes: the shoes go on the existing outfit
    // instead (`shoesAdded`), rather than an error.
    if (duplicate?.userMade && Array.isArray(req.body?.footwear) && req.body.footwear.length) {
      const withShoes = await withPickedShoes(userId, duplicate.toObject(), req.body.footwear);

      return res.json({ ...withShoes, shoesAdded: true });
    }

    // The existing outfit's id comes back too, so the Plan tab can plan
    // it instead.
    if (duplicate?.userMade) {
      return res.status(409).json({ error: "Match already exists.", matchId: duplicate._id });
    }

    // Get clothing items so we can describe the finished outfit
    const clothes = await Clothes.find({
      _id: { $in: clothesIds },
      userId,
    });

    if (clothes.length !== clothesIds.length) {
      return res.status(400).json({
        error: "One or more clothing items could not be found.",
      });
    }

    const baselineMatrix = await getBaselineMatrixForUser(userId);

    // Building an outfit the app already suggested claims it: it becomes
    // user-made, gets the flat user-made score, and its pairs learn from it.
    if (duplicate) {
      const claimed = await Match.findByIdAndUpdate(
        duplicate._id,
        { $set: { userMade: true, score: USER_MADE_SCORE } },
        { new: true, runValidators: true }
      );

      await recordOutfitClaimed(userId, clothes, baselineMatrix);
      outersInBackground(userId, claimed._id);

      return res.json(await withPickedShoes(userId, claimed, req.body?.footwear));
    }

    // Manual outfits are never rejected - describeOutfit only computes
    // descriptive fields here (temperature, tags, role counts, etc.),
    // it never validates compatibility/colour/pattern.
    const { temperature, gender, colour, formalityMixing } = await getUserMatchingPreferences(userId);

    const described = describeOutfit(clothes, {
      isUserMade: true,
      temperaturePreference: temperature,
      gender,
      colorRules: getColorRules(colour),
      formalityMixing,
    });

    // Only the checked clothes come from the request (in `described`).
    const match = new Match({
      ...described,
      userId,
      userMade: true,
      score: USER_MADE_SCORE,
    });

    await match.save();

    await recordOutfitCreated(userId, clothes, baselineMatrix);
    outersInBackground(userId, match._id);

    return res.json(await withPickedShoes(userId, match, req.body?.footwear));

  } catch (error) {
    // Saved by a matching run between the duplicate check and this save
    // (Match.clothesKey is unique per user).
    if (error.code === 11000) {
      return res.status(409).json({ error: "Match already exists." });
    }

    return res.status(500).json({ error: error.message });
  }
};

// The outfit cards show the outfit's first shoe with its clothes, if it
// has any: each match gets `cardShoe` ({ _id, name, imageKey, type } or
// null). `footwear` itself stays a list of ids.
const withCardShoes = async (userId, matches) => {
  const firstIds = matches.map((match) => match.footwear?.[0]).filter(Boolean);

  if (!firstIds.length) return matches.map((match) => ({ ...match, cardShoe: null }));

  const shoes = await Footwear.find({ _id: { $in: firstIds }, userId })
    .select("name imageKey type")
    .lean();
  const byId = new Map(shoes.map((shoe) => [String(shoe._id), shoe]));

  return matches.map((match) => ({
    ...match,
    cardShoe: byId.get(String(match.footwear?.[0])) ?? null,
  }));
};

// Without ?page= this returns every match as a plain array (used by Stats).
// With ?page= it returns one page of the filtered matches plus counts -
// see server/services/matchQueryService.js for the supported filters.
exports.getAllMatches = async (req, res) => {
const userId = req.user?.userId;

try {
if (req.query.page === undefined) {
const matches = await Match.find({ userId }).populate("clothes");
return res.json(matches);
}

const filters = parseMatchQuery(req.query);

const matchingClothesIds = await findClothesIdsMatchingSearch(
Clothes,
userId,
filters.search
);

const result = await findPage({
Model: Match,
userId,
filter: buildMatchFilter(userId, filters, matchingClothesIds),
paging: filters,
listKey: "matches",
sort: HIGHEST_SCORE_FIRST,
prepare: (query) => query.populate("clothes", CLOTHES_CARD_FIELDS),
});

result.matches = await withCardShoes(userId, result.matches);

return res.json(result);
} catch (error) {
return res.status(500).json({ error: error.message });
}
};

// The choices shown in the My Outfits filter panel, worked out on the
// server so the page doesn't need every match to build them.
exports.getMatchFilterOptions = async (req, res) => {
const userId = req.user?.userId;

try {
const [colors, patterns, tags, clothesIds] = await Promise.all([
Match.distinct("colors", { userId }),
Match.distinct("patterns", { userId }),
Match.distinct("tags", { userId }),
Match.distinct("clothes", { userId }),
]);

const clothes = await Clothes.find({ _id: { $in: clothesIds }, userId })
.select(CLOTHES_CARD_FIELDS)
.lean();

// OUTFIT-STORAGE: distinct gives the stored codes - back to names.
return res.json({
colors: decodeLabels("colors", colors),
patterns: decodeLabels("patterns", patterns),
tags: decodeLabels("tags", tags),
clothesByCategory: groupClothesByType(clothes),
});
} catch (error) {
return res.status(500).json({ error: error.message });
}
};

exports.getMatchById = async (req, res) => {
const userId = req.user?.userId;

try {
const match = await Match.findOne({
_id: req.params.id,
userId,
}).populate("clothes");

return res.json(match);

} catch (error) {
return res.status(500).json({ error: error.message });
}
};

exports.updateMatch = async (req, res) => {
  const userId = req.user?.userId;

  try {
    const match = await Match.findOne({
      _id: req.params.id,
      userId,
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found",
      });
    }

    // Only the fields in MATCH_FIELDS (plus the wear values when undoing
    // "worn today") come from the request. Score, rejection fields,
    // clothes and owner are only ever changed by the server (favouriting
    // sets the score - matchFavouriteService.js).
    const {
      restoreSnapshot,
      clothesSnapshots,
      undoRejection: shouldUndoRejection,
    } = req.body || {};

    const matchFields = pickFields(
      req.body,
      restoreSnapshot ? [...MATCH_FIELDS, ...WORN_SNAPSHOT_FIELDS] : MATCH_FIELDS
    );

    const wasFavourite = !!match.favourite;

    // Changing anything on the edit page protects the outfit from the app's
    // automatic rematching (matchProtection.js).
    if (!restoreSnapshot && isManualEdit(match, matchFields)) {
      match.userEdited = true;
    }

    // Update match fields
    Object.assign(match, matchFields);

    const favouriteChanged =
      typeof matchFields.favourite === "boolean" &&
      matchFields.favourite !== wasFavourite;

    if (favouriteChanged) {
      applyFavouriteScore(match);
    }

    if (restoreSnapshot) {

      // Restore the exact prior values for the match (no increment)
      await match.save();

      // Restore the exact prior values for each affected clothing item
      if (Array.isArray(clothesSnapshots) && clothesSnapshots.length) {

        await Promise.all(
          clothesSnapshots
            .filter((snapshot) => isValidId(snapshot?.clothesId))
            .map((snapshot) =>
              Clothes.updateOne(
                { _id: snapshot.clothesId, userId },
                { $set: pickFields(snapshot, WORN_SNAPSHOT_FIELDS) }
              )
            )
        );
      }

    } else {

      // If outfit was marked as worn, update its wear counts
      // (services/wearService.js).
      if (req.body.lastWornDate) {
        countWear(match, req.body.lastWornDate);

        // Wearing an outfit rejected earlier today takes the rejection back.
        if (shouldUndoRejection) {
          undoRejection(match);
        }
      }

      await match.save();

      // If outfit was marked as worn, update all clothes in the outfit -
      // with the match's copy of the date, already turned into a Date by
      // save().
      if (req.body.lastWornDate) {
        await wearClothes(userId, match.clothes, match.lastWornDate);
      }
    }

    // Favouriting raises every pair in the outfit; unfavouriting leaves the
    // pair scores alone.
    if (favouriteChanged && match.favourite) {
      const clothes = await Clothes.find({ _id: { $in: match.clothes }, userId });
      const baselineMatrix = await getBaselineMatrixForUser(userId);

      await recordOutfitFavourited(userId, clothes, baselineMatrix);
    }

    // Return populated match
    const updatedMatch = await Match.findById(match._id)
      .populate("clothes");

    return res.json(updatedMatch);

  } catch (error) {
    return res.status(500).json({
      error: error.message,
    });
  }
};

// The outfit's items and shoes, edited by hand (Build outfit opened from
// the outfit screen's pencil) - the rules are services/outfitEditService.js.
// Body: `clothes` (ids), `footwear` (a shoe id picked, null for the pair
// it started with unticked, left out for no change), and optionally
// today's weather as /today/create takes it (min_temp_today,
// max_temp_today, today_start), to check the outfit against Today again.
// Responds { match (populated), deletedId, today } - see editOutfit.
exports.editMatch = async (req, res) => {
  const userId = req.user?.userId;

  try {
    const body = req.body || {};
    const result = await editOutfit({
      userId,
      matchId: req.params.id,
      clothesIds: body.clothes,
      footwear: body.footwear,
      today: {
        min_temp_today: body.min_temp_today,
        max_temp_today: body.max_temp_today,
        today_start: body.today_start,
      },
    });

    if (!result) {
      return res.status(404).json({ message: "Match not found" });
    }

    if (result.error) {
      return res.status(400).json({ error: result.error });
    }

    const match = await Match.findById(result.matchId).populate("clothes");

    if (result.clothesChanged) {
      outersInBackground(userId, result.matchId);
    }

    return res.json({ match, deletedId: result.deletedId, today: result.today });
  } catch (error) {
    // Saved by a matching run between the check and this save
    // (Match.clothesKey is unique per user).
    if (error.code === 11000) {
      return res.status(409).json({ error: "Match already exists." });
    }

    return res.status(500).json({ error: error.message });
  }
};

// Scrolling past an outfit on the Today page. Counts at most once per
// outfit per day - a second call the same day returns the match unchanged.
exports.rejectMatch = async (req, res) => {
  const userId = req.user?.userId;

  try {
    const match = await Match.findOne({
      _id: req.params.id,
      userId,
    });

    if (!match) {
      return res.status(404).json({
        message: "Match not found",
      });
    }

    const todayStart = resolveTodayStart(req.body?.todayStart);

    if (applyRejection(match, todayStart)) {
      await match.save();
    }

    return res.json({
      _id: match._id,
      rejectedCount: match.rejectedCount,
      lastRejectedDate: match.lastRejectedDate,
    });

  } catch (error) {
    return res.status(500).json({
      error: error.message,
    });
  }
};

// "Dislike this outfit" under the broken heart (Today or the outfit
// screen): the outfit is deleted with its Today entries, whatever it is
// (services/dislikeService.js). Returns { deleted: true }.
exports.dislikeMatch = async (req, res) => {
  const userId = req.user?.userId;

  if (!isValidId(req.params.id)) {
    return res.status(404).json({ message: "Match not found" });
  }

  try {
    if (!(await dislikeMatch(userId, req.params.id))) {
      return res.status(404).json({ message: "Match not found" });
    }

    return res.json({ deleted: true });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// "Too hot" / "too cold" on the Today page: moves the outfit's range a
// degree (WEATHER-FEEDBACK-FIT: only if it fits today's weather) and hides
// it from today's list (temperatureFeedbackService.js).
// Body: { feel: "too_hot" | "too_cold" }.
exports.giveTemperatureFeedback = async (req, res) => {
  const userId = req.user?.userId;
  const feel = req.body?.feel;

  if (!isTemperatureFeel(feel)) {
    return res.status(400).json({ message: "Invalid feedback." });
  }

  if (!isValidId(req.params.id)) {
    return res.status(404).json({ message: "Match not found" });
  }

  try {
    const range = await applyTemperatureFeedback(userId, req.params.id, feel);

    if (!range) {
      return res.status(404).json({ message: "Match not found" });
    }

    return res.json({ _id: req.params.id, ...range });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// "Can't wear this with tights" on the Today page (tightsFeedbackService.js).
// Body: { scope: "outfit" | "item" }. Returns the ids of every outfit
// hidden from today's list.
exports.giveTightsFeedback = async (req, res) => {
  const userId = req.user?.userId;
  const scope = req.body?.scope;

  if (!isTightsScope(scope)) {
    return res.status(400).json({ message: "Invalid feedback." });
  }

  if (!isValidId(req.params.id)) {
    return res.status(404).json({ message: "Match not found" });
  }

  try {
    const result = await applyTightsFeedback(userId, req.params.id, scope);

    if (result.notFound) {
      return res.status(404).json({ message: "Match not found" });
    }

    if (result.invalid) {
      return res.status(400).json({ message: "This outfit has no skirt, dress or shorts." });
    }

    return res.json({ hiddenMatchIds: result.hiddenMatchIds });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// The outfit as arranged in the app's outfit builder
// (services/outfitLayoutService.js). Body: { layout, background } - the
// pieces, or null to go back to the automatic rows; the background's id,
// null to take it off, or left out to keep it. Saving marks the outfit
// userEdited, so rematching leaves it alone. Returns { layout, background,
// userEdited }.
exports.saveMatchLayout = async (req, res) => {
  const userId = req.user?.userId;

  if (!isValidId(req.params.id)) {
    return res.status(404).json({ message: "Match not found" });
  }

  try {
    const match = await Match.findOne({ _id: req.params.id, userId }).select(
      "clothes userEdited background"
    );

    if (!match) {
      return res.status(404).json({ message: "Match not found" });
    }

    const { layout, error } = cleanLayout(req.body?.layout, match);
    const { background, error: backgroundError } = cleanBackground(req.body?.background);

    if (error || backgroundError) {
      return res.status(400).json({ message: error || backgroundError });
    }

    const set = { userEdited: true };
    const unset = {};

    if (layout) set.layout = layout;
    else unset.layout = 1;

    if (background) set.background = background;
    else if (background === null) unset.background = 1;

    await Match.updateOne(
      { _id: match._id, userId },
      { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) }
    );

    return res.json({
      layout,
      background: background === undefined ? match.background ?? null : background,
      userEdited: true,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// "Not appropriate for [tag]" on the Today page: the tag comes off the
// outfit, which is hidden from today's list (tagFeedbackService.js).
// Body: { tag }. Returns { removed } - false if it didn't have the tag.
exports.giveTagFeedback = async (req, res) => {
  const userId = req.user?.userId;
  const tag = req.body?.tag;

  if (!isTag(tag)) {
    return res.status(400).json({ message: "Invalid feedback." });
  }

  if (!isValidId(req.params.id)) {
    return res.status(404).json({ message: "Match not found" });
  }

  try {
    const result = await applyTagFeedback(userId, req.params.id, tag);

    if (result.notFound) {
      return res.status(404).json({ message: "Match not found" });
    }

    return res.json({ removed: result.removed });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

// "Mismatch" on the Today page: two clothing items from this outfit are
// never matched again, and the outfits with both are deleted
// (mismatchService.js). Body: { clothesIds: [id, id], alwaysForSubtypes }
// - alwaysForSubtypes (optional) does the same for the two items'
// subtypes. Returns the ids of every outfit deleted.
exports.mismatchMatch = async (req, res) => {
  const userId = req.user?.userId;

  if (!isValidId(req.params.id)) {
    return res.status(404).json({ message: "Match not found" });
  }

  try {
    const result = await markMismatch(userId, req.params.id, req.body?.clothesIds, {
      alwaysForSubtypes: req.body?.alwaysForSubtypes === true,
    });

    if (result.notFound) {
      return res.status(404).json({ message: "Match not found" });
    }

    if (result.invalid) {
      return res.status(400).json({ message: "Choose two items from this outfit." });
    }

    return res.json({ deletedMatchIds: result.deletedMatchIds });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

exports.deleteMatch = async (req, res) => {
const userId = req.user?.userId;

try {
await deleteMatches({ _id: req.params.id, userId });

return res.json({ message: "Match deleted" });

} catch (error) {
return res.status(500).json({ error: error.message });
}
};

// Deletes the outfits the user ticked on the matches page. Like a single
// delete, it leaves the pair scores alone (matchLifecycleService.js).
exports.deleteManyMatches = async (req, res) => {
const userId = req.user?.userId;
const ids = parseIdList(req.body?.ids);

if (!ids.length) {
return res.status(400).json({ error: "No matches selected" });
}

try {
const { deletedCount } = await deleteMatches({ _id: { $in: ids }, userId });

return res.json({
  message: `Deleted ${deletedCount} matches`,
  deletedCount,
});

} catch (error) {
return res.status(500).json({ error: error.message });
}
};

exports.deleteMatchesByPiece =async (req, res) => {
const userId = req.user?.userId;
const { pieceId } = req.body;

try {
const { deletedCount } = await deleteMatches(
  { clothes: pieceId, userId }
);

return res.json({
  message: `Deleted ${deletedCount} matches`,
});

} catch (error) {
return res.status(500).json({ error: error.message });
}
};

/* -------------------- TODAY CONTROLLERS -------------------- */

const WEEK_DAYS = [
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
];

// Today's tag from the weekly preferences, for the user's weekday (sent by
// the client - "today" is the user's local day), spelt as the outfit tags
// are. DEFAULT_TODAY_TAG if none is set, or the one set is no longer a tag.
const getTodayTag = async (userId, dayOfWeek) => {
  if (!WEEK_DAYS.includes(dayOfWeek)) return DEFAULT_TODAY_TAG;

  const preferences = await Preferences.findOne({ userId }).select(dayOfWeek).lean();
  const wanted = (preferences?.[dayOfWeek] || "").trim().toLowerCase();

  return OCCASION_TAGS.find((tag) => tag.toLowerCase() === wanted) || DEFAULT_TODAY_TAG;
};

// The day's temperatures, as /today/create and /today/tag take them.
// (Older apps also send season_today; it's ignored.)
const isValidTodayWeather = ({ min_temp_today, max_temp_today }) =>
  typeof min_temp_today === "number" &&
  typeof max_temp_today === "number";

// Builds today's outfit list - once per day. A second device (or a second
// visit with its storage cleared) gets the list already built, so every
// device shows the same outfits in the same order. Lists built before
// ranking moved to the server (no rank) are rebuilt.
//
// The weather tiers, ranking, notice and cap:
// services/todaySelectionService.js.
exports.createToday = async (req, res) => {
  const userId = req.user?.userId;

  try {
    const {
      min_temp_today,
      max_temp_today,
      today_start,
      day_of_week,
      today_date,
    } = req.body;

    if (!isValidTodayWeather(req.body)) {
      return res.status(400).json({
        message: "Invalid input data.",
        success: false,
      });
    }

    const todayStart = resolveTodayStart(today_start);

    // One build per user at a time - requests arriving together would
    // otherwise each see "no list yet" and each save a full list.
    const result = await withUserLock(userId, async () => {
      // Planned days up to today become worn ones first
      // (services/planService.js) - every call, so a plan made for today
      // after the list was built still counts. `today_date` is the user's
      // local date; older apps don't send it.
      const plannedWorn = isPlanDate(today_date)
        ? await applyDuePlans({ userId, todayDate: today_date, todayStart })
        : null;

      const built = await buildToday({ userId, todayStart, day_of_week, min_temp_today, max_temp_today });

      return { ...built, plannedWorn };
    });

    return res.json(result);
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      message: "Internal server error.",
      success: false,
    });
  }
};

// The build itself, run under withUserLock. Returns the response body.
// `todayTag`: a tag picked for today in place of the weekly one
// (changeTodayTag). `collectionId`: a collection picked for today
// (context/collections.md). With neither, the weekday's default - a tag,
// or a collection. `rebuild`: build again even though today's list
// exists - outfits hidden today ("too hot" etc.) stay hidden.
const buildToday = async ({
  userId,
  todayStart,
  day_of_week,
  min_temp_today,
  max_temp_today,
  todayTag = null,
  collectionId = null,
  rebuild = false,
}) => {
    const alreadyBuilt =
      !rebuild &&
      (await Today.exists({
        userId,
        dateCreated: { $gte: todayStart },
        rank: { $ne: null },
      }));

    if (alreadyBuilt) {
      return {
        message: "Today's outfits are already built.",
        success: true,
        alreadyBuilt: true,
      };
    }

    const hiddenIds = rebuild
      ? await Today.distinct("matchId", { userId, hidden: true, dateCreated: { $gte: todayStart } })
      : [];

    const todayRange = { min: min_temp_today, max: max_temp_today };

    // From a collection: the one picked, else (no tag picked) the
    // weekday's default, if it's one (services/todayCollectionService.js).
    const collectionPreferences = todayTag
      ? null
      : await loadTodayCollectionPreferences(userId);
    const collection = collectionId
      ? findCollection(collectionPreferences?.collections, collectionId)
      : weekdayCollection(collectionPreferences, day_of_week);

    const { rows, notice, breakdownOf, noteOf } = collection
      ? await collectionRowsForToday({ userId, collection, todayRange, todayStart, hiddenIds })
      : await tagRowsForToday({ userId, todayRange, todayStart, hiddenIds, day_of_week, todayTag });

    await Promise.all([
      // A rebuild keeps today's hidden entries, so they stay hidden.
      Today.deleteMany(
        rebuild
          ? { userId, $or: [{ hidden: { $ne: true } }, { dateCreated: { $lt: todayStart } }] }
          : { userId }
      ),
      Preferences.updateOne(
        { userId },
        {
          $set: {
            todayNotice: { level: notice?.level ?? null, band: notice?.band ?? null, builtAt: new Date() },
            todayCollection: { id: collection?._id ?? null, builtAt: new Date() },
          },
        },
        { upsert: true }
      ),
    ]);

    if (!rows.length) {
      return {
        message: "No matching outfits found for today.",
        success: true,
        matchesFound: false,
      };
    }

    const inserted = await Today.insertMany(
      rows.map(({ match, withTights, outsideWeather, fitsToday }, rank) => ({
        userId,
        matchId: match._id,
        rank,
        withTights,
        outsideWeather,
        // WEATHER-NOTES (new): a collection's rows fit unless outside it.
        fitsToday: fitsToday ?? !outsideWeather,
        scoreBreakdown: breakdownOf(match),
        trendNote: noteOf(match),
      }))
    );

    return {
      message: `${inserted.length} outfits saved.`,
      success: true,
      matchesFound: true,
    };
};

// Today's list for a tag (the picked one, else the weekday's): { rows:
// [{ match, withTights, outsideWeather, fitsToday }], notice, breakdownOf, noteOf }.
const tagRowsForToday = async ({ userId, todayRange, todayStart, hiddenIds, day_of_week, todayTag }) => {
  // Picking is shared with the Plan tab (services/dayOutfitService.js);
  // saving the list is Today's alone.
  const { chosen, notice, breakdownOf, trendNoteOf: noteOf, temperature } =
    await selectOutfitsForDay({
      userId,
      todayRange,
      todayTag: todayTag ?? (await getTodayTag(userId, day_of_week)),
      leaveOut: hiddenIds,
    });

  // Outfits rejected in the last few days are kept out of the top places.
  // WEATHER-NOTES: within the outfits that fit today and within the rest,
  // so none that doesn't fit moves up among them (was over the whole list).
  const fits = (match) => fitsToday(match, todayRange, temperature);
  const rows = [
    ...keepRejectedOutOfTop(chosen.filter(fits), todayStart),
    ...keepRejectedOutOfTop(chosen.filter((match) => !fits(match)), todayStart),
  ].map((match) => ({
    match,
    withTights: todayFitOf(match, todayRange, temperature).withTights,
    outsideWeather: false,
    fitsToday: fits(match),
  }));

  return { rows, notice, breakdownOf, noteOf };
};

// Today's list from a collection (services/collectionDayService.js): the
// outfits that fit the weather first - recently rejected ones kept out of
// their top places - then the rest. No few-outfits notice.
const collectionRowsForToday = async ({ userId, collection, todayRange, todayStart, hiddenIds }) => {
  const { ordered, breakdownOf, trendNoteOf: noteOf } = await selectCollectionForDay({
    userId,
    collectionId: collection._id,
    todayRange,
    leaveOut: hiddenIds,
  });

  const rowOf = new Map(ordered.map((row) => [row.match, row]));
  const fitting = ordered.filter((row) => !row.outsideWeather).map((row) => row.match);
  const outside = ordered.filter((row) => row.outsideWeather);

  const rows = [
    ...keepRejectedOutOfTop(fitting, todayStart).map((match) => rowOf.get(match)),
    ...outside,
  ];

  return { rows, notice: null, breakdownOf, noteOf };
};

// Another tag for today, picked on the Today tab - today only, the weekly
// preferences don't change (services/todayTagService.js). With enough
// outfits with the tag already in today's list it's re-ordered for the
// tag; otherwise it's built again for it, from the same weather as
// /today/create. Responds { rebuilt }; the client then fetches /today/get.
//
// Body: `tag` (an occasion tag) or `collectionId` (one of the user's
// collections - context/collections.md: always built again, from the
// collection only), plus createToday's min_temp_today, max_temp_today and
// today_start. A tag picked while today's list is a collection's is
// always built again too.
exports.changeTodayTag = async (req, res) => {
  const userId = req.user?.userId;

  try {
    const { tag, collectionId, min_temp_today, max_temp_today, today_start } = req.body;

    const wanted = typeof tag === "string" ? tag.trim().toLowerCase() : "";
    const todayTag = OCCASION_TAGS.find((name) => name.toLowerCase() === wanted);

    if ((!todayTag && !collectionId) || !isValidTodayWeather(req.body)) {
      return res.status(400).json({
        message: "Invalid input data.",
        success: false,
      });
    }

    const todayStart = resolveTodayStart(today_start);
    const collectionPreferences = await loadTodayCollectionPreferences(userId);

    if (collectionId) {
      const collection = findCollection(collectionPreferences?.collections, collectionId);

      if (!collection) {
        return res.status(404).json({ message: "Collection not found.", success: false });
      }

      await withUserLock(userId, () =>
        buildToday({
          userId,
          todayStart,
          min_temp_today,
          max_temp_today,
          collectionId: collection._id,
          rebuild: true,
        })
      );

      return res.json({ success: true, rebuilt: true });
    }

    const wasCollection = Boolean(currentTodayCollection(collectionPreferences, todayStart));

    const rebuilt = await withUserLock(userId, async () => {
      const entries = await Today.find({
        userId,
        hidden: { $ne: true },
        dateCreated: { $gte: todayStart },
        rank: { $ne: null },
      }).populate({ path: "matchId", populate: { path: "clothes", select: TODAY_BUILD_CLOTHES_FIELDS } });

      // An outfit deleted since the list was built has no match left.
      const shown = entries.filter((entry) => entry.matchId);
      const matches = shown.map((entry) => entry.matchId);

      if (!wasCollection && hasEnoughForTag(matches, todayTag)) {
        // WEATHER-FIRST: the day's weather too, so outfits that fit stay first.
        const { scoreOf, temperature } = await todayScorer(userId);
        const ordered = reorderForTag({
          matches,
          todayTag,
          todayRange: { min: min_temp_today, max: max_temp_today },
          temperaturePreference: temperature,
          scoreOf,
          todayStart,
        });
        const entryOf = new Map(shown.map((entry) => [entry.matchId, entry]));

        await Today.bulkWrite(
          ordered.map((match, rank) => ({
            updateOne: { filter: { _id: entryOf.get(match)._id }, update: { $set: { rank } } },
          }))
        );

        return false;
      }

      await buildToday({
        userId,
        todayStart,
        min_temp_today,
        max_temp_today,
        todayTag,
        rebuild: true,
      });

      return true;
    });

    return res.json({ success: true, rebuilt });
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      message: "Internal server error.",
      success: false,
    });
  }
};

// Today's outfits in rank order, plus the outfit worn today (if any - the
// most recently worn, from anywhere: Today on any device, or the Outfits
// page), so every device opens on it. Both as { matchId: <match> }.
//
// `today_start` (query): the user's local midnight, as for createToday.
exports.getToday = async (req, res) => {
  const userId = req.user?.userId;

  try {
    const todayStart = resolveTodayStart(req.query.today_start);

    const [outfits, wornMatch, preferences, anyOutfit, clothesCount, footwearCount] = await Promise.all([
      // Not the ones hidden with "too hot" / "too cold".
      Today.find({ userId, hidden: { $ne: true } })
        .sort({ rank: 1, _id: 1 })
        .populate({
          path: "matchId",
          populate: { path: "clothes", select: TODAY_CLOTHES_FIELDS },
        }),

      Match.findOne({ userId, lastWornDate: { $gte: todayStart } })
        .sort({ lastWornDate: -1 })
        .populate("clothes", TODAY_CLOTHES_FIELDS),

      Preferences.findOne({ userId }).select("todayNotice todayCollection collections").lean(),

      // Whether the user has any outfits at all.
      Match.exists({ userId }),

      // The wardrobe's size (see SMALL_WARDROBE_PIECES).
      Clothes.countDocuments({ userId }),
      Footwear.countDocuments({ userId }),
    ]);

    const hasOutfits = Boolean(anyOutfit);
    const smallWardrobe = clothesCount + footwearCount < SMALL_WARDROBE_PIECES;

    // Only today's list's notice (see buildToday) - and none with no
    // outfits at all: Today asks for a first piece instead.
    const notice = preferences?.todayNotice;
    const todayNotice =
      hasOutfits && notice?.level && notice.builtAt && notice.builtAt >= todayStart
        ? { level: notice.level, band: notice.band }
        : null;

    // Built from a collection today (context/collections.md).
    const collection = currentTodayCollection(preferences, todayStart);

    return res.json({
      // An outfit deleted since the list was built has no match left.
      outfits: outfits.filter((outfit) => outfit.matchId),
      wornToday: wornMatch ? { matchId: wornMatch } : null,
      // { level: "noneFit" | "someFit", band: "cold" | "mild" | "hot" } or
      // null - the message is picked from shared/todayMessages.json.
      notice: todayNotice,
      hasOutfits,
      // Fewer than SMALL_WARDROBE_PIECES clothes and footwear.
      smallWardrobe,
      // TODAY-EMPTY #1 (new): how many clothes (no shoes) - Today's empty
      // card offers "Create outfits" from 10 up, "Add a piece" below.
      clothesCount,
      // The collection today's list is from ({ _id, name }), or null for
      // a tag's.
      collection: collection ? { _id: collection._id, name: collection.name } : null,
    });
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      message: "Internal server error.",
    });
  }
};

/* -------------------- PREFERENCES CONTROLLERS -------------------- */

exports.getPreferences = async (req, res) => {
  const userId = req.user?.userId;

  try {
    const preferences = await Preferences.findOne({ userId });

    if (!preferences) {
      return res.status(404).json({
        message: "Preferences not found.",
        success: false,
      });
    }

    return res.json({
      success: true,
      data: preferences,
    });
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      message: "Internal server error.",
      success: false,
    });
  }
};

exports.updatePreferences = async (req, res) => {
  const userId = req.user?.userId;

  try {
    const {
      monday,
      tuesday,
      wednesday,
      thursday,
      friday,
      saturday,
      sunday,
      gender,
      colour,
      pattern,
      formalityMixing,
      temperature,
      trends,
      aiAnalysis,
    } = req.body;

    if (aiAnalysis !== undefined && typeof aiAnalysis !== "boolean") {
      return res.status(400).json({
        message: "aiAnalysis must be true or false.",
        success: false,
      });
    }

    // A user changing their gender invalidates their personal score
    // adjustments (they were learned against a different set of subtypes) -
    // so they get wiped and scoring falls back to the new gender's
    // baseline. Changing anything else (temperature, colour, pattern, day
    // preferences) never wipes them.
    const existingPreferences = await Preferences.findOne({ userId });

    const genderChanged =
      !!existingPreferences &&
      gender !== undefined &&
      gender !== existingPreferences.gender;

    // What the change does to the saved outfits
    // (services/preferenceChangeService.js).
    const before = existingPreferences?.toObject() ?? null;
    const after = preferencesAfter(before, {
      gender,
      colour,
      pattern,
      formalityMixing,
      temperature,
      trends,
    });

    const plan = planPreferenceChange(before, after);

    // One rebuild at a time: the next change waits for this one to finish.
    const needsRebuild = Boolean(plan.rebuild) || plan.temperatureChanged;

    if (needsRebuild && (await getOutfitRebuild(userId))) {
      return res.status(409).json({
        message: "Your outfits are still updating from your last change. Try again once they're done.",
        success: false,
        rebuildRunning: true,
      });
    }

    const preferences = await Preferences.findOneAndUpdate(
      { userId },
      {
        $set: {
          monday,
          tuesday,
          wednesday,
          thursday,
          friday,
          saturday,
          sunday,
          gender,
          colour,
          pattern,
          formalityMixing,
          temperature,
          trends,
          aiAnalysis,
        },
        $setOnInsert: {
          userId,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    if (genderChanged) {
      await wipeUserScores(userId);
    }

    // Run in the background, like the rebuild (services/outfitRebuildService.js).
    // A full rebuild gives every outfit the new range anyway.
    let outfitRebuild = rebuildStatus(null);

    if (needsRebuild) {
      const wardrobe = await Clothes.find({ userId }).select("type subtype pattern").lean();
      const scope = rebuildItemsFor(plan.rebuild, wardrobe);
      const refreshTemperatures = plan.temperatureChanged && !scope.allItems;

      if (scope.itemIds.length || refreshTemperatures) {
        outfitRebuild = rebuildStatus(
          await startOutfitRebuild(userId, { ...scope, refreshTemperatures })
        );
      }
    }

    // `outfitRebuild`: carry it out with POST /preferences/rebuild.
    // `refreshToday`: something Today reads changed - the same call builds
    // today's list again.
    return res.json({
      message: "Preferences saved successfully.",
      success: true,
      data: preferences,
      outfitRebuild,
      refreshToday: plan.todayChanged,
    });
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      message: "Internal server error.",
      success: false,
    });
  }
};

// The outfit rebuild a preference change started, for the app to pick up:
// { running, remaining, total } (services/outfitRebuildService.js).
exports.getOutfitRebuildStatus = async (req, res) => {
  const userId = req.user?.userId;

  try {
    return res.json({ success: true, ...rebuildStatus(await getOutfitRebuild(userId)) });
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      message: "Internal server error.",
      success: false,
    });
  }
};

// Today's list built again after a preference change, keeping the outfits
// hidden today and the collection or tag picked for today (`tag`, else
// the weekly one).
// Without today's weather it's cleared instead, and the app's next
// /today/create builds it. Nothing to do if it hasn't been built today.
const refreshTodayAfterChange = async (userId, body) => {
  const todayStart = resolveTodayStart(body.today_start);

  const builtToday = await Today.exists({
    userId,
    dateCreated: { $gte: todayStart },
    rank: { $ne: null },
  });

  if (!builtToday) return false;

  if (!isValidTodayWeather(body)) {
    await Today.deleteMany({ userId });
    return false;
  }

  // A list built from a collection stays that collection's
  // (context/collections.md).
  const collection = currentTodayCollection(await loadTodayCollectionPreferences(userId), todayStart);

  const wanted = typeof body.tag === "string" ? body.tag.trim().toLowerCase() : "";
  const pickedTag = collection
    ? null
    : OCCASION_TAGS.find((name) => name.toLowerCase() === wanted) ?? null;

  await buildToday({
    userId,
    todayStart,
    day_of_week: body.day_of_week,
    min_temp_today: body.min_temp_today,
    max_temp_today: body.max_temp_today,
    todayTag: pickedTag,
    collectionId: collection?._id ?? null,
    rebuild: true,
  });

  return true;
};

// Carries on the outfit rebuild for one chunk (services/outfitRebuildService.js);
// the app calls again while `running` is true. Once it's swapped in -
// or straight away with `refresh_today` when no rebuild is running (a
// change only Today reads) - today's list is built again from the
// weather sent, as for /today/create (min_temp_today, max_temp_today,
// today_start, day_of_week), plus `tag`: the tag picked
// for today, if any.
// Responds { running, remaining, total, todayRebuilt }.
exports.continueOutfitRebuild = async (req, res) => {
  const userId = req.user?.userId;
  const body = req.body || {};

  try {
    // Not under withUserLock: a chunk runs for up to a minute, and Today
    // (which takes the lock) must keep loading meanwhile.
    const step = await continueOutfitRebuild(userId);

    if (step.running) {
      return res.json({
        success: true,
        running: true,
        remaining: step.remaining,
        total: step.total,
        todayRebuilt: false,
      });
    }

    const todayRebuilt =
      step.finished || body.refresh_today === true
        ? await withUserLock(userId, () => refreshTodayAfterChange(userId, body))
        : false;

    return res.json({ success: true, ...rebuildStatus(null), todayRebuilt });
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      message: "Internal server error.",
      success: false,
    });
  }
};
