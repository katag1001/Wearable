// A summary row: a field's label (the small spaced capitals every field
// label uses) over its value, with a small text action on the right (e.g.
// "Change"). `children` show under the row when it's open - e.g. the
// field's picker. `swatches` (colour hexes) show as small circles with a
// soft shadow before the value. Rows are separated by space, not lines.
// Without `actionLabel` it's just the label and value (read-only).
// ITEM-FIELD-EDIT: `actionIcon` (a Feather name) draws the action as a
// small plain icon instead of words - the item page's pencils;
// `actionLabel` is then its accessibility label.

import { StyleSheet, Text, View } from "react-native";

import { space, type } from "../../theme/soft";
import { IconButton } from "../soft/IconButton";
import { Chip } from "./Chip";
import { ChipRow } from "./ChipRow";
import { Swatch } from "./Swatch";
import { TextAction } from "./TextAction";

export const FieldRow = ({
  label,
  value,
  swatches = [],
  chips,
  actionLabel,
  actionIcon,
  onAction,
  open = false,
  children,
}) => (
  <View style={styles.field}>
    <View style={styles.row}>
      <View style={styles.text}>
        {/* ITEM-ARROW-LINE: an icon action sits on the label's line, so it
            stays put however tall the value is (was centred on the row). */}
        {actionIcon ? (
          <View style={styles.labelRow}>
            <Text style={[styles.label, styles.labelText]}>{label}</Text>
            <IconButton
              icon={actionIcon}
              label={`${actionLabel} ${label.toLowerCase()}`}
              onPress={onAction}
              size="small"
              accessibilityState={{ expanded: open }}
            />
          </View>
        ) : (
          <Text style={styles.label}>{label}</Text>
        )}
        <View style={styles.valueRow}>
          {swatches.map((swatch, index) => (
            <Swatch key={`${swatch}-${index}`} colour={swatch} />
          ))}
          {/* ITEM-TAG-CHIPS: `chips` (words) show as chips instead of the
              value - the item page's tags (was "Casual, Summer"). */}
          {/* ITEM-TAG-CHIPS: open, nothing here - the picker under the
              row shows them all, the item's own highlighted (they showed
              twice). */}
          {chips && open ? null : chips?.length ? (
            <ChipRow>
              {chips.map((chip) => (
                // ITEM-TAG-CHIPS: selected (black), as they are in the picker.
                <Chip key={chip} label={chip} selected />
              ))}
            </ChipRow>
          ) : (
            <Text style={styles.value}>{value}</Text>
          )}
        </View>
      </View>
      {actionIcon ? null : actionLabel ? (
        <TextAction
          label={actionLabel}
          onPress={onAction}
          accessibilityLabel={`${actionLabel} ${label.toLowerCase()}`}
          accessibilityState={{ expanded: open }}
        />
      ) : null}
    </View>
    {open ? <View style={styles.content}>{children}</View> : null}
  </View>
);

const styles = StyleSheet.create({
  field: {
    paddingVertical: space.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  text: {
    flex: 1,
    gap: space.xs,
  },
  label: type.eyebrow,
  // ITEM-ARROW-LINE (new).
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  labelText: {
    flex: 1,
  },
  valueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  value: {
    ...type.menuLabel,
    flexShrink: 1,
  },
  content: {
    paddingTop: space.xs,
    gap: space.xs,
  },
});
