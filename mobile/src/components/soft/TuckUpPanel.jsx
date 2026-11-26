// A top milk panel (TopPanel) whose lower part can tuck up out of the way:
// `header` always shows; `children` fold away under it. Swipe up anywhere
// on the panel to tuck them away, down to bring them back - the fold
// follows the finger and snaps (a flick goes all the way). Sideways drags
// (a row of dates) are left to the content. A grab handle runs along the
// bottom edge; tapping it tucks or opens too. The mirror of PullUpPanel,
// for the top of the page (the Plan tab: the day's date and weather stay,
// the date strip and the ways to plan fold away).

import { useRef, useState } from "react";
import { Animated, PanResponder, StyleSheet, View } from "react-native";

import { colors } from "../../theme/tokens";
import { motion, radii, space } from "../../theme/soft";
import { TopPanel } from "./Panels";

const STRIP_HEIGHT = 26;
// How far, or how fast, a drag must go to count as a flick.
const DRAG_DISTANCE = 30;
const DRAG_VELOCITY = 0.5;
const TAP = 4;

export const TuckUpPanel = ({ header, children }) => {
  const [open, setOpen] = useState(true);
  const [contentHeight, setContentHeight] = useState(0);
  // 1 open, 0 tucked away.
  const progress = useRef(new Animated.Value(1)).current;

  // The pan handlers are made once, so they read the latest values here.
  const latest = useRef({});
  latest.current = { open, contentHeight };

  const settle = (toOpen) => {
    Animated.timing(progress, {
      toValue: toOpen ? 1 : 0,
      duration: motion.panel,
      easing: motion.easing,
      useNativeDriver: false,
    }).start();
    setOpen(toOpen);
  };
  const settleRef = useRef(settle);
  settleRef.current = settle;

  const follow = (dy) => {
    const { open: isOpen, contentHeight: height } = latest.current;

    if (!height) return;

    const start = isOpen ? 1 : 0;
    progress.setValue(Math.min(1, Math.max(0, start + dy / height)));
  };

  const release = (dy, vy) => {
    const { open: isOpen, contentHeight: height } = latest.current;

    if (dy < -DRAG_DISTANCE || vy < -DRAG_VELOCITY) return settleRef.current(false);
    if (dy > DRAG_DISTANCE || vy > DRAG_VELOCITY) return settleRef.current(true);

    // A small drag: whichever it's nearer.
    const position = (isOpen ? 1 : 0) + (height ? dy / height : 0);
    settleRef.current(position > 0.5);
  };

  // Up / down drags anywhere on the panel, claimed before its content
  // (the date strip) sees them.
  const panelPan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
        Math.abs(dy) > TAP * 2 && Math.abs(dy) > Math.abs(dx) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, { dy }) => follow(dy),
      onPanResponderRelease: (_, { dy, vy }) => release(dy, vy),
      onPanResponderTerminate: () => settleRef.current(latest.current.open),
    })
  ).current;

  // The handle: drags as above, a tap tucks or opens.
  const handlePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, { dy }) => Math.abs(dy) > TAP,
      onPanResponderMove: (_, { dy }) => follow(dy),
      onPanResponderRelease: (_, { dy, vy }) => {
        if (Math.abs(dy) < TAP) {
          settleRef.current(!latest.current.open);
          return;
        }
        release(dy, vy);
      },
      onPanResponderTerminate: () => settleRef.current(latest.current.open),
    })
  ).current;

  return (
    <View {...panelPan.panHandlers} style={styles.above}>
      <TopPanel style={styles.panel}>
        {header}

        <Animated.View
          style={[
            styles.fold,
            contentHeight
              ? {
                  height: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, contentHeight],
                  }),
                  opacity: progress,
                }
              : null,
          ]}
          pointerEvents={open ? "auto" : "none"}
        >
          <View
            style={styles.content}
            onLayout={(event) => setContentHeight(event.nativeEvent.layout.height)}
          >
            {children}
          </View>
        </Animated.View>

        <View
          {...handlePan.panHandlers}
          style={styles.strip}
          accessible
          accessibilityRole="button"
          accessibilityLabel={open ? "Show less" : "Show more"}
          accessibilityActions={[{ name: "activate" }]}
          onAccessibilityAction={() => settle(!open)}
        >
          <View style={styles.handle} />
        </View>
      </TopPanel>
    </View>
  );
};

const styles = StyleSheet.create({
  // Over the rest of the page, so nothing under it that's moved up (Plan's
  // outfit, shrinking as its pull-up panel opens) can take its taps.
  above: {
    zIndex: 2,
  },
  // The strip under the content takes the panel's bottom padding.
  panel: {
    gap: 0,
    paddingBottom: 0,
  },
  fold: {
    overflow: "hidden",
  },
  content: {
    gap: space.sm,
    paddingTop: space.sm,
  },
  strip: {
    height: STRIP_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  handle: {
    width: 40,
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.imageBackground,
  },
});
