// The outfit Today shows while the tour runs, so its steps have something
// to point at even with an empty wardrobe: a large hanger over "Outfit",
// straight on the page where the outfit's photos would be, with the
// buttons where OutfitPicker has them (the broken heart top right, the
// Wear button and the shoe underneath). Nothing here does anything - the
// tour is on top.
//
// LOOK-LOG #3: rearranged to match mock-up C's OutfitPicker. The old
// version (round buttons stacked over the bottom corners):
// context/look-refresh-backup/SampleOutfit.jsx.

import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { StyleSheet, Text, View } from "react-native";

import { IconButton } from "../components/soft/IconButton";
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

      <TourTarget name="mismatch" style={styles.notThis}>
        <IconButton
          icon="heart-broken-outline"
          iconSet={MaterialCommunityIcons}
          label="Not this outfit"
          tone="main"
        />
      </TourTarget>
      </View>
    </OutfitStack>

    <View style={styles.actions}>
      <TourTarget name="wear" style={styles.wear}>
        <Button label="Wear this outfit" variant="solid" />
      </TourTarget>
      <TourTarget name="shoes">
        <IconButton
          icon="shoe-sneaker"
          iconSet={MaterialCommunityIcons}
          label="Change shoes"
          tone="main"
        />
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
  notThis: {
    position: "absolute",
    top: space.xs, // LOOK-LOG #5: was 0
    right: space.xs, // LOOK-LOG #5: was 0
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
