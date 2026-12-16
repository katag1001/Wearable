// The outfit Today shows while the tour runs, so its steps have something
// to point at even with an empty wardrobe: a large hanger over "Outfit" on
// the carousel's middle card, with the buttons where OutfitPicker has them
// - the broken heart over the pencil in the card's bottom right corner,
// and the three round buttons underneath (Switch, Wear, Trends -
// TodayActions, which marks them for the tour). Nothing here does
// anything - the tour is on top.
// TODAY-ACTIONS: was the card on the old stack (OutfitStack) with the long
// "Wear this outfit" button under it.

import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { StyleSheet, Text, View } from "react-native";

import { IconButton } from "../components/soft/IconButton";
import { ThinIcons } from "../components/soft/ThinIcons";
import { TodayActions } from "../components/today/TodayActions";
import { middleCardStyle } from "../components/today/outfitCardStyle";
import { TodayCardLayout } from "../components/today/TodayCardLayout";
import { cardIconDisc, iconSizes, ink, space, type } from "../theme/soft";
import { TourTarget } from "./TourTarget";

export const SampleOutfit = () => (
  <View style={styles.page} pointerEvents="none">
    <TodayCardLayout actions={<TodayActions still />}>
      <View style={[middleCardStyle, styles.card]}>
        <TourTarget name="outfit" style={styles.outfit}>
          <MaterialCommunityIcons name="hanger" size={iconSizes.large} color={ink.muted} />
          <Text style={styles.label}>Outfit</Text>
        </TourTarget>

        {/* In the bottom right corner, the pencil under the broken heart
            (as OutfitPicker). */}
        <View style={styles.cornerButtons}>
          <TourTarget name="mismatch">
            <IconButton icon="heart-broken" iconSet={ThinIcons} label="Not this outfit" tone="soft" />
          </TourTarget>
          <TourTarget name="edit">
            <IconButton icon="pencil" iconSet={ThinIcons} label="Edit outfit" tone="soft" />
          </TourTarget>
        </View>
      </View>
    </TodayCardLayout>
  </View>
);

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },
  card: {
    alignItems: "center",
    justifyContent: "center",
  },
  outfit: {
    alignItems: "center",
    gap: space.xs,
  },
  label: type.cardTitle,
  // As OutfitPicker's.
  cornerButtons: {
    position: "absolute",
    bottom: space.lg - cardIconDisc.padding,
    right: space.lg - cardIconDisc.padding,
    gap: space.xxs,
    alignItems: "center",
  },
});
