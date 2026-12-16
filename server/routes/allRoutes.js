const express = require("express");
const router = express.Router();
const allControllers = require("../controllers/allControllers");
const footwearControllers = require("../controllers/footwearControllers");
const imagesControllers = require("../controllers/imagesControllers");
const analysisControllers = require("../controllers/analysisControllers");
const trendControllers = require("../controllers/trendControllers");
const planControllers = require("../controllers/planControllers");
const weatherControllers = require("../controllers/weatherControllers");
const collectionControllers = require("../controllers/collectionControllers");
const { authMiddleware } = require("../middleware/authMiddleware");
const { adminMiddleware } = require("../middleware/adminMiddleware");
const { TREND_IMAGE } = require("../constants/trends"); // TREND-IMAGE
const accountControllers = require("../controllers/accountControllers");
const {
  changePasswordLimiter,
  loginLimiter,
  registerLimiter,
  resetConfirmLimiter,
  resetRequestLimiter,
} = require("../middleware/rateLimits");

/* USER ROUTES */
router.post("/users/register", registerLimiter, allControllers.createItemregister);
router.post("/users/login", loginLimiter, allControllers.login);
router.post("/users/verify_token", allControllers.verify_token);
// ACCOUNT: passwords (context/account-and-passwords-plan.md).
router.put("/users/password", changePasswordLimiter, authMiddleware, accountControllers.changePassword);
router.post("/users/password-reset/request", resetRequestLimiter, accountControllers.requestPasswordReset);
router.post("/users/password-reset/confirm", resetConfirmLimiter, accountControllers.confirmPasswordReset);
router.delete(
  "/users/delete",
  authMiddleware,
  allControllers.deleteUser
);


/* CLOTHING ROUTES */
router.post("/clothing/", authMiddleware, allControllers.createItem);
router.get("/clothing/", authMiddleware, allControllers.getAllItems);
// Must stay above /clothing/:id or "options" is read as an item id.
router.get("/clothing/options", authMiddleware, allControllers.getClothingFilterOptions);
router.get("/clothing/:id", authMiddleware, allControllers.getItemById);
router.put("/clothing/:id", authMiddleware, allControllers.updateItem);
router.delete("/clothing/:id", authMiddleware, allControllers.deleteItem);
/*router.get("/clothing/:type/:name", authMiddleware, allControllers.getItemByName);*/

/* FOOTWEAR ROUTES */
router.post("/footwear/", authMiddleware, footwearControllers.createFootwear);
router.get("/footwear/", authMiddleware, footwearControllers.getAllFootwear);
// Must stay above /footwear/:id or "options" / "today" are read as item ids.
router.get("/footwear/options", authMiddleware, footwearControllers.getFootwearFilterOptions);
router.get("/footwear/today", authMiddleware, footwearControllers.getTodayFootwear);
router.put("/footwear/:id/wear", authMiddleware, footwearControllers.wearFootwear);
router.put("/footwear/:id/unwear", authMiddleware, footwearControllers.unwearFootwear);
router.get("/footwear/:id", authMiddleware, footwearControllers.getFootwearById);
router.put("/footwear/:id", authMiddleware, footwearControllers.updateFootwear);
router.delete("/footwear/:id", authMiddleware, footwearControllers.deleteFootwear);

/* ITEM ANALYSIS */
// Makes the item photo from an upload and fills the item in from it
// (nothing is saved).
router.post("/items/analyse", authMiddleware, analysisControllers.analyseItem);

/* IMAGE ROUTES (item photos in Cloudflare R2: controllers/imagesControllers.js) */
router.post("/images/upload-link", authMiddleware, imagesControllers.getUploadLink);
router.post("/images/process", authMiddleware, imagesControllers.processPhoto);
router.post("/images/discard", authMiddleware, imagesControllers.discardPhotos);
router.get("/images/file", authMiddleware, imagesControllers.getPhotoFile);

