// A colour's small circle with a soft shadow - how an item's colours show
// beside their names (ui/FieldRow, wardrobe/MultiAddRow). `colour`: a hex.

import { StyleSheet, View } from "react-native";

import { radii, shadows } from "../../theme/soft";

export const Swatch = ({ colour }) => <View style={[styles.swatch, { backgroundColor: colour }]} />;

const styles = StyleSheet.create({
  swatch: {
    width: 16,
    height: 16,
    borderRadius: radii.pill,
    boxShadow: shadows.soft,
  },
});
