// Words added to an outfit (the outfit builder's Words): the fonts, in
// the groups the builder's chips show, and the colours. The ids are
// shared with the server (shared/outfitLayout.json fonts / textColours),
// which only accepts those - to add one, add its id there too.
//
// Fonts are Google Fonts (@expo-google-fonts), one weight each, loaded at
// start-up with the app's own (app/_layout.jsx WORD_FONT_FILES).
//
// The colours are picture content, like the backgrounds, not the app's
// look - so they're here, not in the theme. Each has an outline (a soft
// shadow all round) in a contrasting colour, so words read on any
// background.

import { Caveat_700Bold } from "@expo-google-fonts/caveat/700Bold";
import { Pacifico_400Regular } from "@expo-google-fonts/pacifico/400Regular";
import { Bungee_400Regular } from "@expo-google-fonts/bungee/400Regular";
import { RubikMonoOne_400Regular } from "@expo-google-fonts/rubik-mono-one/400Regular";
import { Monoton_400Regular } from "@expo-google-fonts/monoton/400Regular";
import { Lobster_400Regular } from "@expo-google-fonts/lobster/400Regular";
import { AbrilFatface_400Regular } from "@expo-google-fonts/abril-fatface/400Regular";
import { PlayfairDisplay_700Bold } from "@expo-google-fonts/playfair-display/700Bold";

import { TEXT_FONT_RATIO } from "@core/outfits/outfitLayout.js";

// For useFonts: family name -> file.
export const WORD_FONT_FILES = {
  Caveat_700Bold,
  Pacifico_400Regular,
  Bungee_400Regular,
  RubikMonoOne_400Regular,
  Monoton_400Regular,
  Lobster_400Regular,
  AbrilFatface_400Regular,
  PlayfairDisplay_700Bold,
};

export const WORD_GROUPS = [
  {
    key: "handwritten",
    label: "Handwritten",
    items: [
      { id: "caveat", label: "Caveat", family: "Caveat_700Bold" },
      { id: "pacifico", label: "Pacifico", family: "Pacifico_400Regular" },
    ],
  },
  {
    key: "bold",
    label: "Bold",
    items: [
      { id: "bungee", label: "Bungee", family: "Bungee_400Regular" },
      { id: "rubik-mono-one", label: "Rubik Mono", family: "RubikMonoOne_400Regular" },
    ],
  },
  {
    key: "retro",
    label: "Retro",
    items: [
      { id: "monoton", label: "Monoton", family: "Monoton_400Regular" },
      { id: "lobster", label: "Lobster", family: "Lobster_400Regular" },
    ],
  },
  {
    key: "classic",
    label: "Classic",
    items: [
      { id: "abril-fatface", label: "Abril", family: "AbrilFatface_400Regular" },
      { id: "playfair", label: "Playfair", family: "PlayfairDisplay_700Bold" },
    ],
  },
];

const DARK_OUTLINE = "rgba(30, 27, 30, 0.55)";
const LIGHT_OUTLINE = "rgba(255, 255, 255, 0.85)";

export const WORD_COLOURS = [
  { id: "white", label: "White", colour: "#FFFFFF", outline: DARK_OUTLINE },
  { id: "black", label: "Black", colour: "#1E1B1E", outline: LIGHT_OUTLINE },
  { id: "hot-pink", label: "Hot pink", colour: "#E8458B", outline: LIGHT_OUTLINE },
  { id: "red", label: "Red", colour: "#D7263D", outline: LIGHT_OUTLINE },
  { id: "orange", label: "Orange", colour: "#F28C28", outline: DARK_OUTLINE },
  { id: "yellow", label: "Yellow", colour: "#F5D547", outline: DARK_OUTLINE },
  { id: "green", label: "Green", colour: "#3FA66B", outline: LIGHT_OUTLINE },
  { id: "blue", label: "Blue", colour: "#3C7DD9", outline: LIGHT_OUTLINE },
  { id: "lilac", label: "Lilac", colour: "#A98BD9", outline: LIGHT_OUTLINE },
];

export const DEFAULT_WORD_COLOUR = "black";

const FONTS = new Map(WORD_GROUPS.flatMap((group) => group.items.map((font) => [font.id, font])));
const COLOURS = new Map(WORD_COLOURS.map((colour) => [colour.id, colour]));

export const wordFontById = (id) => FONTS.get(id) ?? WORD_GROUPS[0].items[0];
export const wordColourById = (id) => COLOURS.get(id) ?? COLOURS.get(DEFAULT_WORD_COLOUR);

// The box words are laid out in, in font sizes: wide and tall enough for
// the longest words allowed, so they wrap the same wherever they're drawn.
// They're centred in it, and it's centred on the piece's spot.
export const WORD_BOX = { width: 24, height: 8 };

// Words' text style at `fontSize`.
export const wordTextStyle = ({ font, colour }, fontSize) => {
  const { outline, colour: color } = wordColourById(colour);

  return {
    fontFamily: wordFontById(font).family,
    fontSize,
    color,
    textAlign: "center",
    textShadowColor: outline,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: Math.max(2, fontSize * 0.12),
  };
};

// The font size for words `w` wide (a share of the canvas's width) on a
// canvas `canvasWidth` across.
export const wordFontSize = (w, canvasWidth) => w * canvasWidth * TEXT_FONT_RATIO;
