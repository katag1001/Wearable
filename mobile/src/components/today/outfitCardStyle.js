// Today's outfit card look (white, a thin edge, the soft shadow, rounded
// like every card) - the carousel's cards, the loading card, the empty
// cards and the tour's sample outfit. TODAY-ACTIONS: was exported from
// OutfitStack.jsx with the card stack (gone - Today's cards are a
// carousel now, OutfitCarousel). Values: outfitStack in theme/soft.js.

import { StyleSheet } from "react-native";

import { outfitCarousel, outfitStack, space } from "../../theme/soft";

export const outfitCardStyle = {
  backgroundColor: outfitStack.fill,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: outfitStack.edge,
  borderRadius: outfitStack.radius,
  // CAROUSEL: the carousel's stronger shadow (was outfitStack.shadow).
  boxShadow: outfitCarousel.shadow,
  padding: outfitStack.padding,
};

// A lone card where the carousel's middle card would be, as wide - in from
// the page's own edges (its gutter) as far as the carousel's peek and gap
// reach past them. For the cards that stand in for the carousel (loading,
// empty, the tour), in a TodayCardLayout.
export const middleCardStyle = {
  flex: 1,
  marginHorizontal: outfitCarousel.peek + outfitCarousel.gap - space.gutter,
  ...outfitCardStyle,
};
