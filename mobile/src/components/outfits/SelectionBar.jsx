// Shown while outfits are selected, floating over the bottom of the list:
// the house box with how many are picked, Clear, and Delete (in rose-clay)
// as plain text actions. Position it with `style`.
//
// `actions`: more text actions ([{ label, onPress }] - "Add to collection",
// "Remove from collection"). With any, the actions sit on a second line
// under the count and Clear, so the words never squeeze.

import { StyleSheet, Text, View } from "react-native";

import { gridCard, space, type } from "../../theme/soft";
import { TextAction } from "../ui";

export const SelectionBar = ({ count, onClear, onDelete, actions = [], style }) => {
  const remove = <TextAction label="Delete" tone="error" onPress={onDelete} />;

  return (
    <View style={[styles.bar, style]}>
      <View style={styles.row}>
        <Text style={styles.count}>{count} selected</Text>
        <TextAction label="Clear" onPress={onClear} />
        {actions.length ? null : remove}
      </View>

      {actions.length ? (
        <View style={styles.row}>
          {actions.map((action) => (
            <TextAction key={action.label} label={action.label} onPress={action.onPress} />
          ))}
          <View style={styles.push} />
          {remove}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    // OVERHAUL #7: a white card like the grid's (was ...houseBox - veil,
    // radius 20).
    borderRadius: gridCard.radius,
    backgroundColor: gridCard.fill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: gridCard.edge,
    boxShadow: gridCard.shadow,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
  },
  count: {
    ...type.menuLabel,
    flex: 1,
  },
  push: {
    flex: 1,
  },
});
