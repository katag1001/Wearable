// A panel that slides up from the bottom over a dimmed screen (filters):
// milk, with the panels' rounded corners and soft shadow (like Today's),
// a grab handle, over a light plum-tinted backdrop. It eases in and out
// over motion.panel, as panels do. Tapping the dimmed area or the cross
// closes it. `footer` stays pinned under the scrolling content.

import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors } from "../../theme/tokens";
import { motion, radii, shadows, space } from "../../theme/soft";
import { SheetHeader } from "../soft/SheetHeader";

export const Sheet = ({ visible, title, onClose, footer, children }) => {
  const insets = useSafeAreaInsets();
  // Kept open while it slides away after `visible` turns false.
  const [open, setOpen] = useState(visible);
  const shown = useRef(new Animated.Value(0)).current;
  // SHEET-FLASH: it slides in from a whole screen's height below, a fixed
  // distance. (It used its own height, which changes as it measures its
  // parts and the keyboard comes up - the slide jumped mid-way and the
  // screen behind flashed.)
  const [offScreen] = useState(() => Dimensions.get("screen").height);

  useEffect(() => {
    if (visible) setOpen(true);

    Animated.timing(shown, {
      toValue: visible ? 1 : 0,
      duration: motion.panel,
      easing: motion.easing,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setOpen(false);
    });
  }, [visible, shown]);

  // KEYBOARD: the panel sits on top of the keyboard while it's up, so a
  // text box in it (Add text) and its content stay in view. `keyboardTop`
  // is where the keyboard starts on screen (null when it's down); the
  // panel is lifted by however much of the modal the keyboard covers —
  // nothing if the modal already shrank for it.
  const [keyboardTop, setKeyboardTop] = useState(null);
  const [areaHeight, setAreaHeight] = useState(Dimensions.get("window").height);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showing = Keyboard.addListener(showEvent, (event) => setKeyboardTop(event.endCoordinates.screenY));
    const hiding = Keyboard.addListener(hideEvent, () => setKeyboardTop(null));

    return () => {
      showing.remove();
      hiding.remove();
    };
  }, []);

  const keyboardCover = keyboardTop == null ? 0 : Math.max(0, areaHeight - keyboardTop);
  const keyboardUp = keyboardTop != null;
  // No taller than the room left above the keyboard (under the status bar).
  const maxHeight = Math.min(areaHeight * 0.85, areaHeight - keyboardCover - insets.top - space.sm);
  const paddingBottom = (keyboardUp ? 0 : insets.bottom) + space.sm;

  // KEYBOARD: the scrolling middle gets an exact height - all of its
  // content, or what's left of maxHeight under the handle + title and
  // above the footer. (Left to flex-shrink, Android squashed it to nothing
  // when the keyboard came up.)
  const [topHeight, setTopHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(null);
  const room = Math.max(0, maxHeight - topHeight - footerHeight - paddingBottom);
  const scrollHeight = contentHeight == null ? undefined : Math.min(contentHeight, room);

  return (
    <Modal
      visible={open}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.container} onLayout={(event) => setAreaHeight(event.nativeEvent.layout.height)}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: shown }]}>
          <Pressable
            style={styles.backdrop}
            onPress={onClose}
            accessibilityLabel="Close"
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.panel,
            { marginBottom: keyboardCover, paddingBottom },
            {
              transform: [
                { translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [offScreen, 0] }) },
              ],
            },
          ]}
        >
          <View onLayout={(event) => setTopHeight(event.nativeEvent.layout.height)}>
            <View style={styles.handle} />

            <SheetHeader title={title} onClose={onClose} style={styles.header} />
          </View>

          <ScrollView
            style={[styles.scroll, { height: scrollHeight }]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
            onContentSizeChange={(_width, contentH) => setContentHeight(contentH)}
          >
            {children}
          </ScrollView>

          {footer ? (
            <View style={styles.footer} onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}>
              {footer}
            </View>
          ) : null}
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlayBackdrop,
  },
  panel: {
    // KEYBOARD: no maxHeight here - the component keeps it to 85% of the
    // screen (less with the keyboard up) by sizing the scrolling middle.
    backgroundColor: colors.pageBackground,
    // OVERHAUL #24: radii.sheet is now 8 (root, #16); the shadow casts
    // upwards like a pull-up panel (was ...boxEdge).
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    borderCurve: "continuous",
    boxShadow: shadows.pullUp,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 5,
    marginTop: space.sm,
    borderRadius: radii.button, // OVERHAUL #24: was radii.pill
    backgroundColor: colors.imageBackground,
  },
  header: {
    paddingHorizontal: space.gutter,
    paddingVertical: space.sm,
  },
  // KEYBOARD: no flexing - its height is set in the component.
  scroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  content: {
    paddingHorizontal: space.gutter,
    paddingBottom: space.sm,
    gap: space.sm,
  },
  footer: {
    flexDirection: "row",
    gap: space.sm,
    paddingHorizontal: space.gutter,
    paddingTop: space.sm,
  },
});
