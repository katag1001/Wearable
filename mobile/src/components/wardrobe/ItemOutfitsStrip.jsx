// ITEM-STRIP (new file): the top of the item page's panel (ItemPanel) - a
// row of small tiles that scrolls sideways, from the panel's edge to edge:
//
// - Create outfit first (Build outfit with the item picked), as a tile.
// - Then the item's best outfits, up to 5 (useItemTopOutfits), each a
//   small card with the outfit fitted in - tap to open it.
// - Then View more whenever it has any outfits (ITEM-TOP: was always, and
//   before that only past 5): the whole list of its outfits
//   (item/outfits.jsx - what View outfits was).
//
// Footwear has no outfits here (they're found by their clothes), so just
// Create outfit. The page saves the item before any of them open
// (`onOpenOutfit` etc. are the page's, through saveThenGo).

import { ScrollView, StyleSheet, View } from "react-native";

import { space, textSizes } from "../../theme/soft";
import { PressableScale } from "../soft";
import { OutfitImages } from "../today/OutfitImages";
import { AddCard } from "../ui/AddCard";
import { cardBox } from "../ui/cardBox";
import { useItemTopOutfits } from "./useItemTopOutfits";

// Each tile, portrait like an outfit.
export const STRIP_TILE = { width: 88, height: 116 };

// The outfit's first shoe, as on its card (the server's `cardShoe`).
const cardShoe = (match) => (match.cardShoe?.imageKey ? match.cardShoe : null);

const OutfitTile = ({ match, onPress }) => (
  <PressableScale
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel="Outfit"
    accessibilityHint="Opens the outfit"
    style={[styles.tile, STRIP_TILE]}
  >
    <View style={styles.fill}>
      <OutfitImages
        match={match}
        footwear={cardShoe(match)}
        fit
        imageSize={300}
        imageStyle={styles.photo}
      />
    </View>
  </PressableScale>
);

export const ItemOutfitsStrip = ({ itemId, onCreateOutfit, onOpenOutfit, onViewMore }) => {
  const { outfits } = useItemTopOutfits(itemId);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={styles.row}
    >
      <AddCard
        label="Create outfit"
        {...STRIP_TILE}
        labelStyle={styles.addLabel}
        onPress={onCreateOutfit}
      />

      {outfits.map((match) => (
        <OutfitTile key={match._id} match={match} onPress={() => onOpenOutfit(match)} />
      ))}

      {/* ITEM-TOP: whenever it has any outfits (was always, for clothing). */}
      {itemId && outfits.length > 0 ? (
        <AddCard
          label="View more"
          icon="arrow-right"
          {...STRIP_TILE}
          labelStyle={styles.addLabel}
          onPress={onViewMore}
        />
      ) : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  // Out to the panel's edges, so the tiles scroll off them.
  strip: {
    marginHorizontal: -space.gutter,
    flexGrow: 0,
  },
  row: {
    paddingHorizontal: space.gutter,
    // Room for the cards' shadows.
    paddingVertical: space.xxs,
    gap: space.xs,
  },
  // A smaller card than the grid's, the outfit fitted inside.
  tile: {
    ...cardBox,
    paddingTop: space.xs,
    paddingHorizontal: space.xs,
    paddingBottom: space.xs,
  },
  fill: {
    flex: 1,
  },
  photo: {
    backgroundColor: "transparent",
  },
  addLabel: {
    fontSize: textSizes.xxxs,
  },
});
