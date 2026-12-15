// WARDROBE-MERGE #7 (new file): the first card in a grid, for adding -
// a + and a small label, in the same box as the cards beside it (ui/cardBox).
// It replaces the + in the Wardrobe page's header. `width` is the
// column's; `height` fixes its height (the outfit columns), otherwise it
// stretches to the row (at least square).

import Feather from "@expo/vector-icons/Feather";
import { StyleSheet, Text } from "react-native";

import { iconSizes, ink, space, type } from "../../theme/soft";
import { PressableScale } from "../soft/PressableScale";
import { CARD_PADDING, cardBox } from "./cardBox";

// ADD-TILE: `labelStyle` optionally overrides the label (the outfit
// builder's small tile uses a smaller font).
// ITEM-STRIP: `icon` swaps the + (the item page's View more: an arrow).
export const AddCard = ({ label, width, height, onPress, labelStyle, icon = "plus" }) => (
  <PressableScale
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    style={[styles.card, { width, minHeight: height ?? width }, height ? { height } : null]}
  >
    <Feather name={icon} size={iconSizes.regular} color={ink.main} />
    <Text style={[styles.label, labelStyle]}>{label}</Text>
  </PressableScale>
);

const styles = StyleSheet.create({
  card: {
    ...cardBox,
    // Even top and bottom: no heart to leave room for.
    paddingTop: CARD_PADDING.bottom,
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
  label: {
    ...type.menuText,
    textAlign: "center",
  },
});
