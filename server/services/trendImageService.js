// server/services/trendImageService.js
//
// TREND-IMAGE (new): a trend's optional picture, shown in the app's Trends
// bubble on Today. Uploaded from the web /trends page (admins), made into
// one WebP TREND_IMAGE.width wide and kept in R2 under trends/ - apart
// from the item photos (owner-only, services/photoService.js), since every
// user may see a trend's picture (GET /trends/image, any logged-in user).

const crypto = require("crypto");
const sharp = require("sharp");

const r2 = require("./storage/r2Storage.js");
const { TREND_IMAGE } = require("../constants/trends.js");

const KEY_PATTERN = /^trends\/[a-f0-9-]{36}\.webp$/;

// Whether `key` names a trend picture (so nothing else can be asked for
// through the trend routes).
const isTrendImageKey = (key) => typeof key === "string" && KEY_PATTERN.test(key);

class TrendImageError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// Saves the uploaded picture (a JPEG, PNG or WebP buffer); resolves its key.
async function saveTrendImage(buffer, contentType) {
  if (!TREND_IMAGE.types.includes(contentType)) {
    throw new TrendImageError("The picture must be a JPEG, PNG or WebP.");
  }
  if (!buffer?.length) throw new TrendImageError("No picture was sent.");
  if (!r2.isConfigured()) throw new TrendImageError("Pictures aren't available right now.", 503);

  let body;

  try {
    body = await sharp(buffer)
      .rotate()
      .resize({ width: TREND_IMAGE.width, withoutEnlargement: true })
      .webp({ quality: TREND_IMAGE.quality })
      .toBuffer();
  } catch {
    throw new TrendImageError("That file couldn't be read as a picture.");
  }

  const key = `trends/${crypto.randomUUID()}.webp`;

  await r2.writeFile(key, body, "image/webp");
  return key;
}

// Deletes trend pictures no longer used (missing ones are fine); never
// throws - a left-over file only costs storage.
async function deleteTrendImages(keys) {
  const own = [...new Set(keys)].filter(isTrendImageKey);

  if (!own.length || !r2.isConfigured()) return;

  try {
    await r2.deleteFiles(own);
  } catch (error) {
    console.error("[trends] deleting pictures:", error.message || error);
  }
}

module.exports = { isTrendImageKey, saveTrendImage, deleteTrendImages, TrendImageError };
