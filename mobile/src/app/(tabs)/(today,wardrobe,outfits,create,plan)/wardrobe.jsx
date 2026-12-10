// WARDROBE-MERGE #12: the Wardrobe tab is now Clothes and Outfits on one
// page, switched by the two equal tabs at the top of its milk panel
// (soft/PageTabs). The old Wardrobe tab is backed up in
// context/wardrobe-merge-backup/wardrobe.jsx; the Outfits tab is hidden
// (app/(tabs)/_layout.jsx) but its page (outfits.jsx) still exists.
//
// - Clothes: components/wardrobe/ClothesList (the old Wardrobe tab).
// - Outfits: components/outfits/OutfitsList, with All outfits |
//   Collections as before.
// Each view stays loaded once opened, so switching back keeps its place.
//
// ?view=outfits&item=<id>&processing=1 opens Outfits showing only the
// outfits with that item ("View new matches" after adding clothes -
// wardrobe/ItemSaved), as the Outfits tab's ?item= did.

import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";

import { colors } from "../../../theme/tokens";
import { OutfitsList } from "../../../components/outfits/OutfitsList";
import { Atmosphere, PageTabs } from "../../../components/soft";
import { ClothesList } from "../../../components/wardrobe/ClothesList";

const VIEWS = [
  { key: "clothes", label: "Clothes" },
  { key: "outfits", label: "Outfits" },
];

// The view last open, for coming back to the tab this session.
let lastView = "clothes";

export default function WardrobeScreen() {
  const { view: viewParam, item, processing } = useLocalSearchParams();
  const itemFilter = typeof item === "string" && item ? item : null;

  const [view, setViewState] = useState(
    viewParam === "outfits" || itemFilter ? "outfits" : lastView
  );
  // Outfits loads the first time it's opened, then stays.
  const [outfitsOpened, setOutfitsOpened] = useState(view === "outfits");

  const setView = (next) => {
    lastView = next;
    setViewState(next);
    if (next === "outfits") setOutfitsOpened(true);
  };

  // Sent here to see a new item's outfits.
  useEffect(() => {
    if (viewParam === "outfits" || itemFilter) setView("outfits");
  }, [viewParam, itemFilter]);

  const tabs = <PageTabs options={VIEWS} value={view} onChange={setView} />;

  return (
    <View style={styles.screen}>
      <Atmosphere />

      <View style={[styles.view, view !== "clothes" && styles.hidden]}>
        <ClothesList topTabs={tabs} />
      </View>

      {outfitsOpened ? (
        <View style={[styles.view, view !== "outfits" && styles.hidden]}>
          <OutfitsList
            key={itemFilter ?? "all"}
            topTabs={tabs}
            itemFilter={itemFilter}
            waitForNew={processing === "1"}
            showCollections={!itemFilter}
            onClearItemFilter={() =>
              router.setParams({ view: "outfits", item: undefined, processing: undefined })
            }
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.pageBackground,
  },
  view: {
    flex: 1,
  },
  // The view not on show: kept, so it keeps its place and its list.
  hidden: {
    display: "none",
  },
});
