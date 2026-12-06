// An outfit's pieces (and shoes) as cut-out photos on a canvas, to move,
// resize and layer by hand - the Arrange screen and Build / Edit outfit.
//  - Touching a piece selects it and brings it to the front.
//  - Drag a piece to move it (the top-most piece under the finger).
//  - Pinch - anywhere on the canvas - to resize the selected piece (or
//    the one under the fingers). While pinching, and until every finger's
//    up, the piece only changes size.
//  - Tap the empty canvas to clear the selection.
//  - With `onRemove`: hold a piece down (REMOVE_HOLD_MS) and a bin appears
//    at the bottom; let go over it to take the piece out of the outfit.
// Built on react-native-gesture-handler (v3 hooks) and Reanimated: the
// pieces move on the UI thread while a finger is down, and the result is
// handed back (onChange) when it lifts - only if something moved.
//
// The canvas keeps its own live positions. Pieces handed back in are only
// taken up where they differ from what it last handed out (a piece added
// or taken out, "Back to rows") - its own result arriving back late never
// snaps a piece that's being moved again.
//
// `pieces`: [{ key, item, x, y, w }] back to front, positions as shares of
// the canvas (core/outfits/outfitLayout.js). `width`: the canvas's width
// (its height follows from CANVAS_ASPECT). `selectedKey` / `onSelect(key
// | null)`, `onChange(pieces)` (moves, resizes and the new layering),
// `onRemove(piece)`. `imageSize`: the stored photo size to show.
// A piece's item is a clothing item (its photo by `imageKey`) or a sticker
// (its picture as `source` - decorations.js). The outfit's background
// isn't drawn here: it fills the whole space the outfit has, so the screen
// draws it behind the canvas (OutfitBackground).

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import {
  GestureDetector,
  useLongPressGesture,
  usePanGesture,
  usePinchGesture,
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
} from "@core/outfits/outfitLayout.js";

import { iconSizes, ink, semantic, shadows, surface } from "../../theme/soft";

// How long a piece is held before it can be dropped in the bin.
const REMOVE_HOLD_MS = 350;
// The bin: its size, its gap from the canvas's bottom, and how near its
// centre the finger must be to drop in it.
const BIN_SIZE = 56;
const BIN_GAP = 8;
const BIN_REACH = 52;
// Closer than this (as a share of the canvas), two positions are the same.
const SAME = 1e-6;

const toPixel = ({ x, y, w }, width, height) => ({ x: x * width, y: y * height, w: w * width });

const samePlace = (a, b) =>
  !!a && !!b && Math.abs(a.x - b.x) < SAME && Math.abs(a.y - b.y) < SAME && Math.abs(a.w - b.w) < SAME;

