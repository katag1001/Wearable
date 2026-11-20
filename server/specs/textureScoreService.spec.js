const test = require("node:test");
const assert = require("node:assert/strict");

const { computeTextureScore } = require("../services/textureScoreService.js");
const { TEXTURE_SCORES } = require("../constants/proportions.js");

const made = (...fabrics) => fabrics.map((fabric) => ({ fabric }));

test("a single piece has no texture score", () => {
  assert.equal(computeTextureScore(made("Denim")), null);
});

test("a great pair scores highest", () => {
  assert.equal(computeTextureScore(made("Fine knit", "Denim")).score, TEXTURE_SCORES.greatPair);
  assert.equal(computeTextureScore(made("Jersey", "Cotton / plain woven", "Suede")).score, TEXTURE_SCORES.greatPair);
});

test("different fabrics, look-alike fabrics and one fabric", () => {
  assert.equal(computeTextureScore(made("Satin / silky", "Denim")).score, TEXTURE_SCORES.different);
  assert.equal(computeTextureScore(made("Jersey", "Cotton / plain woven")).score, TEXTURE_SCORES.lookAlike);
  assert.equal(computeTextureScore(made("Linen", "Linen")).score, TEXTURE_SCORES.oneFabric);
});

test("fewer than two known fabrics gives the neutral score", () => {
  assert.equal(computeTextureScore(made("Denim", "")).score, TEXTURE_SCORES.unknown);
});
