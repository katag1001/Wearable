// The Outfits tab's Collections view: every collection as a tile
// (CollectionTile) in two columns, alphabetical; tapping one opens it
// (collection.jsx). Pull down to fetch them again. Fills the space it's
// given. (context/collections.md)
//
// WARDROBE-MERGE #8: `onAdd` puts a + card (ui/AddCard, New collection)
// first in the grid - it replaces the header's +.

import { router } from "expo-router";
import { useState } from "react";
import { FlatList, StyleSheet, useWindowDimensions, View } from "react-native";

import { useCollections } from "@core/hooks/useCollections.js";

import { loaderSizes, space } from "../../theme/soft";
import { BubbleLoader, SoftRefreshControl } from "../soft";
import { AddCard, EmptyState, Message } from "../ui";
import { CARD_GAP, twoColumnWidth } from "../ui/cardBox";
import { CollectionTile } from "./CollectionTile";

// WARDROBE-MERGE #8: the + card's place in the list.
const ADD_CARD = { _id: "__add" };

export const CollectionsGrid = ({ onAdd = null }) => {
  const collections = useCollections();
  const [refreshing, setRefreshing] = useState(false);

  const { width: screenWidth } = useWindowDimensions();
  const columnWidth = twoColumnWidth(screenWidth, space.gridGutter); // GRID-SPACING: was space.gutter

  const refresh = async () => {
    setRefreshing(true);
    await collections.reload();
    setRefreshing(false);
  };

  const open = (collection) =>
    router.push({ pathname: "/collection", params: { id: collection._id } });

  return (
    <FlatList
      showsVerticalScrollIndicator={false} // NO-SCROLLBAR
      // WARDROBE-MERGE #8: was data={collections.collections}.
      data={
        onAdd && collections.loaded ? [ADD_CARD, ...collections.collections] : collections.collections
      }
      keyExtractor={(collection) => collection._id}
      numColumns={2}
      columnWrapperStyle={styles.row}
      contentContainerStyle={[styles.list, onAdd && styles.underPanel]}
      renderItem={({ item }) =>
        item === ADD_CARD ? (
          <AddCard label="New collection" width={columnWidth} onPress={onAdd} />
        ) : (
          <CollectionTile collection={item} width={columnWidth} onPress={() => open(item)} />
        )
      }
      refreshControl={<SoftRefreshControl refreshing={refreshing} onRefresh={refresh} />}
      ListHeaderComponent={
        collections.failed ? <Message text="Couldn't load your collections." /> : null
      }
      ListEmptyComponent={
        !collections.loaded ? (
          collections.failed ? null : (
            <BubbleLoader size={loaderSizes.medium} fill={false} style={styles.spinner} />
          )
        ) : (
          <View style={styles.empty}>
            <EmptyState
              bubble={false}
              title="No collections yet"
              text="Group outfits for things like cycling to work - make one with + or from any outfit."
            />
          </View>
        )
      }
      // WARDROBE-MERGE #8: with only the + card, the empty note under it.
      ListFooterComponent={
        onAdd && collections.loaded && !collections.collections.length ? (
          <EmptyState
            bubble={false}
            title="No collections yet"
            text="Group outfits for things like cycling to work - make one with + or from any outfit."
          />
        ) : null
      }
    />
  );
};

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: space.gridGutter, // GRID-SPACING: was space.gutter
    paddingBottom: space.lg,
    gap: CARD_GAP,
    flexGrow: 1,
  },
  row: {
    gap: CARD_GAP,
  },
  // WARDROBE-MERGE #8: room under the Wardrobe page's top panel.
  underPanel: {
    paddingTop: space.gridGutter, // GRID-EDGE: the same small space above the cards as at the sides (was space.md)
  },
  empty: {
    flex: 1,
  },
  spinner: {
    marginVertical: space.lg,
  },
});
