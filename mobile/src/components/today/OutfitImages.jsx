// An outfit's clothes as large photos, laid out the way they're worn:
// outerwear then tops on the upper row, one-pieces and bottoms centred
// underneath (outfitRows). Each photo is half the width, so a row holds two
// and a fuller one wraps; a lone item is full width. `match` is a
// populated match. `fit`: fill the height it's given and shrink the photos
// so the whole outfit fits inside it. `footwear`: a shoe shown on the
// bottoms row (withShoes), the same size as the clothes. `imageStyle`
// adds to each photo's style (e.g. its background). `width`: lay out to
// this width straight away instead of measuring (the outfit cards, whose
// height is worked out before they draw - outfitImagesHeight).
// `imageSize`: the size shown (picks the stored photo size). `onItemPress(item)` makes each
// item tappable, with `itemLabel(item)` as its accessibility label.
// `showLoading`: a small breathing bubble on each photo until it loads.
//
// An outfit arranged by hand (Match.layout - the outfit builder) is drawn
// as arranged instead: its pieces placed on a canvas of a fixed shape
// (CANVAS_ASPECT), cut-outs with no tile, the shoes shown with it where
// the arrangement put shoes - with its stickers and background
// (components/outfits/decorations.js). An outfit with only a background
// is drawn that way too, its pieces where the rows put them.
//
// The photos get exact pixel sizes from the measured row width: a
// percentage width + aspectRatio inside a wrapping row in a scroll view
// can lay out with no height, so nothing shows.

import { useState } from "react";
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";

import { outfitRows } from "@core/today/outfitRows.js";
import { photoSource } from "@core/images/photoSource.js";
import {
  CANVAS_ASPECT,
  PHOTO_ASPECT as LAYOUT_PHOTO_ASPECT,
  isArranged,
  isTextKey,
  stickerIdOf,
} from "@core/outfits/outfitLayout.js";

import { colors } from "../../theme/tokens";
import { gridCard, loaderSizes, space } from "../../theme/soft";
import { BubbleLoader } from "../soft/BubbleLoader";
import { PressableScale } from "../soft/PressableScale";
import { OutfitBackground } from "../outfits/OutfitBackground";
import { backgroundById, outfitPieces } from "../outfits/decorations";
import { WORD_BOX, wordFontSize, wordTextStyle } from "../outfits/words";

const PHOTO_ASPECT = 4 / 3; // height / width
const PHOTO_SCALE = 0.95;

const UPPER_TYPES = ["top", "outer"];

// One photo, with the bubble over it while it loads (`showLoading`).
const Photo = ({ source, style, label, showLoading }) => {
  const [loaded, setLoaded] = useState(false);

  return (
    <View>
      <Image
        source={source}
        style={style}
        contentFit="contain"
        transition={150}
        accessibilityLabel={label}
        // Display too: a photo already on the phone (the clothes row
        // loaded the same copy) can skip the load event, which left the
        // bubble sitting on it. An error ends the wait as well.
        onLoad={() => setLoaded(true)}
        onDisplay={() => setLoaded(true)}
        onError={() => setLoaded(true)}
      />
      {showLoading && !loaded ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <BubbleLoader size={loaderSizes.small} />
        </View>
      ) : null}
    </View>
  );
};

// The shoe joins the lower row (bottoms / one-pieces): on the left when
// it fits beside them, otherwise last, so it wraps onto the bottom line.
// On a row of its own when the outfit has no lower row.
const withShoes = (rows, clothes, shoes, columns) => {
  if (shoes.length === 0) return rows;

  const hasLowerRow = clothes.some((item) => !UPPER_TYPES.includes(item.type));

  if (!hasLowerRow) return [...rows, shoes];

  const lower = rows[rows.length - 1];
  const lowerWithShoes =
    lower.length + shoes.length <= columns ? [...shoes, ...lower] : [...lower, ...shoes];

  return [...rows.slice(0, -1), lowerWithShoes];
};

// Rows, photo size and total height for an outfit laid out `width` wide
// (and, with `fit`, no taller than `height`).
const layOut = ({ match, footwear, width, height, fit }) => {
  const clothes = (match?.clothes || []).filter((item) => item?.imageKey);
  const shoes = footwear?.imageKey ? [footwear] : [];
  const columns = clothes.length + shoes.length === 1 ? 1 : 2;
  const rows = withShoes(outfitRows(clothes), clothes, shoes, columns);

  // Rounded down and a touch under the full share, so two always fit side
  // by side - an exact fit can wrap from sub-pixel rounding.
  const widthFit = ((width - space.xs * (columns - 1)) / columns) * PHOTO_SCALE;

  // In fit mode, also no taller than the space: every line of photos
  // (a row of three or more wraps) and the gaps between them.
  const lines = rows.reduce((sum, row) => sum + Math.ceil(row.length / columns), 0);
  const heightFit =
    fit && lines > 0
      ? (height - space.xs * (lines - 1)) / lines / PHOTO_ASPECT
      : Infinity;

  const photoWidth = Math.max(0, Math.floor(Math.min(widthFit, heightFit)));
  const contentHeight =
    lines > 0 ? lines * photoWidth * PHOTO_ASPECT + space.xs * (lines - 1) : 0;

  return { rows, photoWidth, contentHeight };
};

// An arranged outfit's canvas width: `width`, or (fit mode) as wide as
// fits `height` too.
const canvasWidthFor = (width, height, fit) =>
  Math.max(0, Math.floor(fit ? Math.min(width, height / CANVAS_ASPECT) : width));

