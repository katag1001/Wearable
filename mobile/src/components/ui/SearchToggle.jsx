// WARDROBE-MERGE #6 (new file): search folded into a magnifying glass,
// for the Wardrobe page's top panel (it replaces ui/SearchRow there).
// Closed: `leading` (the count, or All outfits | Collections) on the left,
// the magnifying glass and the filter icon on the right. Tap the glass and
// the line becomes a search field, typing straight away, with a cross that
// clears the search and closes it. A search already typed keeps it open.
// `searchable={false}` hides both icons (the Collections view).

import Feather from "@expo/vector-icons/Feather";
import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";

import { colors } from "../../theme/tokens";
import { iconSizes, ink, pageTabs, space, type } from "../../theme/soft";
import { IconButton } from "../soft/IconButton";

export const SearchToggle = ({
  leading = null,
  placeholder,
  value,
  onChangeText,
  onFilters,
  searchable = true,
}) => {
  const [open, setOpen] = useState(Boolean(value));
  const showField = searchable && (open || Boolean(value));

  const close = () => {
    onChangeText("");
    setOpen(false);
  };

  return (
    <View style={styles.row}>
      {showField ? (
        <View style={styles.field}>
          <Feather name="search" size={iconSizes.small} color={ink.main} />
          <TextInput
            style={styles.input}
            placeholder={placeholder}
            placeholderTextColor={colors.muted}
            value={value}
            onChangeText={onChangeText}
            autoFocus={open}
            autoCapitalize="none"
            returnKeyType="search"
            accessibilityLabel={placeholder}
          />
          <IconButton icon="x" label="Close search" tone="main" size="small" onPress={close} />
        </View>
      ) : (
        <View style={styles.leading}>{leading}</View>
      )}

      {searchable ? (
        <View style={styles.icons}>
          {showField ? null : (
            <IconButton icon="search" label="Search" tone="main" onPress={() => setOpen(true)} />
          )}
          <IconButton icon="sliders" label="Filters" tone="main" onPress={onFilters} />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  // Tall enough for the field, so opening it doesn't move the rows below.
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: 40,
  },
  leading: {
    flex: 1,
  },
  icons: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  // An underline rather than a box.
  field: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: pageTabs.underline,
  },
  input: {
    flex: 1,
    ...type.input,
    paddingVertical: space.xs,
  },
});
