// FEEDBACK-BUBBLE (new): Today's broken heart opens no page - this speech
// bubble floats just above it instead, its little arrow pointing down at
// it, like the + tab's AddMenu (same look: the addMenuBubble role, plain
// menu rows). The choices: "Dislike this outfit", "Mismatch", "Not
// appropriate for [tag]" (only for an outfit with today's tag) and the two
// weather ones. Each saves and moves Today on to the next outfit, then
// closes; "Mismatch" closes it and opens the Mismatch page (OutfitFeedback,
// unchanged) via `onMismatch`. "Can't wear this with tights" is no longer
// offered (the user's call, 2026-12-14). A tap anywhere else, or Android's
// back button, closes it.
//
// `anchor`: the broken heart's { x, y, width, height } in the window
// (measureInWindow) - the bubble sits above it, right-aligned to the page.
// Shown in a Modal so it covers the tab bar too. Logic: useOutfitFeedback.

import { useEffect, useRef, useState } from "react";
import { Animated, Modal, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

import { useOutfitFeedback } from "@core/hooks/useOutfitFeedback.js";
import { DISLIKE, NOT_FOR_TAG, TOO_COLD, TOO_HOT } from "@core/today/outfitFeedback.js";

import { addMenuBubble, iconSizes, motion, radii, space } from "../../theme/soft";
import { BubbleLoader } from "../soft/BubbleLoader";
import { ListRow } from "../ui/ListRow";

// The arrow, as AddMenu's: a square turned 45°, half showing.
const ARROW = 22;
const ARROW_REACH = ARROW * Math.SQRT1_2;
const BUBBLE_WIDTH = 280;
const EDGE = space.sm;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const FeedbackBubble = ({ today, anchor, onClose, onMismatch }) => {
  const { width, height } = useWindowDimensions();
  const feedback = useOutfitFeedback({ today, onClose });
  const shown = useRef(new Animated.Value(0)).current;
  // Where the Modal's own top-left sits in the window (0 unless the phone
  // keeps it under the status bar), so the anchor lines up either way.
  const [origin, setOrigin] = useState(null);
  const rootRef = useRef(null);

  useEffect(() => {
    Animated.timing(shown, {
      toValue: 1,
      duration: motion.press,
      easing: motion.easing,
      useNativeDriver: true,
    }).start();
  }, [shown]);

  const close = () => {
    if (!feedback.saving) onClose();
  };

  const measureRoot = () => {
    rootRef.current?.measureInWindow((x, y) => setOrigin({ x, y }));
  };

  const choices = [
    { key: DISLIKE, label: "Dislike this outfit", onPress: feedback.dislike },
    { key: "mismatch", label: "Mismatch", onPress: onMismatch },
    feedback.offersTag
      ? { key: NOT_FOR_TAG, label: `Not appropriate for ${feedback.todayTag}`, onPress: feedback.notForTag }
      : null,
    // tooHot moves the range up (warmer days), so today was too cold for it.
    // Was "Today's weather too cold for this" / "...too hot for this".
    { key: TOO_HOT, label: "Too cold to wear this today 🥶", onPress: feedback.tooHot },
    { key: TOO_COLD, label: "Too hot to wear this today 🥵", onPress: feedback.tooCold },
  ].filter(Boolean);

  // The heart's centre, in the Modal's own space.
  const heartX = anchor.x - (origin?.x ?? 0) + anchor.width / 2;
  const heartTop = anchor.y - (origin?.y ?? 0);
  const arrowRight = clamp(
    width - EDGE - heartX - ARROW / 2,
    radii.tile / 2,
    BUBBLE_WIDTH - radii.card - ARROW
  );

  return (
    <Modal visible transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <View ref={rootRef} style={StyleSheet.absoluteFill} onLayout={measureRoot}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" />

        {origin ? (
          <Animated.View
            accessibilityViewIsModal
            style={[
              styles.bubble,
              {
                bottom: height - heartTop + space.xxs + ARROW_REACH,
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
            {/* Behind the card, so only its outer half (and shadow) shows. */}
            <View style={[styles.arrow, { right: arrowRight }]} />

            <View style={styles.card} pointerEvents={feedback.saving ? "none" : "auto"}>
              {choices.map((choice) => (
                <View key={choice.key}>
                  <ListRow label={choice.label} arrow={false} onPress={choice.onPress} />
                  {/* Saving: the breathing bubble over the row picked. */}
                  {feedback.saving === choice.key ? (
                    <View style={styles.saving} pointerEvents="none">
                      <BubbleLoader size={iconSizes.regular} fill={false} />
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
          </Animated.View>
        ) : null}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  bubble: {
    position: "absolute",
    right: EDGE,
    width: BUBBLE_WIDTH,
  },
  card: {
    padding: space.sm,
    gap: space.xs,
    borderRadius: radii.card,
    borderCurve: "continuous",
    backgroundColor: addMenuBubble.fill,
    boxShadow: addMenuBubble.shadow,
  },
  arrow: {
    position: "absolute",
    bottom: -ARROW / 2,
    width: ARROW,
    height: ARROW,
    backgroundColor: addMenuBubble.arrow,
    boxShadow: addMenuBubble.arrowShadow,
    transform: [{ rotate: "45deg" }],
  },
  saving: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: space.md,
    justifyContent: "center",
  },
});
