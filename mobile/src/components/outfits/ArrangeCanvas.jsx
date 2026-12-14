// An outfit's pieces (and shoes) as cut-out photos on a canvas, to move,
// resize and layer by hand - Build / Edit outfit and the Plan tab's build
// (OutfitBuilder).
//  - Touching a piece selects it and brings it to the front.
//  - Drag a piece to move it (the top-most piece under the finger).
//  - Pinch - anywhere on the canvas - to resize the selected piece (or
//    the one under the fingers); twist two fingers to turn it (stickers
//    and words only - clothes stay upright). While pinching or twisting,
//    and until every finger's up, the piece doesn't move.
//  - Tap the empty canvas to clear the selection.
//  - With `onEditWords`: double-tap words to change them.
//  - With `onRemove`: hold a piece down (REMOVE_HOLD_MS) and a bin appears
//    at the bottom; let go over it to take the piece out of the outfit.
// Built on react-native-gesture-handler (v3 hooks) and Reanimated: the
// pieces move on the UI thread while a finger is down, and the result is
// handed back (onChange) when it lifts - only if something moved.
//
// The canvas keeps its own live positions. Pieces handed back in are only
// taken up where they differ from what it last handed out (a piece added
// or taken out, "Back to rows") - its own result arriving back late never
// snaps a piece that's being moved again. What a piece shows (its item -
// e.g. words just changed) is always taken from the pieces handed in.
//
// `pieces`: [{ key, item, x, y, w, r? }] back to front, positions as
// shares of the canvas (core/outfits/outfitLayout.js), `r` a turn in
// radians. `width`: the canvas's width (its height follows from
// CANVAS_ASPECT). `selectedKey` / `onSelect(key | null)`, `onChange(pieces)`
// (moves, resizes, turns and the new layering), `onRemove(piece)`,
// `onEditWords(piece)`. `imageSize`: the stored photo size to show.
// A piece's item is a clothing item (its photo by `imageKey`), a sticker
// (its picture as `source` - decorations.js) or words (text, font, colour -
// words.js). The outfit's background isn't drawn here: it fills the whole
// space the outfit has, so the screen draws it behind the canvas
// (OutfitBackground).
// OUTFIT-CARD #8: the canvas is the outfit's card now (OutfitBuilder puts
// it on OutfitFrame, background inside, clipped), and a piece can't be
// moved, resized or turned past its edge: it's kept wholly on the card
// (keepInside). Before, only its middle had to stay on the canvas.

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import {
  GestureDetector,
  useLongPressGesture,
  usePanGesture,
  usePinchGesture,
  useRotationGesture,
  useSimultaneousGestures,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { photoSource } from "@core/images/photoSource.js";
import {
  CANVAS_ASPECT,
  MAX_PIECE_WIDTH,
  MIN_PIECE_WIDTH,
  PHOTO_ASPECT,
  canTurn,
  isTextKey,
} from "@core/outfits/outfitLayout.js";

import { iconSizes, ink, semantic, shadows, surface } from "../../theme/soft";
import { WORD_BOX, wordFontSize, wordTextStyle } from "./words";

// How long a piece is held before it can be dropped in the bin.
const REMOVE_HOLD_MS = 350;
// Two taps on the same words within this long: change them.
const DOUBLE_TAP_MS = 350;
// The bin: its size, its gap from the canvas's bottom, and how near its
// centre the finger must be to drop in it.
const BIN_SIZE = 56;
const BIN_GAP = 8;
const BIN_REACH = 52;
// Closer than this (as a share of the canvas, or radians), two positions
// are the same.
const SAME = 1e-6;
// PHOTO-HIT: how far outside a piece (px) a touch still picks it, so small
// pieces stay easy to grab.
const HIT_SLOP = 6;

const toPixel = ({ x, y, w, r }, width, height) => ({
  x: x * width,
  y: y * height,
  w: w * width,
  r: r || 0,
});

const samePlace = (a, b) =>
  !!a &&
  !!b &&
  Math.abs(a.x - b.x) < SAME &&
  Math.abs(a.y - b.y) < SAME &&
  Math.abs(a.w - b.w) < SAME &&
  Math.abs((a.r || 0) - (b.r || 0)) < SAME;

// PHOTO-HIT: half a piece's width and height at its size `w` (see
// halfSize in ArrangeCanvas) - `sizes` words' measured sizes, `ratios`
// photos' own height / width.
const pieceHalfSize = (key, w, canvasWidth, sizes, ratios) => {
  "worklet";
  const base = canvasWidth * MAX_PIECE_WIDTH;
  const scale = base ? w / base : 1;
  const own = sizes[key];

  if (own) return { halfWidth: (own.width * scale) / 2, halfHeight: (own.height * scale) / 2 };

  const boxHeight = w * PHOTO_ASPECT;
  const ratio = ratios[key];

  if (!ratio) return { halfWidth: w / 2, halfHeight: boxHeight / 2 };

  // Taller than the box: it fills the height; otherwise the width.
  return ratio > PHOTO_ASPECT
    ? { halfWidth: boxHeight / ratio / 2, halfHeight: boxHeight / 2 }
    : { halfWidth: w / 2, halfHeight: (w * ratio) / 2 };
};

// PHOTO-MASK (new): an item's photoMask ("<cols>.<rows>.<hex>", server
// services/photoMaskService.js) as { cols, rows, cells } - cells row by
// row, 1 = clothing - or null (none, or not one we can read).
const decodeMask = (text) => {
  if (!text) return null;

  const [colsText, rowsText, hex] = String(text).split(".");
  const cols = Number(colsText);
  const rows = Number(rowsText);

  if (!(cols > 0) || !(rows > 0) || !hex || hex.length * 4 < cols * rows) return null;

  const cells = [];
  for (let i = 0; i < cols * rows; i += 1) {
    const nibble = parseInt(hex[i >> 2], 16);
    cells.push((nibble >> (3 - (i & 3))) & 1);
  }

  return { cols, rows, cells };
};

// PHOTO-MASK (new): whether the point (u, v) - shares (0-1) of the photo's
// width and height - is on clothing in `mask`, or within one cell of it
// (so edges, thin straps and cuffs stay easy to grab).
const onClothing = (mask, u, v) => {
  "worklet";
  const { cols, rows, cells } = mask;
  const col = Math.min(cols - 1, Math.max(0, Math.floor(u * cols)));
  const row = Math.min(rows - 1, Math.max(0, Math.floor(v * rows)));

  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const c = col + dx;
      const r = row + dy;
      if (c >= 0 && c < cols && r >= 0 && r < rows && cells[r * cols + c]) return true;
    }
  }

  return false;
};

