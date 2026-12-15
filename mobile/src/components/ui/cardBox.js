// The box shared by the wardrobe's item cards and the outfit cards: a
// card in white with a hairline edge (theme gridCard - Today's outfit
// card), with room around the photos so they sit smaller in the middle.
// The top padding leaves space for the hearts in the corner.

import { StyleSheet } from "react-native";

import { gridCard, space } from "../../theme/soft";

// Between the two columns, and between cards in a column.
export const CARD_GAP = space.cardGap; // GRID-SPACING: was space.sm (12)

export const CARD_PADDING = {
  sides: 18,
  top: 38,
  bottom: 20,
};

// The width the photos get inside a card `width` wide.
export const cardContentWidth = (width) => width - CARD_PADDING.sides * 2;

// WARDROBE-MERGE #5 (new): an item card's height (its photo is square),
// so the + card and the outfit columns can match it.
export const itemCardHeight = (width) =>
  CARD_PADDING.top + cardContentWidth(width) + CARD_PADDING.bottom;

// Each of two columns' width, with the page gutter either side.
export const twoColumnWidth = (screenWidth, gutter) =>
  Math.floor((screenWidth - gutter * 2 - CARD_GAP) / 2);

// WARDROBE-MERGE #2: was borderRadius radii.card (28),
// backgroundColor surface.veil and boxShadow shadows.raised, no border.
export const cardBox = {
  paddingTop: CARD_PADDING.top,
  paddingHorizontal: CARD_PADDING.sides,
  paddingBottom: CARD_PADDING.bottom,
  borderRadius: gridCard.radius,
  borderCurve: "continuous",
  backgroundColor: gridCard.fill,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: gridCard.edge,
  boxShadow: gridCard.shadow,
};

// The hearts' place on a card (small icons: outfits/OutfitHearts).
// CARD-HEART-CORNER: bottom right (was top: space.xs, right: space.xs).
export const cardHeart = {
  position: "absolute",
  bottom: space.xs,
  right: space.xs,
};
