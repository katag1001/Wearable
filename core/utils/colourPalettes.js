// core/utils/colourPalettes.js
//
// The colour palettes (shared/colorPalettes.json - the server reads the same
// file, server/utils/colorPalettes.js) for the browser and the mobile app:
// the palettes at a colour level.

import colorPalettes from "../../shared/colorPalettes.json";
import { colorOptions } from "../constants/optionsBank.js";

const hexByName = Object.fromEntries(colorOptions.map((option) => [option.name, option.value]));

export const COLOUR_LEVELS = [1, 2, 3, 4, 5];
const PALETTE_MARKS = ["neutral", "colour", "bright"];

// Colour levels saved before 1-5 (min / mid / max).
const LEGACY_COLOUR_LEVELS = { min: 2, mid: 3, max: 5 };

// A saved colour level as 1-5 (a number, numeric string or old min / mid /
// max), or the default one - the same as the server's resolveColourLevel.
export const resolveColourLevel = (level) => {
  const value = LEGACY_COLOUR_LEVELS[level] ?? Number(level);

  return COLOUR_LEVELS.includes(value) ? value : colorPalettes.defaultLevel;
};

export const palettesForLevel = (level) => {
  const resolved = resolveColourLevel(level);

  return colorPalettes.palettes.filter((palette) => palette.levels.includes(resolved));
};

// Whether these colours fit one of the level's palettes and stay within the
// colour cap of the calmest palette mark they fit (neutral, then colour,
// then bright) - the server's palette and cap rule
// (server/services/colourLevelService.js), without its bright-piece rule.
export const fitsColourLevel = (colours, level) => {
  const resolved = resolveColourLevel(level);
  const fitting = palettesForLevel(resolved).filter((palette) =>
    colours.every((colour) => palette.colours.includes(colour))
  );

  if (!fitting.length) return false;

  const mark = PALETTE_MARKS.find((candidate) => fitting.some((palette) => palette.mark === candidate));
  const cap = colorPalettes.maxColors[mark][resolved];

  return cap === null || colours.length <= cap;
};

// The swatch colour for a colour name.
export const colourHex = (name) => hexByName[name] || "#cccccc";

