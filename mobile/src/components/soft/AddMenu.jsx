// The + tab's pop-up menu: tapping "Add" in the tab bar opens no page -
// this speech bubble floats just above the + button instead, its little
// arrow pointing down at it, with the three choices (plain menu rows - just
// a name, no dot, subtitle or arrow):
// add an item (item/add.jsx, from a photo), add several at once
// (item/add-multiple.jsx) or build an outfit (build-outfit.jsx). Either one opens on top of the tab you were on, so
// Back returns there. A tap anywhere else, or Android's back button,
// closes it. Drawn over the whole of the tabs (tab bar included) by
// app/(tabs)/_layout.jsx, which opens it from the + tab's press.

import { router } from "expo-router";
import { useEffect, useRef } from "react";
import {
  Animated,
  BackHandler,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";

import { addMenuBubble, motion, radii, space } from "../../theme/soft";
import { ListRow } from "../ui/ListRow";

// The bubble's arrow, like the tour's: a square turned 45°, half showing.
const ARROW = 22;
const ARROW_REACH = ARROW * Math.SQRT1_2;
const BUBBLE_WIDTH = 260;
// The + is the last of the tab bar's tabs: its centre sits half a tab in
// from the right.
const TAB_COUNT = 5;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const CHOICES = [
  { label: "Add item", path: "/item/add" },
  { label: "Add multiple", path: "/item/add-multiple" },
  { label: "Build outfit", path: "/build-outfit" },
];

// `open` shows it; `onClose` is called to hide it. `bottom`: how far the
// tab bar reaches up from the screen's foot (its height plus the phone's
// inset) - the arrow's tip sits just above it.
export const AddMenu = ({ open, onClose, bottom }) => {
  const { width } = useWindowDimensions();
  const shown = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!open) return undefined;
    shown.setValue(0);
    Animated.timing(shown, {
      toValue: 1,
      duration: motion.press,
      easing: motion.easing,
      useNativeDriver: true,
    }).start();

    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [open, onClose, shown]);

  if (!open) return null;

  const choose = (path) => {
    onClose();
    router.push(path);
  };

  // The arrow under the + tab's centre, kept clear of the rounded corner.
  const plusCentreFromRight = width / TAB_COUNT / 2;
  const arrowRight = clamp(
    plusCentreFromRight - space.sm - ARROW / 2,
    radii.tile / 2,
    BUBBLE_WIDTH - radii.card - ARROW
  );

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />

      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.bubble,
          {
            bottom: bottom + space.xxs + ARROW_REACH,
            opacity: shown,
            transform: [
              { scale: shown.interpolate({ inputRange: [0, 1], outputRange: [motion.pressedScale, 1] }) },
            ],
          },
        ]}
      >
        {/* Behind the card, so only its outer half (and shadow) shows. */}
        <View style={[styles.arrow, { right: arrowRight }]} />

        <View style={styles.card}>
          {CHOICES.map((choice) => (
            <ListRow
              key={choice.path}
              label={choice.label}
              arrow={false}
              onPress={() => choose(choice.path)}
            />
          ))}
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  bubble: {
    position: "absolute",
    right: space.sm,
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
});
