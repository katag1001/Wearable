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
// `anchorRef`: the broken heart - the bubble sits above it, right-aligned
// to the page. Drawn on the page's BubbleHost (PageOverlay) - it was a
// Modal, whose positions never lined up with the page's on Android (it
// came out over the pencil). Logic: useOutfitFeedback.

import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";

import { useOutfitFeedback } from "@core/hooks/useOutfitFeedback.js";
import { DISLIKE, NOT_FOR_TAG, TOO_COLD, TOO_HOT } from "@core/today/outfitFeedback.js";

import { addMenuBubble, iconSizes, ink, motion, radii, space } from "../../theme/soft";
import { BubbleLoader } from "../soft/BubbleLoader";
import { ListRow } from "../ui/ListRow";
import { PageOverlay } from "../soft/BubbleHost"; // BUBBLE-HOST
import { BubbleShape } from "../soft/BubbleShape"; // BUBBLE-SHAPE
import { ThinIcons } from "../soft/ThinIcons"; // MENU-ICONS

// The arrow, as AddMenu's: a square turned 45°, half showing.
const ARROW = 22;
const ARROW_REACH = ARROW * Math.SQRT1_2;
// Wide enough for "Too cold to wear this today 🥶" on one line (was 280,
// which wrapped the emoji onto a second line).
const BUBBLE_WIDTH = 320;
const EDGE = space.sm;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// The bubble itself, on the page (PageOverlay): `anchor` the heart's
// { x, y, width, height } on it, `pageWidth` the page's.
const Bubble = ({ anchor, pageWidth, children }) => {
  const shown = useRef(new Animated.Value(0)).current;
  // The bubble's own height: placed from the top (its top = the heart's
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

  const heartX = anchor.x + anchor.width / 2;
  const arrowRight = clamp(
    pageWidth - EDGE - heartX - ARROW / 2,
    radii.tile / 2,
    BUBBLE_WIDTH - radii.card - ARROW
  );

  return (
    <Animated.View
      accessibilityViewIsModal
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      style={[
        styles.bubble,
        {
          // The arrow's tip space.xxs above the heart. Off the page until
          // measured.
          top: measured ? anchor.y - height - ARROW_REACH - space.xxs : -10000,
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
      {/* BUBBLE-SHAPE: card and arrow as one shape, the rows without
          their boxes. */}
      <BubbleShape
        side="bottom"
        arrowPlace={{ right: arrowRight }}
        size={ARROW}
        colours={addMenuBubble}
        style={styles.card}
      >
        {children}
      </BubbleShape>
    </Animated.View>
  );
};

export const FeedbackBubble = ({ today, anchorRef, onClose, onMismatch }) => {
  const feedback = useOutfitFeedback({ today, onClose });

  const close = () => {
    if (!feedback.saving) onClose();
  };

  const choices = [
    // MENU-ICONS: each row has its icon (thin line, as the card's corner).
    { key: DISLIKE, icon: "thumbs-down", label: "Dislike this outfit", onPress: feedback.dislike },
    { key: "mismatch", icon: "heart-broken", label: "Mismatch", onPress: onMismatch },
    feedback.offersTag
      ? {
          key: NOT_FOR_TAG,
          icon: null, // MENU-ICONS: none asked for (an empty space keeps it in line)
          label: `Not appropriate for ${feedback.todayTag}`,
          onPress: feedback.notForTag,
        }
      : null,
    // tooHot moves the range up (warmer days), so today was too cold for it.
    // Was "Today's weather too cold for this" / "...too hot for this".
    // MENU-ICONS: the emojis (🥶 / 🥵) are now icons at the start.
    // WEATHER-FEEDBACK-FIT: only for an outfit that fits today's weather.
    feedback.offersTemperature
      ? { key: TOO_HOT, icon: "snowflake", label: "Too cold to wear this today", onPress: feedback.tooHot }
      : null,
    feedback.offersTemperature
      ? { key: TOO_COLD, icon: "sun", label: "Too hot to wear this today", onPress: feedback.tooCold }
      : null,
  ].filter(Boolean);

  return (
    <PageOverlay anchorRef={anchorRef} onClose={close}>
      {({ anchor, width }) => (
        <Bubble anchor={anchor} pageWidth={width}>
          <View pointerEvents={feedback.saving ? "none" : "auto"}>
          {choices.map((choice) => (
            <View key={choice.key}>
              <ListRow
                label={choice.label}
                arrow={false}
                boxed={false}
                onPress={choice.onPress}
                leading={
                  choice.icon ? (
                    <ThinIcons name={choice.icon} size={iconSizes.regular} color={ink.main} />
                  ) : (
                    <View style={styles.noIcon} />
                  )
                }
              />
              {/* Saving: the breathing bubble over the row picked. */}
              {feedback.saving === choice.key ? (
                <View style={styles.saving} pointerEvents="none">
                  <BubbleLoader size={iconSizes.regular} fill={false} />
                </View>
              ) : null}
            </View>
          ))}
          </View>
        </Bubble>
      )}
    </PageOverlay>
  );
};

const styles = StyleSheet.create({
  bubble: {
    position: "absolute",
    right: EDGE,
    width: BUBBLE_WIDTH,
  },
  // MENU-ICONS: holds the icon's place on a row without one.
  noIcon: {
    width: iconSizes.regular,
  },
  // BUBBLE-SHAPE: the look and the arrow are BubbleShape's.
  card: {
    padding: space.xs,
  },
  saving: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: space.md,
    justifyContent: "center",
  },
});
