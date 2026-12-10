// The tights and trend notes on Today's outfit, in a soft banner along the
// top of the outfit card: the house box, one line per note (soft/NoteRow -
// a dot in its hue, closed with its own X: `onDismiss(key)`). Fades in with
// the outfit sliding in - the picker keys it by outfit, so each outfit's
// banner starts afresh.
//
// notes: [{ key, kind: "tights" | "trend" | "weather", text }]

import { useEffect, useRef } from "react";
import { Animated, StyleSheet } from "react-native";

import { motion, space } from "../../theme/soft"; // LOOK-LOG #3: houseBox no longer used
import { NoteRow } from "../soft/NoteRow";

export const NoteBanner = ({ notes, onDismiss }) => {
  const shown = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(shown, {
      toValue: 1,
      duration: motion.panel,
      easing: motion.easing,
      useNativeDriver: true,
    }).start();
  }, [shown]);

  return (
    <Animated.View
      style={[
        styles.banner,
        {
          opacity: shown,
          transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }],
        },
      ]}
    >
      {notes.map((note) => (
        <NoteRow
          key={note.key}
          kind={note.kind}
          text={note.text}
          // LOOK-LOG #4: `fixed` notes (the page's errors and notices) have
          // no cross. Was always () => onDismiss(note.key).
          onDismiss={note.fixed || !onDismiss ? undefined : () => onDismiss(note.key)}
          // LOOK-LOG #12: #10's `caption` (centred, no dot) undone.
        />
      ))}
    </Animated.View>
  );
};

// LOOK-LOG #3: now a plain caption under the outfit (mock-up C) - no box.
// Was: marginHorizontal -(space.gutter - space.md), marginBottom space.xs,
// paddingVertical space.sm, paddingHorizontal space.md, gap space.xs,
// ...houseBox.
const styles = StyleSheet.create({
  banner: {
    gap: space.xxs,
    // LOOK-LOG #11: a little more room above and below (was none of its
    // own - just the picker's 12px gaps).
    paddingVertical: space.xxs,
  },
});
