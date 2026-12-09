// The top line of a page - "Hey Katy", "Wardrobe (24)", "Add" - in the
// same type and size on every tab page, with an optional plain icon
// button on the right (soft/IconButton, no circle). Place it first in the
// page, inside the page's gutter. `count` shows after the title, in much
// smaller light type, muted (type.pageCount). `onBack` adds the plain back arrow before the
// title (soft/BackButton). `small` sets the smaller title of a page opened
// from another (Profile, Settings, Add item...); the icons stay the same
// size everywhere. `onTitlePress` makes the title tappable (an item's
// name, to rename it).

import { Pressable, StyleSheet, Text, View } from "react-native";

import { space, type } from "../../theme/soft";
import { BackButton } from "./BackButton";
import { IconButton } from "./IconButton";

export const PageHeader = ({
  title,
  count,
  icon,
  iconLabel,
  onIconPress,
  onBack,
  onTitlePress,
  titleLabel,
  small = false,
}) => {
  const text = (
    <Text style={[styles.title, small && styles.smallTitle]} numberOfLines={1}>
      {title}
      {count ? <Text style={styles.count}> ({count})</Text> : null}
    </Text>
  );

  return (
    <View style={styles.row}>
      {onBack ? <BackButton onPress={onBack} /> : null}
      {onTitlePress ? (
        <Pressable
          onPress={onTitlePress}
          accessibilityRole="button"
          accessibilityLabel={titleLabel ?? title}
          style={({ pressed }) => [styles.titleButton, pressed && styles.pressed]}
        >
          {text}
        </Pressable>
      ) : (
        text
      )}
      {icon ? <IconButton icon={icon} label={iconLabel} onPress={onIconPress} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  title: {
    ...type.pageTitle,
    flex: 1,
  },
  smallTitle: type.menuTitle,
  // Takes the title's place in the row.
  titleButton: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  count: type.pageCount,
});
