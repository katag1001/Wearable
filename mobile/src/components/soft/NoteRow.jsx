// One line of a note: a small dot in the hue for its job (noteTints), the
// line itself and, with `onDismiss`, a small cross to hide it. Today's
// note line shows them one at a time (today/TopNoteLine); SoftNote
// is a house box holding one. An error's line is in rose-clay.

import { StyleSheet, Text, View } from "react-native";

import { iconSizes, noteTints, semantic, space, type } from "../../theme/soft";
import { IconButton } from "./IconButton";

const DOT = 7;

// LOOK-LOG #10: `caption` (new) - no dot and the line centred (Today's
// notes under the top panel, today/TopNoteLine). With a cross, an empty space
// the cross's width balances it on the left, so the words sit in the
// middle of the row.
export const NoteRow = ({
  kind,
  text,
  onDismiss,
  dismissLabel = "Hide this note",
  caption = false,
  // CAROUSEL (new): the most lines the words may take (cut off with
  // "..." past it); none by default.
  lines,
}) => (
  <View style={styles.row} accessibilityRole="text">
    {caption ? (
      onDismiss ? <View style={styles.balance} /> : null
    ) : null}
    {/* OVERHAUL #3: no coloured dot (colour comes back later). Was, in
        place of the null above:
        <View style={[styles.dot, { backgroundColor: noteTints[kind] }]} /> */}
    <Text
      numberOfLines={lines}
      style={[styles.text, caption && styles.centred, kind === "error" && styles.error]}
    >
      {text}
    </Text>
    {onDismiss ? (
      <IconButton icon="x" label={dismissLabel} size="small" tone="quiet" onPress={onDismiss} />
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
  },
  text: {
    ...type.note,
    flex: 1,
  },
  error: {
    color: semantic.error,
  },
  // LOOK-LOG #10 (new).
  centred: {
    textAlign: "center",
  },
  balance: {
    width: iconSizes.small,
  },
});
