const test = require("node:test");
const assert = require("node:assert/strict");

const {
  colorPalettesByLevel,
  maxColorsByMark,
  getColorRules,
  resolveColourLevel,
  COLOUR_LEVELS,
  DEFAULT_COLOUR_LEVEL,
} = require("../utils/colorPalettes.js");

test("all five levels exist and are non-empty", () => {
  assert.deepEqual(COLOUR_LEVELS, [1, 2, 3, 4, 5]);
  COLOUR_LEVELS.forEach((level) => {
    assert.ok(Array.isArray(colorPalettesByLevel[level]));
    assert.ok(colorPalettesByLevel[level].length > 0);
  });
});

test("the colour caps per palette mark match the agreed numbers", () => {
  assert.deepEqual(COLOUR_LEVELS.map((level) => maxColorsByMark.neutral[level]), [4, 5, 6, 7, null]);
  assert.deepEqual(COLOUR_LEVELS.map((level) => maxColorsByMark.colour[level]), [3, 4, 5, 6, null]);
  assert.deepEqual(COLOUR_LEVELS.map((level) => maxColorsByMark.bright[level]), [3, 3, 4, 6, null]);
});

test("getColorRules returns the level's palettes and its caps per mark together", () => {
  assert.deepEqual(getColorRules(1), {
    palettes: colorPalettesByLevel[1],
    maxColors: { neutral: 4, colour: 3, bright: 3 },
    level: 1,
  });
  assert.deepEqual(getColorRules(5).maxColors, { neutral: null, colour: null, bright: null });
});

test("getColorRules falls back to the default level for null/unknown input", () => {
  assert.equal(DEFAULT_COLOUR_LEVEL, 3);

  [null, undefined, "not-a-real-level", 0, 6].forEach((input) => {
    const rules = getColorRules(input);

    assert.equal(rules.palettes, colorPalettesByLevel[DEFAULT_COLOUR_LEVEL]);
    assert.equal(rules.level, DEFAULT_COLOUR_LEVEL);
  });
});

test("resolveColourLevel reads numbers, numeric strings and the old min / mid / max", () => {
  assert.equal(resolveColourLevel(4), 4);
  assert.equal(resolveColourLevel("2"), 2);
  assert.equal(resolveColourLevel("min"), 2);
  assert.equal(resolveColourLevel("mid"), 3);
  assert.equal(resolveColourLevel("max"), 5);
});

/* -------------------- Palette file -------------------- */

const {
  allPalettes,
  BRIGHT_COLOURS,
  QUIET_COLOURS,
  checkPalettes,
  cleanFavouriteColourFamilies,
  favouriteFamilyPalettes,
  fitsFavouriteColours,
} = require("../utils/colorPalettes.js");

// The colours the user can pick (core's colorOptions reads the same file).
const colourOptionNames = new Set(require("../../shared/colors.json").map(({ name }) => name));

test("every palette, bright and quiet colour is one the user can pick", () => {
  allPalettes.forEach((palette) => {
    palette.colours.forEach((colour) => assert.ok(colourOptionNames.has(colour), `${palette.id}: ${colour}`));
  });
  BRIGHT_COLOURS.forEach((colour) => assert.ok(colourOptionNames.has(colour), colour));
  QUIET_COLOURS.forEach((colour) => assert.ok(colourOptionNames.has(colour), colour));
});

// Black with Navy (and nothing else) is only allowed at levels 1 and 2.
const LEVELS_THAT_STOP = ["black-navy"];

test("the levels only grow: every palette fits in one at the next level up", () => {
  const fitsIn = (palette, level) =>
    colorPalettesByLevel[level].some((other) => palette.colours.every((c) => other.colours.includes(c)));

  [1, 2, 3, 4].forEach((level) => {
    colorPalettesByLevel[level]
      .filter((palette) => !LEVELS_THAT_STOP.includes(palette.id))
      .forEach((palette) => assert.ok(fitsIn(palette, level + 1), `${palette.id} at ${level + 1}`));
  });
});

test("every colour is in some palette at every level", () => {
  const everyColour = new Set(allPalettes.flatMap((palette) => palette.colours));

  COLOUR_LEVELS.forEach((level) => {
    const atLevel = new Set(colorPalettesByLevel[level].flatMap((palette) => palette.colours));

    everyColour.forEach((colour) => assert.ok(atLevel.has(colour), `${colour} at ${level}`));
  });
});

test("Black with Navy fits a palette only at levels 1 and 2", () => {
  const fits = (level) =>
    colorPalettesByLevel[level].some((palette) => ["Black", "Navy"].every((c) => palette.colours.includes(c)));

  assert.deepEqual(COLOUR_LEVELS.map(fits), [true, true, false, false, false]);
});

test("Light Blue never sits with Burgundy at level 1", () => {
  colorPalettesByLevel[1].forEach((palette) =>
    assert.ok(!(palette.colours.includes("Light Blue") && palette.colours.includes("Burgundy")), palette.id)
  );
});

test("a neutral palette is only quiet colours, and a bright one has a bright colour", () => {
  allPalettes.forEach((palette) => {
    if (palette.mark === "neutral") {
      assert.ok(palette.colours.every((c) => QUIET_COLOURS.includes(c)), palette.id);
    }

    if (palette.mark === "bright") {
      assert.ok(palette.colours.some((c) => BRIGHT_COLOURS.includes(c)), palette.id);
    }
  });
});

