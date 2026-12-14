// Chips that wrap onto as many lines as they need, or (`scroll`) stay on
// one line and scroll sideways.

import { ScrollView, StyleSheet, View } from "react-native";

import { space } from "../../theme/soft";

export const ChipRow = ({ scroll = false, children }) =>
  scroll ? (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.row, styles.wrap]}>{children}</View>
  );

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    // CHIP-SEARCH: chips keep their own height instead of stretching to a
    // taller line (beside the outfit builder's search glass), so the text
    // stays centred in them.
    alignItems: "center",
    gap: space.xs,
  },
  wrap: {
    flexWrap: "wrap",
  },
});
