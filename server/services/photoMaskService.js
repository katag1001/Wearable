// server/services/photoMaskService.js
//
// PHOTO-MASK (new file): which parts of an item photo are clothing and
// which are see-through, as a small grid - so the outfit canvas
// (mobile/src/components/outfits/ArrangeCanvas.jsx) only picks a piece when
// the touch lands on the clothing, not on the empty corners of its photo.
//
// The mask is a string "<cols>.<rows>.<hex>": the grid's size, then its
// cells row by row (top row first, left to right), 4 cells to a hex digit,
// 1 = clothing. The grid covers the whole photo, however wide or tall, so
// a cell is a share of the photo's width and height. About 550 characters.
//
// "" means no mask - no photo, or a photo with no see-through parts (one
// kept as taken): the canvas then uses the photo's whole area.
//
// Made from the stored small photo (<imageKey>-300.webp) when an item is
// saved with a new photo (withPhotoMask). Never stops a save: if it can't be
// made, the item is saved without one.

const sharp = require("sharp");

const r2 = require("./storage/r2Storage.js");
const { photoFiles } = require("./photoKeys.js");

// The grid: fine enough that little of a photo's empty space falls in
// cells that also hold some clothing.
const COLS = 40;
const ROWS = 54;
// Each cell is looked at as SAMPLES x SAMPLES pixels: it's clothing if at
// least half of them are.
const SAMPLES = 4;
const SOLID_SHARE = 0.5;
// A pixel this solid (0-255) or more is clothing: the faint halo and
// shadow a background removal leaves behind don't count.
const SOLID = 128;

// The mask for a photo (a Buffer), or "" if it has no see-through parts.
async function maskFromImage(image) {
  const { data, info } = await sharp(image)
    .ensureAlpha()
    .extractChannel("alpha")
    .resize(COLS * SAMPLES, ROWS * SAMPLES, { fit: "fill" })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const width = info.width;
  const cells = [];

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      let solidPixels = 0;

      for (let y = 0; y < SAMPLES; y += 1) {
        for (let x = 0; x < SAMPLES; x += 1) {
          const index = (row * SAMPLES + y) * width + (col * SAMPLES + x);
          if (data[index] >= SOLID) solidPixels += 1;
        }
      }

      cells.push(solidPixels >= SAMPLES * SAMPLES * SOLID_SHARE ? 1 : 0);
    }
  }

  // Nothing see-through (or nothing at all): no mask needed.
  if (cells.every(Boolean) || !cells.some(Boolean)) return "";

  let hex = "";
  for (let i = 0; i < cells.length; i += 4) {
    const nibble = (cells[i] << 3) | ((cells[i + 1] || 0) << 2) | ((cells[i + 2] || 0) << 1) | (cells[i + 3] || 0);
    hex += nibble.toString(16);
  }

  return `${COLS}.${ROWS}.${hex}`;
}

// The mask for a stored photo, or "" (no photo, or it couldn't be read).
async function maskForPhoto(imageKey) {
  if (!imageKey) return "";

  try {
    const [, small] = photoFiles(imageKey);
    return await maskFromImage(await r2.readFile(small));
  } catch (error) {
    console.error(`[photo mask] couldn't make one for ${imageKey}:`, error.message || error);
    return "";
  }
}

// A save's fields with `photoMask` set to match its photo, when the photo
// is new (not `currentImageKey`); else as they are.
async function withPhotoMask(fields, currentImageKey = undefined) {
  if (fields.imageKey === undefined || fields.imageKey === currentImageKey) return fields;

  return { ...fields, photoMask: await maskForPhoto(fields.imageKey) };
}

module.exports = { maskFromImage, maskForPhoto, withPhotoMask, MASK_COLS: COLS, MASK_ROWS: ROWS };
