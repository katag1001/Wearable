const test = require("node:test");
const assert = require("node:assert/strict");

const { outfitSeasonFlags, fabricSeasonsOf } = require("../services/seasonalityService.js");
const { todayScoreOf } = require("../services/todayScoreService.js");

const item = (fields) => ({ subtype: "Tee", fabric: "", ...fields });
const palette = (id, colours, seasons) => ({ id, tier: "common", levels: ["mid"], colours, seasons });

const summerPalette = palette("summer-brights", ["Lime Green", "White"], ["summer"]);
const autumnPalette = palette("autumn-deeps", ["Burgundy", "Cream"], ["autumn", "winter"]);
const neutralPalette = palette("neutrals", ["Black", "White", "Cream"], []);
const PALETTES = [summerPalette, autumnPalette, neutralPalette];

const allYear = { min_temp: 5, max_temp: 25 };

/* -------------------- Today score -------------------- */

test("the Today score adds a favourite item (+7) to the saved score - fabric and season add nothing", () => {
  const match = {
    score: 80,
    colors: ["Lime Green", "White"],
    clothes: [item({ fabric: "Linen", favourite: true }), item({ fabric: "Cotton / plain woven" })],
  };

  assert.equal(todayScoreOf(match, {}), 80 + 7);
  assert.equal(todayScoreOf({ ...match, clothes: [item({ fabric: "Velvet" })] }, {}), 80);
});

test("any-time fabrics and no fabric yet belong to no season", () => {
  assert.deepEqual(fabricSeasonsOf(item({ fabric: "Denim" })), []);
  assert.deepEqual(fabricSeasonsOf(item({ fabric: "" })), []);
  assert.deepEqual(fabricSeasonsOf(item({ fabric: "Linen" })), ["spring", "summer"]);
});

/* -------------------- Season flags -------------------- */

test("season flags: fabric, season-named types, palettes and temperature bands", () => {
  const flags = (items, colours = [], range = allYear) =>
    outfitSeasonFlags({ items, colours, palettes: PALETTES, range });

  assert.deepEqual(flags([item({})]), { spring: true, summer: true, autumn: true, winter: true });
  assert.deepEqual(flags([item({ fabric: "Linen" })]), { spring: true, summer: true, autumn: false, winter: false });
  assert.deepEqual(flags([item({ subtype: "Winter dress" })]), { spring: false, summer: false, autumn: true, winter: true });
  assert.deepEqual(flags([item({})], ["Lime Green", "White"]), { spring: false, summer: true, autumn: false, winter: false });
  // Fits a neutral palette too, so the colours don't tie it to summer.
  assert.deepEqual(flags([item({})], ["White"]), { spring: true, summer: true, autumn: true, winter: true });
  // Winter is 12°C or below, spring/autumn 8-20°C, summer 18°C or above.
  assert.deepEqual(flags([item({})], [], { min_temp: 21, max_temp: 30 }), { spring: false, summer: true, autumn: false, winter: false });
  assert.deepEqual(flags([item({})], [], { min_temp: 0, max_temp: 7 }), { spring: false, summer: false, autumn: false, winter: true });
});
