// One clothing item's outfits (?id=<item id>&name=<its name>), opened on
// top of the item page by its View outfits - so the back arrow returns to
// the item. The Outfits list (OutfitsList), filtered to that item, with
// its name on the filter chip; the filter stays on here.

import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors } from "../../../../theme/tokens";
import { OutfitsList } from "../../../../components/outfits/OutfitsList";
import { Atmosphere } from "../../../../components/soft";

export default function ItemOutfitsScreen() {
  const { id, name } = useLocalSearchParams();

  return (
    <SafeAreaView style={styles.screen} edges={[]}> {/* OVERHAUL #33: was edges={["top"]} - the list's top panel runs up under the status bar itself */}
      <Atmosphere />

      <OutfitsList
        itemFilter={typeof id === "string" ? id : null}
        itemName={typeof name === "string" ? name : null}
        onBack={() => router.back()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.pageBackground,
  },
});