// The photo width for an outfit fitted into width x height (fit mode) - for
// an arranged outfit, its canvas's width. Only ever compared with itself.
export const outfitImagesFitWidth = (match, width, height, footwear) =>
  isArranged(match)
    ? canvasWidthFor(width, height, true)
    : layOut({ match, footwear, width, height, fit: true }).photoWidth;

// How tall an outfit's photos are at `width` (not fit mode).
export const outfitImagesHeight = (match, width, footwear) =>
  isArranged(match)
    ? Math.floor(width) * CANVAS_ASPECT
    : layOut({ match, footwear, width }).contentHeight;

// An outfit arranged by hand (Match.layout, core/outfits/outfitLayout.js):
// its pieces where the user put them on the canvas, back to front, as
// cut-outs with no tile behind them so they can overlap. Stickers are
// never tappable.
const ArrangedImages = ({ match, footwear, canvasWidth, imageSize, onItemPress, itemLabel, showLoading }) => {
  const canvasHeight = canvasWidth * CANVAS_ASPECT;

  return (
    <View style={[styles.canvas, { width: canvasWidth, height: canvasHeight }]}>
      {outfitPieces(match, footwear).map((piece) => {
        const turn = piece.r ? { transform: [{ rotate: `${piece.r}rad` }] } : null;

        // Words: centred in a box big enough for any (as on the canvas
        // they're arranged on), turned round their middle.
        if (isTextKey(piece.key)) {
          const fontSize = wordFontSize(piece.w, canvasWidth);
          const boxWidth = fontSize * WORD_BOX.width;
          const boxHeight = fontSize * WORD_BOX.height;

          return (
            <View
              key={piece.key}
              style={[
                styles.wordsBox,
                {
                  left: piece.x * canvasWidth - boxWidth / 2,
                  top: piece.y * canvasHeight - boxHeight / 2,
                  width: boxWidth,
                  height: boxHeight,
                },
                turn,
              ]}
              pointerEvents="none"
            >
              <Text style={wordTextStyle(piece.item, fontSize)}>{piece.item.text}</Text>
            </View>
          );
        }

        const width = piece.w * canvasWidth;
        const height = width * LAYOUT_PHOTO_ASPECT;
        const place = {
          position: "absolute",
          left: piece.x * canvasWidth - width / 2,
          top: piece.y * canvasHeight - height / 2,
          ...turn,
        };
        const photo = (
          <Photo
            source={piece.item.source ?? photoSource(piece.item.imageKey, imageSize)}
            style={{ width, height }}
            label={piece.item.name}
            showLoading={showLoading}
          />
        );

        return onItemPress && !stickerIdOf(piece.key) ? (
          <PressableScale
            key={piece.key}
            style={place}
            onPress={() => onItemPress(piece.item)}
            accessibilityRole="button"
            accessibilityLabel={itemLabel(piece.item)}
          >
            {photo}
          </PressableScale>
        ) : (
          <View key={piece.key} style={place}>
            {photo}
          </View>
        );
      })}
    </View>
  );
};

export const OutfitImages = ({
  match,
  footwear,
  fit = false,
  imageStyle,
  width: fixedWidth,
  imageSize = 800,
  onItemPress,
  itemLabel = (item) => item.name,
  showLoading = false,
}) => {
  const [size, setSize] = useState({ width: 0, height: 0 });

  const arranged = isArranged(match);
  const canvasWidth = arranged
    ? fixedWidth != null
      ? Math.floor(fixedWidth)
      : canvasWidthFor(size.width, size.height, fit)
    : 0;

  const { rows, photoWidth } = arranged ? { rows: [], photoWidth: 0 } : layOut({
    match,
    footwear,
    width: fixedWidth ?? size.width,
    height: size.height,
    fit,
  });

  return (
    <View
      style={[
        styles.outfit,
        fit && styles.fit,
        fixedWidth != null && { width: fixedWidth },
      ]}
      onLayout={
        fixedWidth != null
          ? undefined
          : (event) => {
              const { width, height } = event.nativeEvent.layout;
              setSize({ width, height });
            }
      }
    >
      {/* The background fills the whole space the outfit's given. */}
      {arranged ? <OutfitBackground background={backgroundById(match.background)} /> : null}
      {arranged && canvasWidth > 0 ? (
        <ArrangedImages
          match={match}
          footwear={footwear}
          canvasWidth={canvasWidth}
          imageSize={imageSize}
          onItemPress={onItemPress}
          itemLabel={itemLabel}
          showLoading={showLoading}
        />
      ) : null}
      {photoWidth > 0 &&
        rows.map((row) => (
          <View key={row[0]._id} style={styles.row}>
            {row.map((item) => {
              const photo = (
                <Photo
                  key={item._id}
                  source={photoSource(item.imageKey, imageSize)}
                  style={[
                    styles.image,
                    imageStyle,
                    { width: photoWidth, height: photoWidth * PHOTO_ASPECT },
                  ]}
                  label={item.name}
                  showLoading={showLoading}
                />
              );

              return onItemPress ? (
                <PressableScale
                  key={item._id}
                  onPress={() => onItemPress(item)}
                  accessibilityRole="button"
                  accessibilityLabel={itemLabel(item)}
                >
                  {photo}
                </PressableScale>
              ) : (
                photo
              );
            })}
          </View>
        ))}
    </View>
  );
};

const styles = StyleSheet.create({
  outfit: {
    alignSelf: "stretch",
    gap: space.xs,
  },
  fit: {
    flex: 1,
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: space.xs,
  },
  image: {
    borderRadius: gridCard.radius, // OVERHAUL #11: was radii.tile (20)
    backgroundColor: colors.itemBackground,
  },
  canvas: {
    alignSelf: "center",
  },
  wordsBox: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
});
