// A large tappable answer ("More feminine", "Analyse my photos"...): the
// house box like Profile's menu boxes, its answer as a light name on the
// left. Selected, it fills with the selected lilac (as a chip does); the
// words never change weight, so nothing shifts.

import { StyleSheet, Text } from "react-native";

import { colors } from "../../theme/tokens";
import { houseBox, space, type } from "../../theme/soft";
import { PressableScale } from "../soft/PressableScale";

export const ChoiceCard = ({ label, selected = false, onPress, disabled }) => (
  <PressableScale
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityState={{ selected, disabled }}
    style={[styles.card, selected && styles.selected, disabled && styles.dimmed]}
  >
    {/* OVERHAUL #18: a selected answer's label is white on the ink fill. */}
    <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
  </PressableScale>
);

const styles = StyleSheet.create({
  card: {
    minHeight: 58,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    justifyContent: "center",
    ...houseBox,
  },
  // OVERHAUL #18: colors.selected is now ink (was lilac).
  selected: {
    backgroundColor: colors.selected,
    borderColor: colors.selected,
  },
  dimmed: {
    opacity: 0.6,
  },
  label: type.menuLabel,
  selectedLabel: {
    color: colors.selectedLabel,
  },
});
