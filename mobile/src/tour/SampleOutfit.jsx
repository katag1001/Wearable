// The outfit Today shows while the tour runs, so its steps have something
// to point at even with an empty wardrobe: a large hanger over "Outfit",
// straight on the page where the outfit's photos would be, with the
// buttons where OutfitPicker has them (the broken heart over the pencil in
// the card's bottom right corner, the Wear button underneath). EDIT-BUTTON:
// was the broken heart top right and the shoe (Change shoes) by Wear. Nothing here does anything - the
// tour is on top.
//
// LOOK-LOG #3: rearranged to match mock-up C's OutfitPicker. The old
// version (round buttons stacked over the bottom corners):
// context/look-refresh-backup/SampleOutfit.jsx.

import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { StyleSheet, Text, View } from "react-native";

import { IconButton } from "../components/soft/IconButton";
import { ThinIcons } from "../components/soft/ThinIcons"; // EDIT-BUTTON
import { OutfitStack, outfitCardStyle } from "../components/today/OutfitStack";
import { Button } from "../components/ui/Button";
import { iconSizes, ink, space, type } from "../theme/soft";
import { TourTarget } from "./TourTarget";

export const SampleOutfit = () => (
  <View style={styles.picker} pointerEvents="none">
    {/* LOOK-LOG #5: on the outfit card and stack, as on Today (was a
        plain View, styles.deck, straight on the page). */}
    <OutfitStack>
      <View style={styles.card}>
      <TourTarget name="outfit" style={styles.outfit}>
        <MaterialCommunityIcons name="hanger" size={iconSizes.large} color={ink.muted} />
        <Text style={styles.label}>Outfit</Text>
      </TourTarget>

      {/* EDIT-BUTTON: in the bottom right corner, small and soft, the
          pencil under the broken heart (as OutfitPicker). */}
      <View style={styles.cornerButtons}>
        <TourTarget name="mismatch">
          <IconButton
            icon="heart-broken"
            iconSet={ThinIcons} // EDIT-BUTTON: thin line (was MaterialCommunityIcons "heart-broken-outline")
            label="Not this outfit"
            tone="soft"
            size="regular" // EDIT-BUTTON: was "small"
          />
        </TourTarget>
        <TourTarget name="edit">
          <IconButton
            icon="pencil"
            iconSet={ThinIcons} // EDIT-BUTTON: thin line (was MaterialCommunityIcons "pencil-outline")
            label="Edit outfit"
            tone="soft"
            size="regular" // EDIT-BUTTON: was "small"
          />
        </TourTarget>
      </View>
      </View>
    </OutfitStack>

    <View style={styles.actions}>
      <TourTarget name="wear" style={styles.wear}>
        <Button label="Wear this outfit" variant="solid" />
      </TourTarget>
    </View>
  </View>
);

const styles = StyleSheet.create({
  picker: {
    flex: 1,
    gap: space.sm,
  },
  // LOOK-LOG #5: was `deck` - the same, without the card look.
  card: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    ...outfitCardStyle,
  },
  outfit: {
    alignItems: "center",
    gap: space.xs,
  },
  label: type.cardTitle,
  // EDIT-BUTTON: as OutfitPicker's. Was `notThis` (absolute, top / right
  // space.xs) for the broken heart alone.
  cornerButtons: {
    position: "absolute",
    bottom: space.lg, // EDIT-BUTTON: was space.sm
    right: space.lg, // EDIT-BUTTON: was space.sm
    gap: space.md,
    alignItems: "center",
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  wear: {
    flex: 1,
  },
});