/* MATCH ROUTES */
router.post("/match/matches", authMiddleware, allControllers.createMatch);
/*router.post("/match/bulk", authMiddleware, allControllers.createMatchesBulk);*/
router.get("/match/", authMiddleware, allControllers.getAllMatches);
// Must stay above /match/:id or "options" is read as a match id.
router.get("/match/options", authMiddleware, allControllers.getMatchFilterOptions);
router.delete("/match/", authMiddleware, allControllers.deleteManyMatches);
router.get("/match/:id", authMiddleware, allControllers.getMatchById);
router.put("/match/:id", authMiddleware, allControllers.updateMatch);
router.put("/match/:id/reject", authMiddleware, allControllers.rejectMatch);
router.post("/match/:id/dislike", authMiddleware, allControllers.dislikeMatch);
router.put("/match/:id/temperature-feedback", authMiddleware, allControllers.giveTemperatureFeedback);
router.put("/match/:id/tights-feedback", authMiddleware, allControllers.giveTightsFeedback);
router.put("/match/:id/tag-feedback", authMiddleware, allControllers.giveTagFeedback);
router.post("/match/:id/mismatch", authMiddleware, allControllers.mismatchMatch);
router.put("/match/:id/items", authMiddleware, allControllers.editMatch);
router.put("/match/:id/layout", authMiddleware, allControllers.saveMatchLayout);
router.delete("/match/:id", authMiddleware, allControllers.deleteMatch);

/* TODAY ROUTES */
router.post("/today/create", authMiddleware, allControllers.createToday);
router.get("/today/get", authMiddleware, allControllers.getToday);
router.post("/today/tag", authMiddleware, allControllers.changeTodayTag);

/* PLAN ROUTES (the Plan tab) */
router.get("/plan", authMiddleware, planControllers.getPlans);
router.post("/plan/suggest", authMiddleware, planControllers.suggestForDay);
router.put("/plan/:date", authMiddleware, planControllers.planDay);
router.put("/plan/:date/footwear", authMiddleware, planControllers.changePlanShoe);
router.delete("/plan/:date", authMiddleware, planControllers.removePlan);

/* COLLECTION ROUTES (outfit collections - context/collections.md) */
router.get("/collections", authMiddleware, collectionControllers.listCollections);
router.post("/collections", authMiddleware, collectionControllers.createCollection);
router.put("/collections/:id", authMiddleware, collectionControllers.renameCollection);
router.delete("/collections/:id", authMiddleware, collectionControllers.deleteCollection);
router.put("/collections/:id/outfits", authMiddleware, collectionControllers.changeCollectionOutfits);

/* PREFERENCES ROUTES */
/* TREND ROUTES (admins only - the web /trends page) */
const admin = [authMiddleware, adminMiddleware];
router.get("/trends", admin, trendControllers.listTrends);
// TREND-IMAGE (new): a trend's picture - uploaded by admins (the file as
// the body), seen by any logged-in user (the app's Trends bubble).
router.post(
  "/trends/image",
  admin,
  express.raw({ type: TREND_IMAGE.types, limit: TREND_IMAGE.maxBytes }),
  trendControllers.uploadTrendImage
);
router.get("/trends/image", authMiddleware, trendControllers.getTrendImage);
router.post("/trends", admin, trendControllers.createTrend);
router.delete("/trends", admin, trendControllers.clearTrends);
router.put("/trends/:id", admin, trendControllers.updateTrend);
router.delete("/trends/:id", admin, trendControllers.deleteTrend);

router.get("/preferences", authMiddleware, allControllers.getPreferences);
router.put("/preferences", authMiddleware, allControllers.updatePreferences);
router.get("/preferences/rebuild", authMiddleware, allControllers.getOutfitRebuildStatus);
router.post("/preferences/rebuild", authMiddleware, allControllers.continueOutfitRebuild);

/* WEATHER ROUTES (Today and the Plan tab; services/weatherService.js) */
router.get("/weather/forecast", authMiddleware, weatherControllers.getForecast);
router.get("/weather/typical", authMiddleware, weatherControllers.getTypical);

module.exports = router;