// OUTFIT-CARD #1 (new file): the card an outfit always sits on - the
// outfit cards' look (theme gridCard: white, a hairline edge, 8 corners,
// the card shadow), `width` x `height`. An outfit is never drawn straight
// on the page's background: the outfit screen, Plan and Build outfit all
// put it on this, the same shape as its card on the Outfits tab.
// `clip`: nothing inside reaches past the card's edge (Build outfit's
// background and pieces). Anything else in `children` (the hearts) is
// placed by the caller, over the outfit.

import { StyleSheet, View } from "react-native";

import { gridCard } from "../../theme/soft";

export const OutfitFrame = ({ width, height, clip = false, style, children }) => (
  <View style={[styles.card, { width, height }, style]}>
    {/* Clipped inside, so the card's own shadow isn't. */}
    {clip ? <View style={styles.clip}>{children}</View> : children}
  </View>
);

const styles = StyleSheet.create({
  card: {
    borderRadius: gridCard.radius,
    borderCurve: "continuous",
    backgroundColor: gridCard.fill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: gridCard.edge,
    boxShadow: gridCard.shadow,
  },
  clip: {
    flex: 1,
    borderRadius: gridCard.radius,
    borderCurve: "continuous",
    overflow: "hidden",
  },
});