// Caps for made-up palette files.
const CAPS = Object.fromEntries(
  ["neutral", "colour", "bright"].map((mark) => [mark, { 1: 3, 2: 4, 3: 5, 4: 6, 5: null }])
);

test("checkPalettes rejects a colour missing at a level, a missing cap or an unknown default level", () => {
  const file = (fields) => ({
    defaultLevel: 3,
    maxColors: CAPS,
    brightColours: [],
    quietColours: [],
    neutralColours: ["White"],
    colourFamilies: [{ id: "reds", name: "Reds", colours: ["Red"] }],
    palettes: [
      { id: "a", tier: "classic", mark: "colour", levels: [1, 2, 3, 4, 5], colours: ["White"], seasons: [] },
      { id: "b", tier: "bold", mark: "colour", levels: [4, 5], colours: ["Red"], seasons: [] },
    ],
    ...fields,
  });

  assert.throws(() => checkPalettes(file({})), /no level 1 palette has Red/);
  assert.throws(() => checkPalettes(file({ maxColors: { ...CAPS, bright: { 1: 3 } } })), /maxColors\.bright/);
  assert.throws(() => checkPalettes(file({ defaultLevel: "mid" })), /defaultLevel/);
});

test("checkPalettes rejects a duplicate id, an unknown tier, mark, level or season, and a palette with no colours", () => {
  const file = (palette) => ({
    defaultLevel: 3,
    maxColors: CAPS,
    brightColours: [],
    quietColours: ["Navy"],
    neutralColours: ["White"],
    colourFamilies: [{ id: "blues", name: "Blues", colours: ["Navy"] }, { id: "reds", name: "Reds", colours: ["Red"] }],
    palettes: [
      { id: "a", tier: "classic", mark: "neutral", levels: [1, 2, 3, 4, 5], colours: ["Navy", "Red"], seasons: [] },
      palette,
    ],
  });
  const palette = (fields) => ({ id: "b", tier: "bold", mark: "colour", levels: [5], colours: ["Red"], seasons: ["summer"], ...fields });

  assert.doesNotThrow(() => checkPalettes(file(palette({}))));
  assert.throws(() => checkPalettes(file(palette({ id: "a" }))), /used twice/);
  assert.throws(() => checkPalettes(file(palette({ tier: "loud" }))), /tier/);
  assert.throws(() => checkPalettes(file(palette({ mark: "loud" }))), /mark/);
  assert.throws(() => checkPalettes(file(palette({ levels: ["max"] }))), /levels/);
  assert.throws(() => checkPalettes(file(palette({ colours: [] }))), /colour/);
  assert.throws(() => checkPalettes(file(palette({ seasons: ["monsoon"] }))), /seasons/);
  assert.throws(() => checkPalettes(file(palette({ seasons: undefined }))), /seasons/);
  assert.throws(() => checkPalettes(file(palette({ colours: ["Red", "Pink"] }))), /neither a neutral nor in a colour family/);
});

test("checkPalettes rejects a colour that is in two families, or both a neutral and in a family", () => {
  const file = (colourFamilies) => ({
    defaultLevel: 3,
    maxColors: CAPS,
    brightColours: [],
    quietColours: [],
    neutralColours: ["White"],
    colourFamilies,
    palettes: [],
  });

  assert.throws(
    () => checkPalettes(file([{ id: "a", name: "A", colours: ["Navy"] }, { id: "b", name: "B", colours: ["Navy"] }])),
    /another family/
  );
  assert.throws(() => checkPalettes(file([{ id: "a", name: "A", colours: ["White"] }])), /neutral/);
  assert.throws(() => checkPalettes(file([{ id: "a", name: "A", colours: ["Navy"] }, { id: "a", name: "B", colours: ["Red"] }])), /id of its own/);
});

test("cleanFavouriteColourFamilies keeps only real family ids, once each, at most 3", () => {
  assert.deepEqual(cleanFavouriteColourFamilies(["blues", "nope", "blues"]), ["blues"]);
  assert.deepEqual(cleanFavouriteColourFamilies(["blues", "reds", "pinks", "greens"]), ["blues", "reds", "pinks"]);
  assert.deepEqual(cleanFavouriteColourFamilies("blues"), []);
  assert.equal(cleanFavouriteColourFamilies(undefined), undefined);
});

test("a palette is a favourite only if every family in it was picked", () => {
  const ids = (familyIds) => favouriteFamilyPalettes(familyIds).map((palette) => palette.id);

  // Light blue / dark blue / silver / white: Blues only.
  assert.ok(ids(["blues"]).includes("light-blue-dark-blue-silver"));
  // Navy / orange / white: Blues and Warm brights.
  assert.ok(!ids(["blues"]).includes("navy-orange-white"));
  assert.ok(ids(["blues", "warm-brights"]).includes("navy-orange-white"));
  assert.deepEqual(ids([]), []);
});

test("favourite colours need at least one non-neutral colour in a favourite palette", () => {
  const palettes = favouriteFamilyPalettes(["blues"]);

  assert.ok(fitsFavouriteColours(["Light Blue", "White"], palettes));
  assert.ok(!fitsFavouriteColours(["Light Blue", "Orange"], palettes));
  // All neutral: fits a palette, but isn't anyone's favourite colours.
  assert.ok(!fitsFavouriteColours(["Black", "White"], palettes));
  assert.ok(!fitsFavouriteColours(["Light Blue"], []));
});
