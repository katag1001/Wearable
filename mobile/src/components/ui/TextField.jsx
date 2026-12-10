// A labelled text input: a small spaced-capitals label over a field in the
// house white with no border, glowing lavender while focused. Any TextInput prop
// (secureTextEntry, keyboardType, autoComplete...) passes straight through.

import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { colors } from "../../theme/tokens";
import { ink, lines, radii, space, surface, type } from "../../theme/soft";

// OVERHAUL #25: `variant="search"` (new) - an underline, like the
// Wardrobe's search, for search fields. The default (forms) is a white box
// with a hairline and 4 corners, edged in ink while typing.
export const TextField = ({ label, style, onFocus, onBlur, variant, ...inputProps }) => {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[styles.field, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        style={[
          styles.input,
          variant === "search" && styles.search,
          focused && (variant === "search" ? styles.searchFocused : styles.focused),
        ]}
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        {...inputProps}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  field: {
    gap: space.xs,
  },
  label: {
    ...type.eyebrow,
  },
  // OVERHAUL #25: white with a hairline edge, 4 corners (radii.input, now
  // 4 at the root); was surface.veil + ...boxEdge (shadow, no edge), and a
  // lavender glow (shadows.focus) while typing - now an ink edge.
  input: {
    borderRadius: radii.input,
    borderCurve: "continuous",
    paddingHorizontal: space.md,
    paddingVertical: space.sm + 2,
    ...type.input,
    backgroundColor: surface.white,
    borderWidth: 1,
    borderColor: lines.hairline,
  },
  focused: {
    borderColor: ink.main,
  },
  search: {
    borderWidth: 0,
    borderBottomWidth: 1,
    borderRadius: 0,
    paddingHorizontal: 0,
    backgroundColor: "transparent",
  },
  searchFocused: {
    borderBottomColor: ink.main,
  },
});
