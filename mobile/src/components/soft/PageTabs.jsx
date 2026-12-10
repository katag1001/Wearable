// WARDROBE-MERGE #4 (new file): tabs inside a page (theme pageTabs).
// - PageTabs: equal-width tabs across the whole top panel, the active one
//   underlined in ink, a hairline under them all - the Wardrobe page's
//   Clothes | Outfits.
// - SmallTabs: small spaced-capital words side by side, the active one
//   underlined - Outfits' All outfits | Collections.
// `options`: [{ key, label }]; `value`: the active key; onChange(key).

import { Pressable, StyleSheet, Text, View } from "react-native";

import { pageTabs, space, type } from "../../theme/soft";

export const PageTabs = ({ options, value, onChange }) => (
  <View style={styles.row} accessibilityRole="tablist">
    {options.map((option) => {
      const active = option.key === value;

      return (
        <Pressable
          key={option.key}
          onPress={() => onChange(option.key)}
          accessibilityRole="tab"
          accessibilityState={{ selected: active }}
          style={[styles.tab, active && styles.activeTab]}
        >
          <Text style={[styles.label, active && styles.activeLabel]}>{option.label}</Text>
        </Pressable>
      );
    })}
  </View>
);

export const SmallTabs = ({ options, value, onChange }) => (
  <View style={styles.smallRow} accessibilityRole="tablist">
    {options.map((option) => {
      const active = option.key === value;

      return (
        <Pressable
          key={option.key}
          onPress={() => onChange(option.key)}
          accessibilityRole="tab"
          accessibilityState={{ selected: active }}
          hitSlop={8}
          style={[styles.smallTab, active && styles.smallActiveTab]}
        >
          <Text style={[styles.smallLabel, active && styles.smallActiveLabel]}>
            {option.label}
          </Text>
        </Pressable>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  // Edge to edge across the panel (it has the gutter inside), the
  // hairline under both.
  row: {
    flexDirection: "row",
    marginHorizontal: -space.gutter,
    paddingHorizontal: space.gutter,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: pageTabs.edge,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingTop: space.xxs,
    paddingBottom: space.xs,
    borderBottomWidth: pageTabs.underlineWidth,
    borderBottomColor: "transparent",
    // Sits on the hairline.
    marginBottom: -StyleSheet.hairlineWidth,
  },
  activeTab: {
    borderBottomColor: pageTabs.underline,
  },
  label: {
    ...type.pageTab,
    color: pageTabs.inactive,
  },
  activeLabel: {
    color: pageTabs.active,
  },
  smallRow: {
    flexDirection: "row",
    gap: space.md,
  },
  smallTab: {
    paddingBottom: 2,
    borderBottomWidth: pageTabs.smallUnderlineWidth,
    borderBottomColor: "transparent",
  },
  smallActiveTab: {
    borderBottomColor: pageTabs.underline,
  },
  smallLabel: type.todaySubline,
  smallActiveLabel: {
    color: pageTabs.active,
  },
});
