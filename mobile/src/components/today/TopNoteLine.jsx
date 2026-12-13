// TOP-NOTES (new): Today's notes as one line under the weather, in the top
// milk panel - the first note, and "+N" when there are more, which opens
// them all (one per line, each with its X if it can be hidden). "Less"
// folds them again. Nothing at all with no notes. Fades in like NoteBanner.
//
// notes: [{ key, kind, text, fixed }] (outfitNotes.js); onDismiss(key).

import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";

import { lines, motion, space, type } from "../../theme/soft";
import { NoteRow } from "../soft/NoteRow";
import { PressableScale } from "../soft/PressableScale";

export const TopNoteLine = ({ notes, onDismiss }) => {
  const [open, setOpen] = useState(false);
  const shown = useRef(new Animated.Value(0)).current;
  const hasNotes = notes.length > 0;

  useEffect(() => {
    if (!hasNotes) {
      shown.setValue(0);
      setOpen(false);
      return;
    }

    Animated.timing(shown, {
      toValue: 1,
      duration: motion.panel,
      easing: motion.easing,
      useNativeDriver: true,
    }).start();
  }, [hasNotes, shown]);

  if (!hasNotes) return null;

  const showing = open ? notes : notes.slice(0, 1);
  const more = notes.length - 1;

  const row = (note) => (
    <NoteRow
      key={note.key}
      kind={note.kind}
      text={note.text}
      // Every note can be cleared here, the page's own (`fixed`) too.
      onDismiss={onDismiss ? () => onDismiss(note.key) : undefined}
    />
  );

  return (
    <Animated.View style={[styles.strip, { opacity: shown }]}>
      {showing.map(row)}

      {more > 0 ? (
        <PressableScale
          onPress={() => setOpen((last) => !last)}
          accessibilityRole="button"
          accessibilityLabel={open ? "Show fewer notes" : `Show ${more} more notes`}
          hitSlop={8}
          style={styles.toggle}
        >
          <Text style={styles.toggleText}>{open ? "Less" : `+${more} more`}</Text>
        </PressableScale>
      ) : null}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  // A hairline between the weather and the notes.
  strip: {
    marginTop: space.xxs,
    paddingTop: space.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: lines.hairline,
    gap: space.xxs,
  },
  toggle: {
    alignSelf: "flex-start",
  },
  toggleText: type.textAction,
});
