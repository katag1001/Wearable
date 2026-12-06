// core/outfits/outfitLayout.js
//
// An outfit arranged by hand (Match.layout - server/services/
// outfitLayoutService.js has the rules, shared/outfitLayout.json the
// numbers). The canvas is CANVAS_ASPECT times as tall as it's wide; each
// piece is { key, x, y, w } - its centre as a share of the canvas's width
// and height, its width as a share of the canvas's width (each photo is
// PHOTO_ASPECT times as tall as wide). The last piece is in front. `key` is
// a clothing item's id, or FOOTWEAR_KEY for whichever shoes are shown.
//
// Pure - shared by the phone's Arrange screen and every outfit picture
// (OutfitImages).

import layoutSpec from "../../shared/outfitLayout.json";
import { outfitRows } from "../today/outfitRows.js";

export const CANVAS_ASPECT = layoutSpec.canvasAspect;
export const PHOTO_ASPECT = layoutSpec.photoAspect;
export const FOOTWEAR_KEY = layoutSpec.footwearKey;
export const MIN_PIECE_WIDTH = layoutSpec.minWidth;
export const MAX_PIECE_WIDTH = layoutSpec.maxWidth;

const GAP = 0.02;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const keyOf = (item, isShoe) => (isShoe ? FOOTWEAR_KEY : String(item._id));

// Whether the outfit has been arranged by hand.
export const hasLayout = (match) => Array.isArray(match?.layout) && match.layout.length > 0;

// The automatic layout, as positions: the rows Today shows (upper: outer
// and tops; lower: one-pieces and bottoms, with the shoes), two to a line,
// centred on the canvas. [{ key, item, x, y, w }].
export const defaultLayout = (clothes, shoe = null) => {
  const rows = outfitRows(clothes).map((row) => row.map((item) => ({ item, isShoe: false })));
  const shoePiece = shoe ? [{ item: shoe, isShoe: true }] : [];

  if (shoePiece.length) {
    if (rows.length && !["top", "outer"].includes(rows[rows.length - 1][0].item.type)) {
      rows[rows.length - 1] = [...rows[rows.length - 1], ...shoePiece];
    } else {
      rows.push(shoePiece);
    }
  }

  const count = rows.reduce((sum, row) => sum + row.length, 0);

  if (!count) return [];

  const columns = count === 1 ? 1 : 2;
  const lines = rows.flatMap((row) => {
    const chunks = [];
    for (let i = 0; i < row.length; i += columns) chunks.push(row.slice(i, i + columns));
    return chunks;
  });

  // As wide as fits both ways: `columns` across, every line down.
  const widthFit = (1 - GAP * (columns - 1)) / columns;
  const heightFit = (CANVAS_ASPECT - GAP * (lines.length - 1)) / lines.length / PHOTO_ASPECT;
  const w = Math.min(widthFit, heightFit, MAX_PIECE_WIDTH) * 0.95;
  const h = w * PHOTO_ASPECT;
  const totalHeight = lines.length * h + GAP * (lines.length - 1);
  const top = (CANVAS_ASPECT - totalHeight) / 2;

  return lines.flatMap((line, lineIndex) => {
    const lineWidth = line.length * w + GAP * (line.length - 1);
    const left = (1 - lineWidth) / 2;
    const centreY = top + lineIndex * (h + GAP) + h / 2;

    return line.map(({ item, isShoe }, index) => ({
      key: keyOf(item, isShoe),
      item,
      x: left + index * (w + GAP) + w / 2,
      y: centreY / CANVAS_ASPECT,
      w,
    }));
  });
};

// The pieces to draw, back to front: the saved layout's pieces that are
// still in the outfit, in its order, then any piece it doesn't have (an
// item swapped in since, or shoes when none were arranged) where the
// automatic layout puts it. [{ key, item, x, y, w }].
export const resolveLayout = (match, shoe = null) => {
  const clothes = (match?.clothes || []).filter((item) => item?.imageKey);
  const automatic = defaultLayout(clothes, shoe?.imageKey ? shoe : null);

  if (!hasLayout(match)) return automatic;

  const byKey = new Map(automatic.map((piece) => [piece.key, piece]));
  const saved = match.layout
    .filter((piece) => byKey.has(piece.key))
    .map((piece) => ({ ...byKey.get(piece.key), x: piece.x, y: piece.y, w: piece.w }));
  const savedKeys = new Set(saved.map((piece) => piece.key));

  return [...saved, ...automatic.filter((piece) => !savedKeys.has(piece.key))];
};

// The pieces as the server saves them, kept on the canvas.
export const toSavedLayout = (pieces) =>
  pieces.map(({ key, x, y, w }) => ({
    key,
    x: clamp(x, 0, 1),
    y: clamp(y, 0, 1),
    w: clamp(w, MIN_PIECE_WIDTH, MAX_PIECE_WIDTH),
  }));
