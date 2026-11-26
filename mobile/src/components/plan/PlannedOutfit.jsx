// A planned day on the Plan tab's bottom panel: the outfit with its shoe,
// then Change outfit, Change shoes (when there are shoes) and Remove
// plan. `plan` from usePlanDay; the buttons call back to the page.

import { StyleSheet, View } from "react-native";

import { OutfitImages } from "../today/OutfitImages";
import { Button } from "../ui";
import { space } from "../../theme/soft";

export const PlannedOutfit = ({
  plan,
  hasFootwear,
  removing,
  onChangeOutfit,
  onChangeShoes,
  onRemove,
}) => (
  <View style={styles.planned}>
    <View style={styles.outfit}>
      <OutfitImages match={plan.outfit.matchId} footwear={plan.footwear} fit />
    </View>

    <View style={styles.buttons}>
      <Button label="Change outfit" variant="secondary" onPress={onChangeOutfit} />
      {hasFootwear ? (
        <Button label="Change shoes" variant="secondary" onPress={onChangeShoes} />
      ) : null}
      <Button label="Remove plan" variant="text" onPress={onRemove} loading={removing} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  // Fills the space it's given: the outfit takes what the buttons leave.
  planned: {
    flex: 1,
    gap: space.md,
    paddingHorizontal: space.gutter,
    paddingTop: space.sm,
    paddingBottom: space.sm,
  },
  outfit: {
    flex: 1,
  },
  buttons: {
    gap: space.sm,
  },
});
