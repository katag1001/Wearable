// server/scripts/addPhotoMasks.js
//
// ONE-OFF (PHOTO-MASK) - delete after running. Gives every clothing and
// footwear item that has a photo but no clothing mask its mask
// (services/photoMaskService.js), so the outfit canvas only picks pieces on
// the clothing itself. New photos get theirs when they're saved.
//
// Only `photoMask` is written - nothing is rematched or rescored.
//
// The laptop can't reach R2, so photos are read through the deployed API
// (GET /images/file, as each item's owner - a token signed with
// JWT_SECRET). Give the API with --api=<url> (e.g. the one in mobile/.env
// EXPO_PUBLIC_DEV_PHOTO_API_URL); without it R2 is read directly.
//
//   node server/scripts/addPhotoMasks.js --api=<url>            (shows what it would do)
//   node server/scripts/addPhotoMasks.js --api=<url> --confirm  (writes the masks)
//
// To try a few first: --name=<text> (only items whose name contains it,
// any case) and/or --limit=<n> (at most n items of each kind). The items
// it would do are listed by name. --user=<text>: only the wardrobe of the
// user whose email or first name contains it (any case) - it must match
// exactly one user.
//
// Reads MONGO and JWT_SECRET from server/.env, like the server does.

const path = require("path");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const { Clothes, Footwear, User } = require("../models/AllModels.js");
const { maskFromImage, maskForPhoto } = require("../services/photoMaskService.js");
const { photoFiles } = require("../services/photoKeys.js");

const api = (process.argv.find((arg) => arg.startsWith("--api=")) || "").slice("--api=".length).replace(/\/$/, "");
const confirm = process.argv.includes("--confirm");
const argValue = (name) => (process.argv.find((arg) => arg.startsWith(`--${name}=`)) || "").slice(name.length + 3);
const nameFilter = argValue("name");
const limit = Number(argValue("limit")) || 0;
const userFilter = argValue("user");
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const tokens = new Map();
const tokenFor = (userId) => {
  const id = String(userId);
  if (!tokens.has(id)) tokens.set(id, jwt.sign({ userId: id }, process.env.JWT_SECRET, { expiresIn: "1h" }));
  return tokens.get(id);
};

// The item's mask, from its small photo.
async function maskOf(item) {
  if (!api) return maskForPhoto(item.imageKey);

  const [, small] = photoFiles(item.imageKey);
  const response = await fetch(`${api}/images/file?key=${encodeURIComponent(small)}`, {
    headers: { Authorization: `Bearer ${tokenFor(item.userId)}` },
  });

  if (!response.ok) throw new Error(`photo ${response.status}`);
  return maskFromImage(Buffer.from(await response.arrayBuffer()));
}

async function run() {
  await mongoose.connect(process.env.MONGO);

  try {
    let userId = null;

    if (userFilter) {
      const pattern = { $regex: escapeRegex(userFilter), $options: "i" };
      const users = await User.find({ $or: [{ email: pattern }, { firstName: pattern }] })
        .select("_id firstName")
        .lean();

      if (users.length !== 1) {
        console.log(`--user=${userFilter} matches ${users.length} users - it must match exactly one. Nothing changed.`);
        return;
      }

      userId = users[0]._id;
      console.log(`Only ${users[0].firstName || "that user"}'s wardrobe.`);
    }

    const missing = {
      ...(userId ? { userId } : {}),
      imageKey: { $nin: ["", null] },
      $or: [{ photoMask: { $exists: false } }, { photoMask: "" }],
      ...(nameFilter ? { name: { $regex: escapeRegex(nameFilter), $options: "i" } } : {}),
    };
    let withMask = 0;
    let noneNeeded = 0;
    let failed = 0;

    for (const [label, Model] of [["clothing", Clothes], ["footwear", Footwear]]) {
      const query = Model.find(missing).select("_id userId imageKey name").lean();
      const items = await (limit ? query.limit(limit) : query);
      console.log(`${items.length} ${label} item(s) with a photo and no mask.`);

      for (const item of items) {
        console.log(`  ${label}: ${item.name}`);
        try {
          const mask = await maskOf(item);

          if (!mask) {
            noneNeeded += 1;
            continue;
          }

          withMask += 1;
          if (confirm) await Model.updateOne({ _id: item._id }, { $set: { photoMask: mask } });
        } catch (error) {
          failed += 1;
          console.error(`  couldn't do ${label} "${item.name}" (${item._id}):`, error.message || error);
        }
      }
    }

    console.log(
      `${withMask} mask(s) ${confirm ? "written" : "to write"}, ${noneNeeded} photo(s) with nothing see-through (no mask needed), ${failed} failed.`
    );
    if (!confirm) console.log("Nothing changed. Run again with --confirm to write them.");
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((error) => {
  console.error("Adding photo masks failed:", error);
  process.exit(1);
});
