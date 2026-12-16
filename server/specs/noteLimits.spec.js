// CAROUSEL (new): every Today note fits the two lines the app keeps for it
// (shared/noteLimits.json maxChars).

const test = require("node:test");
const assert = require("node:assert/strict");

const { maxChars } = require("../../shared/noteLimits.json");
const messages = require("../../shared/todayMessages.json");
const { TREND_LABEL_MAX_LENGTH } = require("../constants/trends.js");

for (const level of ["noneFit", "someFit"]) {
  for (const [band, options] of Object.entries(messages[level])) {
    for (const text of options) {
      test(`${level} ${band} notice fits a note: "${text}"`, () => {
        assert.ok(text.length <= maxChars, `${text.length} characters, the most is ${maxChars}`);
      });
    }
  }
}

test("a trend's Today note is held to the note limit", () => {
  assert.equal(TREND_LABEL_MAX_LENGTH, maxChars);
});
