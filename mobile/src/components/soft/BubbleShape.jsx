// BUBBLE-SHAPE (new): a speech bubble's card and its little arrow as one
// shape - the tour's bubbles (tour/TourOverlay), the + tab's AddMenu and
// Today's FeedbackBubble. The arrow is a square turned 45°, half showing,
// drawn behind the card with its own shadow; a patch in the card's colour
// (no shadow) then covers the arrow's showing half, hiding the line the
// card's edge and shadow drew across its base. Same colour throughout
// (`colours.fill`), one outline.
//
// `side`: where the arrow is - "bottom" (pointing down) or "top".
// `arrowPlace`: its { left } or { right } along that side. `size`: the
// square's side. `colours`: a bubble role ({ fill, shadow, arrowShadow } -
// tourBubble / addMenuBubble). `style`: the card's own (padding, gap).

import { StyleSheet, View } from "react-native";

import { radii } from "../../theme/soft";

const SEAM = 1;

export const BubbleShape = ({ side = "bottom", arrowPlace, size, colours, style, children }) => {
  const reach = size * Math.SQRT1_2;
  // The square, half over the card's edge.
  const square = {
    position: "absolute",
    width: size,
    height: size,
    backgroundColor: colours.fill,
    transform: [{ rotate: "45deg" }],
    ...arrowPlace,
  };
  const overEdge = side === "bottom" ? { bottom: -size / 2 } : { top: -size / 2 };
  // The patch's window: the part of the arrow outside the card, and
  // SEAM px into it, so no hairline shows at the join.
  const outside =
    side === "bottom" ? { top: "100%", marginTop: -SEAM } : { bottom: "100%", marginBottom: -SEAM };
  // The same square, placed within that window.
  const inWindow =
    side === "bottom" ? { top: -size / 2 + SEAM } : { bottom: -size / 2 + SEAM };

  return (
    <View>
      <View style={[square, overEdge, { boxShadow: colours.arrowShadow }]} />

      <View
        style={[
          styles.card,
          { backgroundColor: colours.fill, boxShadow: colours.shadow },
          style,
        ]}
      >
        {children}
      </View>

      <View style={[styles.window, outside, { height: reach + SEAM }]} pointerEvents="none">
        <View style={[square, inWindow]} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.card,
    borderCurve: "continuous",
  },
  window: {
    position: "absolute",
    left: 0,
    right: 0,
    overflow: "hidden",
  },
});
