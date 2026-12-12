// A planned day on the Plan tab: the outfit with its shoe, then Change
// (the two ways to plan again, in its place) and Remove plan. Shoes are
// picked while building or generating, not here. `plan` from usePlanDay.

import { StyleSheet, View } from "react-native";

import { OutfitImages } from "../today/OutfitImages";
import { Button } from "../ui";
import { space } from "../../theme/soft";

export const PlannedOutfit = ({ plan, removing, onChange, onRemove }) => (
  <View style={styles.planned}>
    <View style={styles.outfit}>
      {/* OUTFIT-CARD #7: on its card (was `fit` alone). */}
      <OutfitImages match={plan.outfit.matchId} footwear={plan.footwear} fit card />
    </View>

    <View style={styles.buttons}>
      <Button label="Change" variant="secondary" onPress={onChange} />
      <Button label="Remove plan" variant="text" onPress={onRemove} loading={removing} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  // Fills the space it's given: the outfit takes what the buttons leave.
  // The milk panel round it (plan.jsx's BottomPanel) has the padding.
  planned: {
    flex: 1,
    gap: space.md,
  },
  outfit: {
    flex: 1,
  },
  buttons: {
    gap: space.sm,
  },
});
