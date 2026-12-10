// A small tick box with its label beside it - a soft rounded square that
// fills with the accent and a check when ticked. The whole row toggles
// (e.g. the mismatch picker's "Always mismatch crop tops with waistcoats").

import Feather from "@expo/vector-icons/Feather";
import { StyleSheet, Text, View } from "react-native";

import { iconSizes, lines, radii, selection, space, surface, type } from "../../theme/soft";
import { PressableScale } from "../soft/PressableScale";

const SIZE = 22;

export const TickBox = ({ label, checked, onToggle, disabled = false }) => (
  <PressableScale
    onPress={onToggle}
    disabled={disabled}
    accessibilityRole="checkbox"
    accessibilityState={{ checked, disabled }}
    accessibilityLabel={label}
    style={styles.row}
  >
    <View style={[styles.box, checked && styles.checked]}>
      {/* OVERHAUL #26: a white check on ink (was ink.main on accent.mid). */}
      {checked ? <Feather name="check" size={iconSizes.tiny} color={selection.tickIcon} /> : null}
    </View>
    <Text style={styles.label}>{label}</Text>
  </PressableScale>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingVertical: space.xxs,
  },
  box: {
    width: SIZE,
    height: SIZE,
    // OVERHAUL #26: a 4-corner box with a hairline (was SIZE / 3 corners
    // and shadows.tick, no edge).
    borderRadius: radii.button,
    backgroundColor: surface.white,
    borderWidth: 1,
    borderColor: lines.hairline,
    alignItems: "center",
    justifyContent: "center",
  },
  checked: {
    backgroundColor: selection.tickFill, // OVERHAUL #26: was accent.mid
    borderColor: selection.tickFill,
  },
  label: {
    ...type.caption,
    flex: 1,
  },
});
