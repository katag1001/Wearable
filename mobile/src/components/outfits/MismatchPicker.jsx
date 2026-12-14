// Picking the two items of an outfit that don't go together: the hint, the
// item tiles, then - once two items of different subtypes are picked - the
// "Always mismatch crop tops with waistcoats" tick box, then Confirm
// mismatch (MISMATCH-NO-BACK: Back under it removed - the page's own X
// or back arrow at the top closes it). Used by Today's broken heart (OutfitFeedback) and the
// outfit screen's; the logic is useMismatchPicker.

import { ScrollView, StyleSheet, Text, View } from "react-native";

import { photoSource } from "@core/images/photoSource.js";

import { space, type } from "../../theme/soft";
import { Button, Grid, ImageTile, TickBox } from "../ui";

export const MismatchPicker = ({
  clothes,
  isSelected,
  onToggle,
  canConfirm,
  alwaysLabel,
  alwaysForSubtypes,
  onToggleAlways,
  saving,
  onConfirm,
}) => (
  <>
    <Text style={styles.hint}>Select the items that don't go together.</Text>

    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.items}>
      <Grid columns={2}>
        {clothes.map((item) => (
          <ImageTile
            key={item._id}
            source={photoSource(item.imageKey, 400)}
            placeholder={item.name}
            label={item.name}
            selected={isSelected(item._id)}
            onPress={() => onToggle(item._id)}
            aspectRatio={3 / 4}
            resizeMode="contain"
          />
        ))}
      </Grid>
    </ScrollView>

    <View style={styles.actions}>
      {alwaysLabel ? (
        <TickBox
          label={alwaysLabel}
          checked={alwaysForSubtypes}
          onToggle={onToggleAlways}
          disabled={saving}
        />
      ) : null}
      <Button
        label="Confirm mismatch"
        onPress={onConfirm}
        disabled={!canConfirm}
        loading={saving}
      />
    </View>
  </>
);

const styles = StyleSheet.create({
  hint: type.body,
  items: {
    paddingTop: space.xs,
  },
  actions: {
    gap: space.xs,
  },
});
