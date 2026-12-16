// The current trends (Trend), for the web /trends page - admins only
// (middleware/adminMiddleware.js). Every trend is checked by
// services/trendService.js checkTrend before it's saved.
//
// TREND-IMAGE (new): a trend's optional picture - uploaded on its own
// first (POST /trends/image, admins: the file as the body), its key then
// saved with the trend; shown to any logged-in user (GET /trends/image).
// A picture is deleted once no trend uses it (changed, or the trend gone).

const r2 = require("../services/storage/r2Storage.js");
const { Trend } = require("../models/AllModels.js");
const { checkTrend } = require("../services/trendService.js");
const {
  deleteTrendImages,
  isTrendImageKey,
  saveTrendImage,
  TrendImageError,
} = require("../services/trendImageService.js");
const { TREND_IMAGE } = require("../constants/trends.js");

const serverError = (res, err) => {
  console.error(err);
  return res.status(500).json({ ok: false, message: "Internal server error." });
};

// Every trend, newest first; the page marks the ended ones.
exports.listTrends = async (req, res) => {
  try {
    const trends = await Trend.find().sort({ added: -1 }).lean();
    return res.json({ ok: true, trends });
  } catch (err) {
    return serverError(res, err);
  }
};

exports.createTrend = async (req, res) => {
  try {
    const { trend, error } = checkTrend(req.body);

    if (error) {
      return res.status(400).json({ ok: false, message: error });
    }

    const created = await Trend.create(trend);
    return res.status(201).json({ ok: true, trend: created });
  } catch (err) {
    return serverError(res, err);
  }
};

// Keeps its added date; an empty end date means TREND_DEFAULT_MONTHS from
// now.
exports.updateTrend = async (req, res) => {
  try {
    const existing = await Trend.findById(req.params.id).lean();

    if (!existing) {
      return res.status(404).json({ ok: false, message: "Trend not found." });
    }

    const { trend, error } = checkTrend({ ...req.body, added: existing.added });

    if (error) {
      return res.status(400).json({ ok: false, message: error });
    }

    const updated = await Trend.findByIdAndUpdate(req.params.id, trend, { new: true });

    // TREND-IMAGE: its old picture, if changed or taken off.
    if (existing.imageKey && existing.imageKey !== trend.imageKey) {
      await deleteTrendImages([existing.imageKey]);
    }

    return res.json({ ok: true, trend: updated });
  } catch (err) {
    return serverError(res, err);
  }
};

exports.deleteTrend = async (req, res) => {
  try {
    const removed = await Trend.findByIdAndDelete(req.params.id).lean();

    await deleteTrendImages([removed?.imageKey]); // TREND-IMAGE
    return res.json({ ok: true });
  } catch (err) {
    return serverError(res, err);
  }
};

// ?scope=expired removes the ended ones; ?scope=all removes every trend.
exports.clearTrends = async (req, res) => {
  const { scope } = req.query;

  if (scope !== "expired" && scope !== "all") {
    return res.status(400).json({ ok: false, message: "scope must be expired or all." });
  }

  try {
    const filter = scope === "expired" ? { until: { $lt: new Date() } } : {};
    // TREND-IMAGE: their pictures go too.
    const pictures = await Trend.find({ ...filter, imageKey: { $ne: null } }).distinct("imageKey");
    const { deletedCount } = await Trend.deleteMany(filter);

    await deleteTrendImages(pictures);
    return res.json({ ok: true, deleted: deletedCount });
  } catch (err) {
    return serverError(res, err);
  }
};

// TREND-IMAGE (new): the picture is the request's body (express.raw - see
// routes/allRoutes.js), its type the Content-Type. -> { ok, imageKey }.
exports.uploadTrendImage = async (req, res) => {
  try {
    const imageKey = await saveTrendImage(req.body, req.get("Content-Type"));
    return res.status(201).json({ ok: true, imageKey });
  } catch (err) {
    if (err instanceof TrendImageError) {
      return res.status(err.status).json({ ok: false, message: err.message });
    }
    return serverError(res, err);
  }
};

// TREND-IMAGE (new): GET /trends/image?key=trends/...webp - a trend's
// picture, to any logged-in user (the app's Trends bubble). Only keys
// under trends/, so no item photo can be asked for this way.
exports.getTrendImage = async (req, res) => {
  const key = req.query?.key;

  if (!isTrendImageKey(key)) return res.status(404).json({ ok: false, message: "Not found." });

  try {
    const file = await r2.openFile(key);

    if (!file) return res.status(404).json({ ok: false, message: "Not found." });

    res.set({
      "Content-Type": file.contentType || "image/webp",
      // A key is never reused, so the picture never changes.
      "Cache-Control": `private, max-age=${TREND_IMAGE.cacheSeconds}, immutable`,
      ...(file.bytes && { "Content-Length": String(file.bytes) }),
    });

    file.body.on("error", (error) => {
      console.error("[trends] picture stream:", error.message);
      res.destroy(error);
    });

    return file.body.pipe(res);
  } catch (err) {
    return serverError(res, err);
  }
};