// Every piece is laid out once at the largest size a piece can be, and
// placed and sized only by a transform - so moving, resizing and letting
// go never re-lay it out (which flashed it for a frame). Redrawn only when
// its photo or the canvas changes, with the same image source each time
// (a new one each render could make the photo load again).
const Piece = memo(function Piece({ pieceKey, item, canvasWidth, positions, active, lifted, imageSize }) {
  const baseWidth = canvasWidth * MAX_PIECE_WIDTH;
  const baseHeight = baseWidth * PHOTO_ASPECT;
  const source = useMemo(
    () => item.source ?? photoSource(item.imageKey, imageSize),
    [item.source, item.imageKey, imageSize]
  );

  const style = useAnimatedStyle(() => {
    const place = positions.value[pieceKey];

    if (!place || !baseWidth) return { opacity: 0 };

    const held = lifted.value && active.value === pieceKey;

    return {
      opacity: held ? 0.7 : 1,
      transform: [
        { translateX: place.x - baseWidth / 2 },
        { translateY: place.y - baseHeight / 2 },
        { scale: (place.w / baseWidth) * (held ? 1.05 : 1) },
      ],
    };
  });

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
      />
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
  imageSize = 800,
}) => {
  const height = width * CANVAS_ASPECT;
  const canRemove = Boolean(onRemove);
  // The bin, while a piece is held.
  const [binShown, setBinShown] = useState(false);

  // key -> { x, y, w } in pixels, live.
  const positions = useSharedValue(
    Object.fromEntries(pieces.map((piece) => [piece.key, toPixel(piece, width, height)]))
  );
  const order = useSharedValue(pieces.map((piece) => piece.key));
  const size = useSharedValue({ width, height });
  const selected = useSharedValue(selectedKey ?? "");
  // The piece the current touch is moving or resizing ("" for none).
  const active = useSharedValue("");
  // Anything moved or resized since the first finger went down.
  const moved = useSharedValue(false);
  const startWidth = useSharedValue(0);
  const startScale = useSharedValue(1);
  // Held long enough to drop in the bin, and over it now.
  const lifted = useSharedValue(false);
  const overBin = useSharedValue(false);
  // A pinch has started since the first finger went down: the drag stays
  // still until every finger's up (two fingers' midpoint wanders, and jumps
  // as a finger lands or lifts).
  const pinched = useSharedValue(false);

  // The latest props, for the callbacks the gestures call back on.
  const latest = useRef({});
  latest.current = { pieces, width, height, onSelect, onChange, onRemove };
  // The pieces as last handed out by onChange (back to front), or null
  // once the ones handed in are news; and the canvas size the live
  // positions are in.
  const handedOut = useRef(null);
  const sizedFor = useRef({ width, height });

  // The pieces handed in, taken up only where they're news (see above).
  const signature = pieces.map(({ key, x, y, w }) => `${key}:${x}:${y}:${w}`).join("|");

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
    size.value = { width, height };
    sizedFor.current = { width, height };
    if (news) handedOut.current = null;
  }, [signature, width, height, positions, order, size]);

  useEffect(() => {
    selected.value = selectedKey ?? "";
  }, [selectedKey, selected]);

  // The pieces as they are now: what was last handed out (it may not have
  // come back in yet), or the ones handed in.
  const currentPieces = () => {
    const { pieces: handedIn } = latest.current;
    const out = handedOut.current;
    const sameSet =
      out &&
      out.length === handedIn.length &&
      handedIn.every((piece) => out.some((entry) => entry.key === piece.key));

    return sameSet ? out : handedIn;
  };

  // Hands `next` out, with the live positions `placed` (pixels) on it.
  const handOut = (next, placed) => {
    const { width: w, height: h, onChange: change } = latest.current;
    const withPlaces = next.map((piece) => {
      const place = placed[piece.key];
      return place ? { ...piece, x: place.x / w, y: place.y / h, w: place.w / w } : piece;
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

  const tapped = useCallback((key) => {
    if (!key) latest.current.onSelect(null);
  }, []);

  const remove = useCallback((key) => {
    const piece = latest.current.pieces.find((entry) => entry.key === key);
    if (piece) latest.current.onRemove?.(piece);
  }, []);

  // The top-most piece whose photo is under (px, py), or "".
  const pieceAt = (px, py) => {
    "worklet";
    const keys = order.value;
    const placed = positions.value;

    for (let i = keys.length - 1; i >= 0; i -= 1) {
      const place = placed[keys[i]];

      if (place) {
        const half = place.w / 2;
        const halfHeight = (place.w * PHOTO_ASPECT) / 2;

        if (Math.abs(px - place.x) <= half && Math.abs(py - place.y) <= halfHeight) {
          return keys[i];
        }
      }
    }

    return "";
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
      positions.value = {
        ...positions.value,
        [key]: {
          ...place,
          x: Math.min(size.value.width, Math.max(0, place.x + event.changeX)),
          y: Math.min(size.value.height, Math.max(0, place.y + event.changeY)),
        },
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
      positions.value = { ...positions.value, [key]: { ...place, w: next } };
    },
  });

  const tap = useTapGesture({
    onActivate: (event) => {
      "worklet";
      scheduleOnRN(tapped, pieceAt(event.x, event.y));
    },
  });

  const gesture = useSimultaneousGestures(pan, pinch, tap, hold);

  return (
    <GestureDetector gesture={gesture}>
      <View style={[styles.canvas, { width, height }]}>
        {pieces.map((piece) => (
          <Piece
            key={piece.key}
            pieceKey={piece.key}
            item={piece.item}
            canvasWidth={width}
            positions={positions}
            active={active}
            lifted={lifted}
            imageSize={imageSize}
          />
        ))}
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
