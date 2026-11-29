// A small tick box with its label beside it - a soft rounded square that
// fills with the accent and a check when ticked. The whole row toggles
// (e.g. the mismatch picker's "Always mismatch crop tops with waistcoats").

import Feather from "@expo/vector-icons/Feather";
import { StyleSheet, Text, View } from "react-native";

import { accent, iconSizes, ink, shadows, space, surface, type } from "../../theme/soft";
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
      {checked ? <Feather name="check" size={iconSizes.tiny} color={ink.main} /> : null}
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
    borderRadius: SIZE / 3,
    backgroundColor: surface.white,
    boxShadow: shadows.tick,
    alignItems: "center",
    justifyContent: "center",
  },
  checked: {
    backgroundColor: accent.mid,
    boxShadow: "none",
  },
  label: {
    ...type.caption,
    flex: 1,
  },
});