// HIT-DEBUG (TEMPORARY - remove once the touch areas are checked): draws
// each piece's touch area as a thin red outline (without the HIT_SLOP
// margin, which adds 6px all round). Set false or delete to hide.
const SHOW_HIT_AREAS = true;

const HitArea = ({ pieceKey, positions, size, sizes, ratios }) => {
  const style = useAnimatedStyle(() => {
    const place = positions.value[pieceKey];

    if (!place) return { opacity: 0 };

    const { halfWidth, halfHeight } = pieceHalfSize(
      pieceKey,
      place.w,
      size.value.width,
      sizes.value,
      ratios.value
    );

    return {
      opacity: 1,
      width: halfWidth * 2,
      height: halfHeight * 2,
      transform: [
        { translateX: place.x - halfWidth },
        { translateY: place.y - halfHeight },
        { rotate: `${place.r || 0}rad` },
      ],
    };
  });

  return <Animated.View style={[styles.piece, styles.hitArea, style]} pointerEvents="none" />;
};

// A piece's live style: where it is, how big and how turned, as a
// transform of a box laid out once (`boxWidth` x `boxHeight`, the piece at
// its largest) - so moving, resizing, turning and letting go never re-lay
// it out (which flashed it for a frame).
const usePlacedStyle = (pieceKey, positions, active, lifted, base, boxWidth, boxHeight) =>
  useAnimatedStyle(() => {
    const place = positions.value[pieceKey];

    if (!place || !base) return { opacity: 0 };

    const held = lifted.value && active.value === pieceKey;

    return {
      opacity: held ? 0.7 : 1,
      transform: [
        { translateX: place.x - boxWidth / 2 },
        { translateY: place.y - boxHeight / 2 },
        { rotate: `${place.r || 0}rad` },
        { scale: (place.w / base) * (held ? 1.05 : 1) },
      ],
    };
  });

