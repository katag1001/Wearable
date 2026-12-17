// server/utils/clothesKey.js
//
// One short string per set of clothing items, the same whatever order the
// ids are in. Saved on every match (Match.clothesKey) and unique per user,
// so the same outfit can never be saved twice - even by two matching runs
// at once.
//
// OUTFIT-STORAGE (context/outfit-storage-plan.md, 2026-12-17): the sorted
// ids joined used to be the key itself (~75 characters, stored in every
// outfit and again in its unique index). Now it's a fingerprint of them:
// the first 16 characters (96 bits) of their SHA-256 in base64url. Two
// different outfits sharing one is astronomically unlikely.

const crypto = require("crypto");

const KEY_LENGTH = 16;

function clothesKey(clothesIds) {
  const joined = clothesIds.map((id) => id.toString()).sort().join(",");

  return crypto.createHash("sha256").update(joined).digest("base64url").slice(0, KEY_LENGTH);
}

module.exports = { clothesKey };
