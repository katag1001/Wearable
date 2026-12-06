// server/services/outfitLayoutService.js
//
// An outfit arranged by hand (the app's Arrange screen and outfit
// builder): where each piece sits on the outfit's canvas, how big it is,
// and which is in front - plus the stickers and background added to it.
// Pure - no DB access. The numbers are shared with the app
// (shared/outfitLayout.json):
//  - the canvas is canvasAspect times as tall as it is wide;
//  - each piece is { key, x, y, w }: `key` is a clothing item's id,
//    footwearKey for the outfit's shoes (whichever pair is shown with it),
//    or stickerPrefix + a sticker's id (at most maxStickers); x / y its
//    centre as a share of the canvas's width / height (0-1); w its width as
//    a share of the canvas's width (minWidth-maxWidth) - its height follows
//    from photoAspect;
//  - the list's order is the layering: the last piece is in front.
// Stickers and backgrounds are pictures built into the app - only their
// ids are saved, and only their shape is checked here (decorationId), so
// the app can add new ones without a server change. An id the app doesn't
// know is just not drawn.
// Saving a layout marks the outfit userEdited, so rematching never touches
// it (matchProtection.js).

const {
  footwearKey,
  minWidth,
  maxWidth,
  stickerPrefix,
  maxStickers,
  decorationId,
} = require("../../shared/outfitLayout.json");

const DECORATION_ID = new RegExp(decorationId);

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const within = (value, min, max) => isNumber(value) && value >= min && value <= max;

const isStickerKey = (key) =>
  key.startsWith(stickerPrefix) && DECORATION_ID.test(key.slice(stickerPrefix.length));

// { layout } - the pieces to save, numbers rounded - or { error }.
// `match`: the outfit (its clothes ids). null clears the layout.
function cleanLayout(layout, match) {
  if (layout === null) return { layout: null };

  if (!Array.isArray(layout) || layout.length === 0) {
    return { error: "A layout is a list of pieces." };
  }

  const allowed = new Set([...(match.clothes || []).map(String), footwearKey]);
  const seen = new Set();
  const pieces = [];
  let stickers = 0;

  for (const piece of layout) {
    const key = String(piece?.key ?? "");
    const sticker = isStickerKey(key);

    if (!allowed.has(key) && !sticker) return { error: "A piece isn't in this outfit." };
    if (seen.has(key)) return { error: "A piece is in the layout twice." };

    if (sticker) stickers += 1;
    if (stickers > maxStickers) return { error: "Too many stickers." };

    if (!within(piece.x, 0, 1) || !within(piece.y, 0, 1) || !within(piece.w, minWidth, maxWidth)) {
      return { error: "A piece is out of place." };
    }

    seen.add(key);
    pieces.push({
      key,
      x: Math.round(piece.x * 10000) / 10000,
      y: Math.round(piece.y * 10000) / 10000,
      w: Math.round(piece.w * 10000) / 10000,
    });
  }

  return { layout: pieces };
}

// { background } - an id, null to clear it, or undefined to leave it as it
// is (not sent: apps from before backgrounds) - or { error }.
function cleanBackground(background) {
  if (background === undefined || background === null) return { background };

  if (typeof background !== "string" || !DECORATION_ID.test(background)) {
    return { error: "That background isn't one of ours." };
  }

  return { background };
}

module.exports = { cleanLayout, cleanBackground };
