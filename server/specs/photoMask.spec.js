// PHOTO-MASK: services/photoMaskService.js - the clothing mask of a photo.

const test = require("node:test");
const assert = require("node:assert");
const sharp = require("sharp");

const { maskFromImage, withPhotoMask, MASK_COLS, MASK_ROWS } = require("../services/photoMaskService.js");

const cellsOf = (mask) => {
  const [, , hex] = mask.split(".");
  return [...hex].flatMap((digit) => parseInt(digit, 16).toString(2).padStart(4, "0").split("").map(Number));
};

const cutOut = (svgShapes) =>
  sharp(Buffer.from(`<svg width="200" height="270" xmlns="http://www.w3.org/2000/svg">${svgShapes}</svg>`))
    .png()
    .toBuffer();

test("a cut-out's mask marks the clothing and not the see-through corners", async () => {
  // Clothing in the left half only.
  const mask = await maskFromImage(await cutOut('<rect x="0" y="0" width="100" height="270" fill="red"/>'));

  assert.match(mask, new RegExp(`^${MASK_COLS}\\.${MASK_ROWS}\\.[0-9a-f]+$`));
  const cells = cellsOf(mask);
  assert.strictEqual(cells[0], 1); // top left: clothing
  assert.strictEqual(cells[MASK_COLS - 1], 0); // top right: see-through
});

test("a faint halo doesn't count as clothing", async () => {
  const mask = await maskFromImage(
    await cutOut(
      '<rect x="0" y="0" width="100" height="270" fill="red"/>' +
        '<rect x="100" y="0" width="100" height="270" fill="red" fill-opacity="0.1"/>'
    )
  );

  assert.strictEqual(cellsOf(mask)[MASK_COLS - 1], 0);
});

test("a photo with nothing see-through has no mask", async () => {
  const photo = await sharp({ create: { width: 60, height: 80, channels: 3, background: "#888" } })
    .jpeg()
    .toBuffer();

  assert.strictEqual(await maskFromImage(photo), "");
});

test("a save without a new photo is left as it is", async () => {
  const fields = { name: "Jeans" };
  assert.strictEqual(await withPhotoMask(fields), fields);

  const same = { imageKey: "users/abc/photo" };
  assert.strictEqual(await withPhotoMask(same, "users/abc/photo"), same);
});

test("taking the photo off clears the mask", async () => {
  assert.deepStrictEqual(await withPhotoMask({ imageKey: "" }, "users/abc/photo"), { imageKey: "", photoMask: "" });
});
