const test = require("node:test");
const assert = require("node:assert/strict");

const { applyFavouriteScore } = require("../services/matchFavouriteService.js");

test("favouriting sets the score to 100 and unfavouriting to 85", () => {
  const match = { score: 70, favourite: true };

  applyFavouriteScore(match);
  assert.equal(match.score, 100);

  match.favourite = false;
  applyFavouriteScore(match);
  assert.equal(match.score, 85);
});
