// The backgrounds and stickers an outfit can be decorated with (the outfit
// builder's Backgrounds / Stickers). They're built into the app - the
// pictures are in mobile/assets/decorations - and an outfit saves only
// their ids (Match.background; a sticker's layout key, core/outfits/
// outfitLayout.js stickerKey), so the server needs no change to add one.
//
// To add one: put the picture in mobile/assets/decorations (stickers as
// transparent PNGs, trimmed to the object), and add it to a group below
// with a new id - lower case, digits and dashes (shared/outfitLayout.json
// decorationId). Never change or reuse an id: saved outfits use it. An id
// that's taken out just stops being drawn.
//
// Each group is { key, label, items } - the chips under Backgrounds /
// Stickers. A background is a plain `colour` or a pattern `source`; a
// sticker has a `source`.

import { resolveLayout } from "@core/outfits/outfitLayout.js";

import { myBackgroundById, myStickerById } from "../../platform/myDecorations";

// The Backgrounds and Stickers chip for the user's own
// (platform/myDecorations.js) - its items come from the phone, not from
// here.
export const MY_GROUP = "mine";

// The plain backgrounds' colours are picture content, like the patterns,
// not the app's look - so they're here, not in the theme.
export const BACKGROUND_GROUPS = [
  {
    key: "colour",
    label: "Colour",
    items: [
      { id: "cream", label: "Cream", colour: "#EADBC0" },
      { id: "blush", label: "Blush", colour: "#E9AFBD" },
      { id: "bubblegum", label: "Bubblegum", colour: "#EC85AE" },
      { id: "lilac", label: "Lilac", colour: "#BBA3DD" },
      { id: "baby-blue", label: "Baby blue", colour: "#9DC3E8" },
      { id: "mint", label: "Mint", colour: "#9CD3B6" },
      { id: "butter", label: "Butter", colour: "#F2D675" },
      { id: "sage", label: "Sage", colour: "#A3B78C" },
      { id: "charcoal", label: "Charcoal", colour: "#2E2B2E" },
    ],
  },
  {
    key: "pattern",
    label: "Pattern",
    items: [
      { id: "yellow-plaid", label: "Yellow plaid", source: require("../../../assets/decorations/backgrounds/yellow-plaid.jpg") },
      { id: "pink-plaid", label: "Pink plaid", source: require("../../../assets/decorations/backgrounds/pink-plaid.jpg") },
      { id: "leopard", label: "Leopard", source: require("../../../assets/decorations/backgrounds/leopard.jpg") },
      { id: "zebra", label: "Zebra", source: require("../../../assets/decorations/backgrounds/zebra.jpg") },
    ],
  },
  { key: MY_GROUP, label: "Custom", items: [] },
];

export const STICKER_GROUPS = [
  {
    key: "beauty",
    label: "Beauty",
    items: [
      { id: "lipgloss", label: "Lip gloss", source: require("../../../assets/decorations/stickers/lipgloss.png") },
      { id: "lipstick", label: "Lipstick", source: require("../../../assets/decorations/stickers/lipstick.png") },
      { id: "perfume", label: "Perfume", source: require("../../../assets/decorations/stickers/perfume.png") },
      { id: "flowers", label: "Flowers", source: require("../../../assets/decorations/stickers/flowers.png") },
    ],
  },
  {
    key: "food-drink",
    label: "Food & drink",
    items: [
      { id: "coffee", label: "Coffee", source: require("../../../assets/decorations/stickers/coffee.png") },
      { id: "togo", label: "Keep cup", source: require("../../../assets/decorations/stickers/togo.png") },
      { id: "mug", label: "Mug", source: require("../../../assets/decorations/stickers/mug.png") },
      { id: "pizza", label: "Pizza", source: require("../../../assets/decorations/stickers/pizza.png") },
    ],
  },
  {
    key: "everyday",
    label: "Everyday",
    items: [
      { id: "phone", label: "Phone", source: require("../../../assets/decorations/stickers/phone.png") },
      { id: "camera", label: "Camera", source: require("../../../assets/decorations/stickers/camera.png") },
      { id: "magazine", label: "Magazine", source: require("../../../assets/decorations/stickers/magazine.png") },
      { id: "notepad", label: "Notepad", source: require("../../../assets/decorations/stickers/notepad.png") },
    ],
  },
  { key: MY_GROUP, label: "Custom", items: [] },
];

// id -> the item, with `name` (the label - pieces are labelled by name, as
// clothes are). The same object every time, so a piece never redraws for
// a new one.
const byId = (groups) =>
  new Map(
    groups.flatMap((group) => group.items.map((item) => [item.id, { ...item, name: item.label }]))
  );

const BACKGROUNDS = byId(BACKGROUND_GROUPS);
const STICKERS = byId(STICKER_GROUPS);

// { id, label, colour | source }, or null (none, or one the app doesn't
// have). The user's own too, if they're on this phone.
export const backgroundById = (id) => (id ? BACKGROUNDS.get(id) ?? myBackgroundById(id) : null);

// What a sticker piece draws - { id, label, name, source } - or null.
// The user's own too, if they're on this phone.
export const stickerById = (id) => STICKERS.get(id) ?? myStickerById(id);

// An outfit's pieces to draw, stickers included (core resolveLayout).
export const outfitPieces = (match, shoe = null) => resolveLayout(match, shoe, stickerById);
