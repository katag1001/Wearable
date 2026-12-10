// The app's colours by everyday job name, all on the soft palette in
// ./soft.js (context/visual-language.md). Spacing, radii, type, shadows
// and icon sizes come from ./soft.js only - it has the one scale of each.

import { accent, ink, lines, onWhite, surface } from "./soft";

export const colors = {
  main: ink.main,
  secondary: ink.soft,
  muted: ink.muted,
  inverse: surface.white,

  // Screens sit on the Atmosphere; this is its base, for anything drawn
  // without it (sheets, splash).
  pageBackground: surface.milk,
  // Something chosen - chips, choice cards, segments - and the main
  // button: the lilac as a solid colour (as it looks on white), so one
  // flat fill whatever is behind it.
  // OVERHAUL #18: selected is ink everywhere (was onWhite(accent.mid,
  // 128 / 255), the flat lilac). Labels on it are white (selectedLabel).
  selected: ink.main,
  selectedLabel: surface.white,
  // Quiet fills: grab handles, slider rails, placeholders.
  imageBackground: lines.hairline, // OVERHAUL #19: neutral grey (was accent.wash, lavender)
  // Behind item photos: nothing - their backgrounds are removed, so the
  // clothes sit straight on the page.
  itemBackground: "transparent",

  // Plum-tinted, light.
  overlayBackdrop: "rgba(0, 0, 0, 0.2)", // OVERHAUL #23: neutral (was plum rgba(46, 40, 56, 0.2))
};