// A photo (clothes, shoes, a sticker). Redrawn only when its photo or the
// canvas changes, with the same image source each time (a new one each
// render could make the photo load again).
// PHOTO-HIT: `ratios` - each photo's own height / width, noted once it
// loads, so touches (pieceAt) and keeping it on the card (keepInside) use
// the area the photo really fills in its 3:4 box, not the whole box.
const Piece = memo(function Piece({
  pieceKey,
  item,
  canvasWidth,
  positions,
  active,
  lifted,
  imageSize,
  ratios,
  masks,
}) {
  // PHOTO-MASK: the item's clothing mask (server photoMaskService), for
  // pieceAt - or none (stickers, photos with no see-through parts).
  const photoMask = item.photoMask;
  useEffect(() => {
    const mask = decodeMask(photoMask);
    const next = { ...masks.value };
    if (mask) next[pieceKey] = mask;
    else delete next[pieceKey];
    masks.value = next;
  }, [photoMask, pieceKey, masks]);

  const baseWidth = canvasWidth * MAX_PIECE_WIDTH;
  const baseHeight = baseWidth * PHOTO_ASPECT;
  const source = useMemo(
    () => item.source ?? photoSource(item.imageKey, imageSize),
    [item.source, item.imageKey, imageSize]
  );
  const style = usePlacedStyle(pieceKey, positions, active, lifted, baseWidth, baseWidth, baseHeight);

  // PHOTO-HIT (new).
  const loaded = (event) => {
    const { width, height } = event?.source ?? {};
    if (width > 0 && height > 0) ratios.value = { ...ratios.value, [pieceKey]: height / width };
  };

  return (
    <Animated.View
      style={[styles.piece, { width: baseWidth, height: baseHeight }, style]}
      pointerEvents="none"
    >
      <Image
        source={source}
        style={styles.photo}
        contentFit="contain"
        accessibilityLabel={item.name}
        onLoad={loaded}
      />
    </Animated.View>
  );
});

// Words, laid out at their largest in a box big enough for any (WORD_BOX)
// and centred in it. Their own size is measured (`sizes`) so touches find
// them.
const WordsPiece = memo(function WordsPiece({ pieceKey, item, canvasWidth, positions, active, lifted, sizes }) {
  const base = canvasWidth * MAX_PIECE_WIDTH;
  const fontSize = wordFontSize(MAX_PIECE_WIDTH, canvasWidth);
  const boxWidth = fontSize * WORD_BOX.width;
  const boxHeight = fontSize * WORD_BOX.height;
  const style = usePlacedStyle(pieceKey, positions, active, lifted, base, boxWidth, boxHeight);

  const measured = (event) => {
    const { width, height } = event.nativeEvent.layout;
    sizes.value = { ...sizes.value, [pieceKey]: { width, height } };
  };

  return (
    <Animated.View
      style={[styles.piece, styles.wordsBox, { width: boxWidth, height: boxHeight }, style]}
      pointerEvents="none"
    >
      <Text style={wordTextStyle(item, fontSize)} onLayout={measured}>
        {item.text}
      </Text>
    </Animated.View>
  );
});

