// TODAY-ACTIONS (new): a speech bubble floating just above something on
// the page, its little arrow's tip on it - the look of Today's
// FeedbackBubble and the + tab's AddMenu (BubbleShape, addMenuBubble), for
// any content. Centred over the thing where the page allows, kept inside
// its edges otherwise (the arrow still points at it). A tap anywhere else,
// or Android's back button, closes it (`onClose`).
//
// `anchorRef`: the thing. `width`: the bubble's. Drawn on the page's
// BubbleHost (PageOverlay) - it was a Modal, whose positions never lined
// up with the page's on Android (the arrow landed on the dots).

import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet } from "react-native";

import { addMenuBubble, motion, radii, space } from "../../theme/soft";
import { PageOverlay } from "./BubbleHost";
import { BubbleShape } from "./BubbleShape";

// The arrow, as FeedbackBubble's: a square turned 45°, half showing.
const ARROW = 22;
const ARROW_REACH = ARROW * Math.SQRT1_2;
const EDGE = space.sm;
// How far the arrow's tip reaches into the thing, so a sharp tip and a
// round button clearly meet.
const ARROW_OVERLAP = space.xxs;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const Bubble = ({ anchor, pageWidth, bubbleWidth, children }) => {
  const shown = useRef(new Animated.Value(0)).current;
  // The bubble's own height: placed from the top (its top = the thing's
  // top less its height).
  const [height, setHeight] = useState(null);
  const measured = height != null;

  // Shown once it's measured (and in its place).
  useEffect(() => {
    if (!measured) return;
    Animated.timing(shown, {
      toValue: 1,
      duration: motion.press,
      easing: motion.easing,
      useNativeDriver: true,
    }).start();
  }, [shown, measured]);

  const centreX = anchor.x + anchor.width / 2;
  const left = clamp(centreX - bubbleWidth / 2, EDGE, pageWidth - EDGE - bubbleWidth);
  const arrowLeft = clamp(centreX - left - ARROW / 2, radii.card, bubbleWidth - radii.card - ARROW);

  return (
    <Animated.View
      accessibilityViewIsModal
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      style={[
        styles.bubble,
        {
          left,
          width: bubbleWidth,
          // The arrow's tip (ARROW_REACH below the card) a little over the
          // thing's top. Off the page until measured.
          top: measured ? anchor.y - height - ARROW_REACH + ARROW_OVERLAP : -10000,
          opacity: shown,
          transform: [
            {
              scale: shown.interpolate({
                inputRange: [0, 1],
                outputRange: [motion.pressedScale, 1],
              }),
            },
          ],
        },
      ]}
    >
      <BubbleShape
        side="bottom"
        arrowPlace={{ left: arrowLeft }}
        size={ARROW}
        colours={addMenuBubble}
        style={styles.card}
      >
        {children}
      </BubbleShape>
    </Animated.View>
  );
};

export const AnchoredBubble = ({ anchorRef, width, onClose, children }) => (
  <PageOverlay anchorRef={anchorRef} onClose={onClose}>
    {({ anchor, width: pageWidth }) => (
      <Bubble anchor={anchor} pageWidth={pageWidth} bubbleWidth={width}>
        {children}
      </Bubble>
    )}
  </PageOverlay>
);

const styles = StyleSheet.create({
  bubble: {
    position: "absolute",
  },
  card: {
    padding: space.xs,
  },
});
