const test = require("node:test");
const assert = require("node:assert/strict");

const {
  resolveFormalityMixing,
  evaluateHighLow,
  mixingNeeded,
  passesHighLow,
  highLowOccasions,
} = require("../services/highLowService.js");
const { computeMatchTags, hasSharedTag } = require("../services/helpers.js");
const { isStillViable } = require("../services/matchService.js");
const { planPreferenceChange } = require("../services/preferenceChangeService.js");
const { getColorRules } = require("../utils/colorPalettes.js");
const { DEFAULT_FORMALITY_MIXING } = require("../constants/highLow.js");

const piece = (subtype, extra = {}) => ({
  subtype,
  type: extra.type || "top",
  colors: ["Navy"],
  pattern: "Plain",
  tags: [],
  ...extra,
});

const blazer = piece("Tailored blazer", { type: "outer" });
const hoodie = piece("Hoodie/sweatshirt");
const dressShirt = piece("Dress shirt", { colors: ["White"] });
const tee = piece("Short t-shirt", { colors: ["White"] });
const darkSlimJeans = piece("Slim jeans", { type: "bottom", colors: ["Dark Blue"] });
const lightRelaxedJeans = piece("Relaxed jeans", { type: "bottom", colors: ["Light Blue"] });
const chinos = piece("Chinos", { type: "bottom", colors: ["Tan"] });
const sweatpants = piece("Sweatpants", { type: "bottom", colors: ["Grey"] });

test("resolveFormalityMixing reads 1-5 and falls back to the default", () => {
  assert.equal(resolveFormalityMixing(5), 5);
  assert.equal(resolveFormalityMixing("2"), 2);
  assert.equal(resolveFormalityMixing(null), DEFAULT_FORMALITY_MIXING);
  assert.equal(resolveFormalityMixing(9), DEFAULT_FORMALITY_MIXING);
});

test("never-rules block whatever the mixing level", () => {
  const cases = [
    [[dressShirt, tee, chinos], "a dress shirt with a t-shirt"],
    [[blazer, piece("Buttondown shirt"), tee, chinos], "a shirt and a t-shirt under a blazer"],
    [[hoodie, piece("Fleece", { type: "outer" }), chinos], "a hoodie with a fleece"],
    [[dressShirt, sweatpants], "a dress shirt with sportswear"],
    [[dressShirt, hoodie, chinos], "a hoodie or sweatshirt with a dress shirt"],
    [[dressShirt, lightRelaxedJeans], "a dress shirt with light or relaxed jeans"],
    [[blazer, hoodie, sweatpants], "joggers with a blazer"],
  ];

  cases.forEach(([items, reason]) => {
    assert.ok(evaluateHighLow(items, "man").never.includes(reason), reason);
    assert.equal(passesHighLow(items, "man", 5), false, reason);
  });
});

test("a combination is only made from its mixing level", () => {
  // Blazer + dark slim jeans: level 2. Blazer + light relaxed jeans: level 4.
  assert.equal(mixingNeeded([blazer, piece("Fine-knit jumper"), darkSlimJeans], "man"), 2);
  assert.equal(mixingNeeded([blazer, piece("Fine-knit jumper"), lightRelaxedJeans], "man"), 4);

  assert.equal(passesHighLow([blazer, hoodie, chinos], "man", 3), false);
  assert.equal(passesHighLow([blazer, hoodie, chinos], "man", 4), true);
  // Women's hoodie under a blazer is level 3.
  assert.equal(passesHighLow([blazer, hoodie, piece("Midi-skirt", { type: "bottom" })], "woman", 3), true);
});

test("outfits with no high-low combination are fine at every level", () => {
  assert.equal(mixingNeeded([tee, chinos], "man"), 1);
  assert.equal(passesHighLow([tee, chinos], "man", 1), true);
});

test("men and women differ: graphic hoodie under a blazer, joggers with a blazer", () => {
  const graphicHoodie = piece("Hoodie/sweatshirt", { pattern: "Graphic/slogan" });
  const skirt = piece("Midi-skirt", { type: "bottom" });

  assert.equal(passesHighLow([blazer, graphicHoodie, chinos], "man", 5), false);
  assert.equal(passesHighLow([blazer, graphicHoodie, skirt], "woman", 5), true);
  assert.equal(passesHighLow([blazer, graphicHoodie, skirt], "woman", 4), false);

  assert.equal(passesHighLow([blazer, tee, sweatpants], "woman", 5), true);
  assert.equal(passesHighLow([blazer, tee, sweatpants], "woman", 4), false);
});

test("a down jacket is fine with tailoring; a puffer only at 5", () => {
  const trousers = piece("Tailored trousers", { type: "bottom" });

  assert.equal(passesHighLow([piece("Fine-knit jumper"), trousers, piece("Lightweight down jacket", { type: "outer" })], "man", 1), true);
  assert.equal(passesHighLow([piece("Fine-knit jumper"), trousers, piece("Puffer coat", { type: "outer" })], "man", 4), false);
  assert.equal(passesHighLow([piece("Fine-knit jumper"), trousers, piece("Puffer coat", { type: "outer" })], "man", 5), true);
});

test("unlocked combinations add their occasions", () => {
  const items = [blazer, hoodie, chinos];

  assert.deepEqual(highLowOccasions(items, "man", 3), []);
  assert.ok(highLowOccasions(items, "man", 4).includes("Elevated everyday"));
});

test("outfit tags: typical only at levels 1-2, possible as well from 3", () => {
  const top = piece("Short t-shirt", { tags: ["Errands"], possibleTags: ["Brunch / lunch"] });
  const bottom = piece("Chinos", { type: "bottom", tags: ["Errands", "Brunch / lunch"] });

  assert.deepEqual(computeMatchTags([top, bottom], "man", 2), ["Errands"]);
  assert.deepEqual(computeMatchTags([top, bottom], "man", 3).sort(), ["Brunch / lunch", "Errands"]);
});

test("a high-low combination gives tags to pieces that share none", () => {
  const items = [
    piece("Tailored blazer", { type: "outer", tags: ["Business casual"] }),
    piece("Hoodie/sweatshirt", { tags: ["Lounge / home"] }),
    piece("Chinos", { type: "bottom", tags: ["Errands"] }),
  ];

  assert.equal(hasSharedTag(items, { gender: "man", formalityMixing: 3 }), false);
  assert.equal(hasSharedTag(items, { gender: "man", formalityMixing: 4 }), true);
  assert.ok(computeMatchTags(items, "man", 4).includes("Elevated everyday"));
});

test("the matching search drops never-rule and locked outfits", () => {
  const colorRules = getColorRules(3);
  const tagged = (item) => ({ ...item, tags: ["Smart casual"] });

  assert.equal(isStillViable([dressShirt, lightRelaxedJeans].map(tagged), colorRules, 3, { gender: "man", formalityMixing: 5 }), false);
  assert.equal(isStillViable([blazer, hoodie, chinos].map(tagged), colorRules, 3, { gender: "man", formalityMixing: 3 }), false);
  assert.equal(isStillViable([tee, chinos].map(tagged), colorRules, 3, { gender: "man", formalityMixing: 1 }), true);
});

test("a new mixing level rebuilds every outfit", () => {
  const { rebuild } = planPreferenceChange({ gender: "man", formalityMixing: 2 }, { gender: "man", formalityMixing: 5 });

  assert.deepEqual(rebuild, { allItems: true });
  // No answer is the default level: nothing changes.
  assert.equal(planPreferenceChange({ gender: "man" }, { gender: "man", formalityMixing: DEFAULT_FORMALITY_MIXING }).rebuild, null);
});