const Bin = ({ overBin }) => {
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: overBin.value ? 1.2 : 1 }],
    backgroundColor: overBin.value ? semantic.errorWash : surface.white,
  }));

  return (
    <Animated.View style={[styles.bin, style]} pointerEvents="none">
      <MaterialCommunityIcons
        name="trash-can-outline"
        size={iconSizes.regular}
        color={ink.muted}
        accessibilityLabel="Drop here to take it out"
      />
    </Animated.View>
  );
};

export const ArrangeCanvas = ({
  pieces,
  width,
  selectedKey,
  onSelect,
  onChange,
  onRemove,
  onEditWords,
  imageSize = 800,
}) => {
  const height = width * CANVAS_ASPECT;
  const canRemove = Boolean(onRemove);
  // The bin, while a piece is held.
  const [binShown, setBinShown] = useState(false);

  // key -> { x, y, w, r } in pixels (r in radians), live.
  const positions = useSharedValue(
    Object.fromEntries(pieces.map((piece) => [piece.key, toPixel(piece, width, height)]))
  );
  const order = useSharedValue(pieces.map((piece) => piece.key));
  // key -> true for the pieces that turn (stickers, words); and words' own
  // size at their largest, as measured ({ width, height }).
  const turnable = useSharedValue({});
  const sizes = useSharedValue({});
  // PHOTO-HIT: key -> a photo's own height / width, once it's loaded.
  const ratios = useSharedValue({});
  // PHOTO-MASK: key -> a photo's clothing mask ({ cols, rows, cells }).
  const masks = useSharedValue({});
  const size = useSharedValue({ width, height });
  const selected = useSharedValue(selectedKey ?? "");
  // The piece the current touch is moving, resizing or turning ("" for
  // none).
  const active = useSharedValue("");
  // Anything moved, resized or turned since the first finger went down.
  const moved = useSharedValue(false);
  const startWidth = useSharedValue(0);
  const startScale = useSharedValue(1);
  const startTurn = useSharedValue(0);
  const startRotation = useSharedValue(0);
  // Held long enough to drop in the bin, and over it now.
  const lifted = useSharedValue(false);
  const overBin = useSharedValue(false);
  // A pinch or twist has started since the first finger went down: the
  // drag stays still until every finger's up (two fingers' midpoint
  // wanders, and jumps as a finger lands or lifts).
  const pinched = useSharedValue(false);

  // The latest props, for the callbacks the gestures call back on.
  const latest = useRef({});
  latest.current = { pieces, width, height, onSelect, onChange, onRemove, onEditWords };
  // The pieces as last handed out by onChange (back to front), or null
  // once the ones handed in are news; and the canvas size the live
  // positions are in.
  const handedOut = useRef(null);
  const sizedFor = useRef({ width, height });
  // The last tap on words ({ key, at }), to spot a double tap.
  const lastTap = useRef(null);

  // The pieces handed in, taken up only where they're news (see above).
  const signature = pieces.map(({ key, x, y, w, r }) => `${key}:${x}:${y}:${w}:${r || 0}`).join("|");

  useEffect(() => {
    const { pieces: current } = latest.current;
    const resized = sizedFor.current.width !== width || sizedFor.current.height !== height;
    const live = positions.value;
    const out = new Map((handedOut.current || []).map((piece) => [piece.key, piece]));
    let news = resized || current.length !== out.size;

    positions.value = Object.fromEntries(
      current.map((piece) => {
        const keep = !resized && live[piece.key] && samePlace(out.get(piece.key), piece);
        if (!keep) news = true;
        return [piece.key, keep ? live[piece.key] : toPixel(piece, width, height)];
      })
    );
    order.value = current.map((piece) => piece.key);
    turnable.value = Object.fromEntries(
      current.filter((piece) => canTurn(piece.key)).map((piece) => [piece.key, true])
    );
    size.value = { width, height };
    sizedFor.current = { width, height };
    if (news) handedOut.current = null;
  }, [signature, width, height, positions, order, turnable, size]);

  useEffect(() => {
    selected.value = selectedKey ?? "";
  }, [selectedKey, selected]);

  // The pieces as they are now: in the order and places last handed out
  // (they may not have come back in yet), or as handed in - showing what
  // the ones handed in show.
  const currentPieces = () => {
    const { pieces: handedIn } = latest.current;
    const out = handedOut.current;
    const byKey = new Map(handedIn.map((piece) => [piece.key, piece]));
    const sameSet =
      out && out.length === handedIn.length && out.every((piece) => byKey.has(piece.key));

    return sameSet ? out.map((piece) => ({ ...piece, item: byKey.get(piece.key).item })) : handedIn;
  };

  // Hands `next` out, with the live positions `placed` (pixels) on it.
  const handOut = (next, placed) => {
    const { width: w, height: h, onChange: change } = latest.current;
    const withPlaces = next.map((piece) => {
      const place = placed[piece.key];
      return place
        ? { ...piece, x: place.x / w, y: place.y / h, w: place.w / w, r: place.r || 0 }
        : piece;
    });

    handedOut.current = withPlaces;
    change(withPlaces);
  };

  const commit = useCallback((placed) => handOut(currentPieces(), placed), []);

  // Touched: selected, and to the front (unless it's there already).
  const touched = useCallback((key, placed) => {
    latest.current.onSelect(key);

    const list = currentPieces();
    const piece = list.find((entry) => entry.key === key);

    if (!piece || list[list.length - 1].key === key) return;

    handOut([...list.filter((entry) => entry.key !== key), piece], placed);
  }, []);

  // A tap: on the empty canvas, nothing's selected; twice on the same
  // words, change them.
  const tapped = useCallback((key) => {
    const { onSelect: select, onEditWords: editWords, pieces: handedIn } = latest.current;

    if (!key) {
      select(null);
      lastTap.current = null;
      return;
    }

    if (!isTextKey(key) || !editWords) return;

    const now = Date.now();
    const previous = lastTap.current;

    if (previous && previous.key === key && now - previous.at < DOUBLE_TAP_MS) {
      lastTap.current = null;
      const piece = handedIn.find((entry) => entry.key === key);
      if (piece) editWords(piece);
      return;
    }

    lastTap.current = { key, at: now };
  }, []);

  const remove = useCallback((key) => {
    const piece = latest.current.pieces.find((entry) => entry.key === key);
    if (piece) latest.current.onRemove?.(piece);
  }, []);

  // PHOTO-HIT (new): half a piece's width and height at its size `w` - the
  // words' measured size, or the area its photo fills in its 3:4 box
  // (contentFit "contain", centred), or the whole box until the photo's
  // loaded. Was the whole box for every photo.
  const halfSize = (key, w) => {
    "worklet";
    return pieceHalfSize(key, w, size.value.width, sizes.value, ratios.value);
  };

  // The top-most piece under (px, py), or "": the area it fills
  // (halfSize), at its size and turn, plus HIT_SLOP all round.
  const pieceAt = (px, py) => {
    "worklet";
    const keys = order.value;
    const placed = positions.value;
    const base = size.value.width * MAX_PIECE_WIDTH;

    for (let i = keys.length - 1; i >= 0; i -= 1) {
      const key = keys[i];
      const place = placed[key];

      if (place && base) {
        // PHOTO-HIT: was the whole 3:4 box for a photo.
        const { halfWidth: ownHalfWidth, halfHeight: ownHalfHeight } = halfSize(key, place.w);
        const halfWidth = ownHalfWidth + HIT_SLOP;
        const halfHeight = ownHalfHeight + HIT_SLOP;
        // The touch in the piece's own (unturned) frame.
        const turn = -(place.r || 0);
        const dx = px - place.x;
        const dy = py - place.y;
        const localX = dx * Math.cos(turn) - dy * Math.sin(turn);
        const localY = dx * Math.sin(turn) + dy * Math.cos(turn);

        if (Math.abs(localX) <= halfWidth && Math.abs(localY) <= halfHeight) {
          // PHOTO-MASK: with a mask, only on (or next to) the clothing
          // itself - else the next piece down gets the chance.
          const mask = masks.value[key];
          // (Only once the photo's shape is known, so the grid lines up.)
          if (!mask || !ratios.value[key] || !ownHalfWidth || !ownHalfHeight) return key;

          const u = (localX + ownHalfWidth) / (2 * ownHalfWidth);
          const v = (localY + ownHalfHeight) / (2 * ownHalfHeight);
          if (onClothing(mask, u, v)) return key;
        }
      }
    }

    return "";
  };

  // OUTFIT-CARD #8 (new): `place` moved back so the whole piece is on the
  // canvas - its box (a photo's, or the words' measured size) at its size
  // and turn. One bigger than the canvas is centred on it.
  const keepInside = (key, place) => {
    "worklet";
    const { width: canvasWidth, height: canvasHeight } = size.value;
    // PHOTO-HIT: the area the photo fills (was its whole 3:4 box).
    const { halfWidth, halfHeight } = halfSize(key, place.w);
    const turn = place.r || 0;
    const cos = Math.abs(Math.cos(turn));
    const sin = Math.abs(Math.sin(turn));
    const reachX = halfWidth * cos + halfHeight * sin;
    const reachY = halfWidth * sin + halfHeight * cos;
    const within = (value, reach, length) =>
      reach * 2 >= length ? length / 2 : Math.min(length - reach, Math.max(reach, value));

    return {
      ...place,
      x: within(place.x, reachX, canvasWidth),
      y: within(place.y, reachY, canvasHeight),
    };
  };

  // Whether (px, py) is over the bin.
  const nearBin = (px, py) => {
    "worklet";
    const binX = size.value.width / 2;
    const binY = size.value.height - BIN_GAP - BIN_SIZE / 2;

    return Math.hypot(px - binX, py - binY) <= BIN_REACH;
  };

  const pan = usePanGesture({
    onBegin: (event) => {
      "worklet";
      const key = pieceAt(event.x, event.y);

      active.value = key;
      moved.value = false;
      lifted.value = false;
      overBin.value = false;
      pinched.value = false;
      if (key) scheduleOnRN(touched, key, positions.value);
    },
    onUpdate: (event) => {
      "worklet";
      const key = active.value;
      const place = key ? positions.value[key] : null;

      if (!place || pinched.value) return;

      overBin.value = lifted.value && nearBin(event.x, event.y);
      moved.value = true;
      // OUTFIT-CARD #8: kept wholly on the card (was only its middle:
      // x / y each clamped between 0 and the canvas's width / height).
      positions.value = {
        ...positions.value,
        [key]: keepInside(key, {
          ...place,
          x: place.x + event.changeX,
          y: place.y + event.changeY,
        }),
      };
    },
    onFinalize: () => {
      "worklet";
      const key = active.value;

      if (key && lifted.value && overBin.value) {
        scheduleOnRN(remove, key);
      } else if (key && moved.value) {
        scheduleOnRN(commit, positions.value);
      }

      if (lifted.value) scheduleOnRN(setBinShown, false);
      moved.value = false;
      lifted.value = false;
      overBin.value = false;
    },
  });

  const hold = useLongPressGesture({
    enabled: canRemove,
    minDuration: REMOVE_HOLD_MS,
    onActivate: (event) => {
      "worklet";
      const key = active.value || pieceAt(event.x, event.y);

      if (!key) return;

      active.value = key;
      lifted.value = true;
      scheduleOnRN(setBinShown, true);
    },
  });

  const pinch = usePinchGesture({
    onActivate: (event) => {
      "worklet";
      const key = active.value || selected.value;
      const place = key ? positions.value[key] : null;

      if (!place) return;

      active.value = key;
      pinched.value = true;
      startWidth.value = place.w;
      // The pinch has usually already grown a little by the time it starts:
      // measure from here, so the piece doesn't jump.
      startScale.value = event.scale || 1;
    },
    onUpdate: (event) => {
      "worklet";
      const key = active.value;
      const place = key ? positions.value[key] : null;

      if (!place || !pinched.value) return;

      const canvasWidth = size.value.width;
      const next = Math.min(
        MAX_PIECE_WIDTH * canvasWidth,
        Math.max(MIN_PIECE_WIDTH * canvasWidth, startWidth.value * (event.scale / startScale.value))
      );

      moved.value = true;
      // OUTFIT-CARD #8: grown pieces are nudged back onto the card.
      positions.value = { ...positions.value, [key]: keepInside(key, { ...place, w: next }) };
    },
  });

  const twist = useRotationGesture({
    onActivate: (event) => {
      "worklet";
      const key = active.value || selected.value;
      const place = key ? positions.value[key] : null;

      if (!place || !turnable.value[key]) return;

      active.value = key;
      pinched.value = true;
      startTurn.value = place.r || 0;
      // As with pinching: measure from where the twist is when it starts.
      startRotation.value = event.rotation || 0;
    },
    onUpdate: (event) => {
      "worklet";
      const key = active.value;
      const place = key ? positions.value[key] : null;

      if (!place || !pinched.value || !turnable.value[key]) return;

      moved.value = true;
      positions.value = {
        ...positions.value,
        // OUTFIT-CARD #8: kept on the card as it turns.
        [key]: keepInside(key, { ...place, r: startTurn.value + (event.rotation - startRotation.value) }),
      };
    },
  });

  const tap = useTapGesture({
    onActivate: (event) => {
      "worklet";
      scheduleOnRN(tapped, pieceAt(event.x, event.y));
    },
  });

  const gesture = useSimultaneousGestures(pan, pinch, twist, tap, hold);

  return (
    <GestureDetector gesture={gesture}>
      <View style={[styles.canvas, { width, height }]}>
        {pieces.map((piece) =>
          isTextKey(piece.key) ? (
            <WordsPiece
              key={piece.key}
              pieceKey={piece.key}
              item={piece.item}
              canvasWidth={width}
              positions={positions}
              active={active}
              lifted={lifted}
              sizes={sizes}
            />
          ) : (
            <Piece
              key={piece.key}
              pieceKey={piece.key}
              item={piece.item}
              canvasWidth={width}
              positions={positions}
              active={active}
              lifted={lifted}
              imageSize={imageSize}
              ratios={ratios}
              masks={masks}
            />
          )
        )}
        {/* HIT-DEBUG (TEMPORARY) */}
        {SHOW_HIT_AREAS
          ? pieces.map((piece) => (
              <HitArea
                key={`hit-${piece.key}`}
                pieceKey={piece.key}
                positions={positions}
                size={size}
                sizes={sizes}
                ratios={ratios}
              />
            ))
          : null}
        {binShown ? <Bin overBin={overBin} /> : null}
      </View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  canvas: {
    alignSelf: "center",
  },
  piece: {
    position: "absolute",
    left: 0,
    top: 0,
  },
  // HIT-DEBUG (TEMPORARY).
  hitArea: {
    borderWidth: 1,
    borderColor: "red",
  },
  wordsBox: {
    alignItems: "center",
    justifyContent: "center",
  },
  photo: {
    width: "100%",
    height: "100%",
  },
  bin: {
    position: "absolute",
    bottom: BIN_GAP,
    left: "50%",
    marginLeft: -BIN_SIZE / 2,
    width: BIN_SIZE,
    height: BIN_SIZE,
    borderRadius: BIN_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: shadows.raised,
  },
});
