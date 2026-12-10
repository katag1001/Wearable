// One collection on the Outfits tab's Collections view: a card (as the
// outfit cards) with its cover outfit - its best-scored one - fitted into a
// square, or a faint bubble while it's empty, then its name and how many
// outfits are in it. `width`: the column's. (context/collections.md)

import { StyleSheet, Text, View } from "react-native";

import { gridCard, space, type } from "../../theme/soft";
import { PressableScale } from "../soft";
import { OutfitImages } from "../today/OutfitImages";
import { cardBox } from "../ui/cardBox";

const countText = (count) => (count === 1 ? "1 outfit" : `${count} outfits`);

export const CollectionTile = ({ collection, width, onPress }) => (
  <PressableScale
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={`${collection.name}, ${countText(collection.count)}`}
    accessibilityHint="Opens the collection"
    style={[styles.card, { width }]}
  >
    <View style={styles.cover}>
      {collection.cover ? (
        <OutfitImages match={collection.cover} fit imageSize={300} imageStyle={styles.photo} />
      ) : (
        // OVERHAUL #8: blank while empty - bubbles are only for loading and
        // celebrating. Was <Bubble size={56} opacity={0.8} /> in here.
        <View style={styles.empty} />
      )}
    </View>

    <Text style={styles.name} numberOfLines={2}>
      {collection.name}
    </Text>
    <Text style={styles.count}>{countText(collection.count)}</Text>
  </PressableScale>
);

const styles = StyleSheet.create({
  card: {
    ...cardBox,
    paddingTop: space.md,
    borderRadius: gridCard.radius, // WARDROBE-MERGE #2: was radii.card (28)
    gap: space.xxs,
  },
  cover: {
    aspectRatio: 1,
    marginBottom: space.xs,
  },
  photo: {
    backgroundColor: "transparent",
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  name: type.menuLabel,
  count: type.menuText,
});
