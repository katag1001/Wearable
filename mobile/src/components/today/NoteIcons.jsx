// NOTE-ICONS (new, Option A try-out): the outfit's own tips as small round
// icons in the top left of its card - one per kind (tights, trend, outside
// the weather). Tapping one opens a dark bubble under the icons with that
// kind's words; tapping it again, or the bubble, closes it. The picker keys
// it by outfit, so swiping to another outfit starts it closed.
//
// notes: [{ key, kind, text }] - the outfit's notes, not the page's.

import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { noteIconLook, space, type } from "../../theme/soft";

// Each kind's icon (MaterialCommunityIcons) and the words read out for it.
const KINDS = {
  // No sock or tights icon in the set: a snowflake, as it's for the chill.
  tights: { icon: "snowflake", label: "Tights tip" },
  trend: { icon: "star-four-points-outline", label: "Trend tip" },
  weather: { icon: "thermometer", label: "Weather tip" },
  // The page's own notes, when they're on the card too (notesPlacement.js):
  // the few-outfits notice and "Updating your outfits…", and errors.
  info: { icon: "information-variant", label: "Note" },
  error: { icon: "alert-circle-outline", label: "Problem" },
};

export const NoteIcons = ({ notes, style }) => {
  const [openKind, setOpenKind] = useState(null);

  // One icon per kind, in the notes' order, holding all of that kind's words.
  const groups = [];
  notes.forEach((note) => {
    if (!KINDS[note.kind]) return;
    const group = groups.find((g) => g.kind === note.kind);
    if (group) group.texts.push(note.text);
    else groups.push({ kind: note.kind, texts: [note.text] });
  });

  if (!groups.length) return null;

  const open = groups.find((g) => g.kind === openKind);

  return (
    <View style={[styles.wrap, style]} pointerEvents="box-none">
      <View style={styles.row}>
        {groups.map(({ kind }) => (
          <Pressable
            key={kind}
            onPress={() => setOpenKind((last) => (last === kind ? null : kind))}
            accessibilityRole="button"
            accessibilityLabel={KINDS[kind].label}
            hitSlop={6}
            style={styles.icon}
          >
            <MaterialCommunityIcons
              name={KINDS[kind].icon}
              size={noteIconLook.icon}
              color={noteIconLook.ink}
            />
          </Pressable>
        ))}
      </View>

      {open ? (
        <Pressable onPress={() => setOpenKind(null)} style={styles.bubble} accessibilityRole="text">
          {open.texts.map((text) => (
            <Text key={text} style={styles.bubbleText}>
              {text}
            </Text>
          ))}
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    alignItems: "flex-start",
    gap: space.xs,
  },
  row: {
    flexDirection: "row",
    gap: space.xs,
  },
  icon: {
    width: noteIconLook.size,
    height: noteIconLook.size,
    borderRadius: noteIconLook.size / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: noteIconLook.fill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: noteIconLook.edge,
  },
  bubble: {
    maxWidth: noteIconLook.bubbleWidth,
    paddingVertical: space.xs,
    paddingHorizontal: space.sm,
    gap: space.xxs,
    borderRadius: noteIconLook.bubbleRadius,
    backgroundColor: noteIconLook.bubbleFill,
  },
  bubbleText: {
    ...type.note,
    color: noteIconLook.bubbleText,
  },
});
