// server/services/outfitLayoutService.js
//
// An outfit arranged by hand (the app's Arrange screen and outfit
// builder): where each piece sits on the outfit's canvas, how big it is,
// and which is in front - plus the stickers, words and background added
// to it. Pure - no DB access. The numbers are shared with the app
// (shared/outfitLayout.json):
//  - the canvas is canvasAspect times as tall as it is wide;
//  - each piece is { key, x, y, w }: `key` is a clothing item's id,
//    footwearKey for the outfit's shoes (whichever pair is shown with it),
//    stickerPrefix + a sticker's id (at most maxStickers), or textPrefix +
//    an id for words (at most maxTexts); x / y its centre as a share of
//    the canvas's width / height (0-1); w its width as a share of the
//    canvas's width (minWidth-maxWidth) - its height follows from
//    photoAspect (words: their size, the font being w * textFontRatio of
//    the canvas's width);
//  - stickers and words can be turned: `r`, radians (-pi to pi; left out
//    when upright);
//  - words also have `text` (up to maxTextLength characters, maxTextLines
//    lines), `font` (one of fonts) and `colour` (one of textColours);
//  - the list's order is the layering: the last piece is in front.
// Stickers and backgrounds are pictures built into the app (or kept on
// the user's phone) - only their ids are saved, and only their shape is
// checked here (decorationId), so the app can add new ones without a
// server change. An id the app doesn't know is just not drawn.
// Saving a layout marks the outfit userEdited, so rematching never touches
// it (matchProtection.js).

const {
  footwearKey,
  minWidth,
  maxWidth,
  stickerPrefix,
  maxStickers,
  decorationId,
  textPrefix,
  maxTexts,
  maxTextLength,
  maxTextLines,
  fonts,
  textColours,
} = require("../../shared/outfitLayout.json");

const DECORATION_ID = new RegExp(decorationId);
const FONTS = new Set(fonts);
const TEXT_COLOURS = new Set(textColours);

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const within = (value, min, max) => isNumber(value) && value >= min && value <= max;
const round = (value) => Math.round(value * 10000) / 10000;

const idAfter = (key, prefix) =>
  key.startsWith(prefix) && DECORATION_ID.test(key.slice(prefix.length));

// The words' text, tidied (ends trimmed, no blank lines), or null if it
// isn't allowed.
const cleanText = (text) => {
  if (typeof text !== "string") return null;

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const joined = lines.join("\n");

  return joined && joined.length <= maxTextLength && lines.length <= maxTextLines ? joined : null;
};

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
  let texts = 0;

  for (const piece of layout) {
    const key = String(piece?.key ?? "");
    const sticker = idAfter(key, stickerPrefix);
    const words = idAfter(key, textPrefix);

    if (!allowed.has(key) && !sticker && !words) return { error: "A piece isn't in this outfit." };
    if (seen.has(key)) return { error: "A piece is in the layout twice." };

    if (sticker) stickers += 1;
    if (words) texts += 1;
    if (stickers > maxStickers) return { error: "Too many stickers." };
    if (texts > maxTexts) return { error: "Too many words." };

    if (!within(piece.x, 0, 1) || !within(piece.y, 0, 1) || !within(piece.w, minWidth, maxWidth)) {
      return { error: "A piece is out of place." };
    }

    const cleaned = { key, x: round(piece.x), y: round(piece.y), w: round(piece.w) };

    // Only stickers and words turn; clothes stay upright.
    if (piece.r !== undefined && piece.r !== null && (sticker || words)) {
      if (!within(piece.r, -Math.PI - 0.001, Math.PI + 0.001)) {
        return { error: "A piece is turned too far." };
      }
      if (round(piece.r) !== 0) cleaned.r = round(piece.r);
    }

    if (words) {
      const text = cleanText(piece.text);

      if (!text) return { error: "Words need some text (and not too much)." };
      if (!FONTS.has(piece.font)) return { error: "That font isn't one of ours." };
      if (!TEXT_COLOURS.has(piece.colour)) return { error: "That colour isn't one of ours." };

      Object.assign(cleaned, { text, font: piece.font, colour: piece.colour });
    }

    seen.add(key);
    pieces.push(cleaned);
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
