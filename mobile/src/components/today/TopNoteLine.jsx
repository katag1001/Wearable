// TOP-NOTES (new): Today's notes as one line under the weather, in the top
// milk panel. Fades in and out.
// CAROUSEL: now on the page just under the top panel (the panel's edge
// back where it was), not in it.
//
// CAROUSEL: a fixed room, always there - two lines of note (NOTE_LINES,
// shared/noteLimits.json - every note is short enough to fit), notes or
// none - so nothing under the top panel ever changes size (the carousel's
// cards jumped, or re-laid their photos out every frame as the line
// glided). Today puts the same room between the cards and the Wear button
// (NOTE_ROOM), so the cards sit evenly when there are no notes. With more than one note,
// they take turns in the room: "1/3" on the right goes to the next. Was:
// nothing at all with no notes, and "+N more" opening them all one per
// line under the first ("Less" folding them again).
//
// notes: [{ key, kind, text, fixed }] (outfitNotes.js); onDismiss(key).

import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";

import { NOTE_LINES } from "@core/today/noteLimits.js";

import { motion, space, type } from "../../theme/soft";
import { NoteRow } from "../soft/NoteRow";
import { PressableScale } from "../soft/PressableScale";

// The room's height: two lines of note. (Was with the hairline's gap and
// padding over them, in the top panel.)
export const NOTE_ROOM = NOTE_LINES * type.note.lineHeight;

export const TopNoteLine = ({ notes, onDismiss }) => {
  // The note on show, when there are several.
  const [page, setPage] = useState(0);
  const shown = useRef(new Animated.Value(0)).current;
  const hasNotes = notes.length > 0;
  // The last notes, kept on show while they fade away.
  const lastNotes = useRef(notes);
  if (hasNotes) lastNotes.current = notes;

  useEffect(() => {
    Animated.timing(shown, {
      toValue: hasNotes ? 1 : 0,
      duration: motion.panel,
      easing: motion.easing,
      useNativeDriver: true,
    }).start();
    if (!hasNotes) setPage(0);
  }, [hasNotes, shown]);

  const shownNotes = hasNotes ? notes : lastNotes.current;
  // Back to the first if the list got shorter (one hidden with its X).
  const current = page < shownNotes.length ? page : 0;
  const note = shownNotes[current];

  return (
    <View style={styles.room}>
      {note ? (
        <Animated.View style={[styles.strip, { opacity: shown }]}>
          <View style={styles.note}>
            <NoteRow
              kind={note.kind}
              text={note.text}
              lines={NOTE_LINES}
              // Every note can be cleared here, the page's own (`fixed`) too.
              onDismiss={onDismiss ? () => onDismiss(note.key) : undefined}
            />
          </View>

          {shownNotes.length > 1 ? (
            <PressableScale
              onPress={() => setPage((current + 1) % shownNotes.length)}
              accessibilityRole="button"
              accessibilityLabel={`Note ${current + 1} of ${shownNotes.length}. Show the next note`}
              hitSlop={8}
            >
              <Text style={styles.toggleText}>
                {current + 1}/{shownNotes.length}
              </Text>
            </PressableScale>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  // CAROUSEL (new): the fixed room.
  room: {
    height: NOTE_ROOM,
  },
  // CAROUSEL: a row now - the note, then "1/3" (was a column, the toggle
  // on its own line under it) - straight on the page under the top panel
  // (was in it, under a hairline: marginTop space.xxs, paddingTop
  // space.xs, a lines.hairline top border).
  strip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  note: {
    flex: 1,
  },
  toggleText: type.textAction,
});
