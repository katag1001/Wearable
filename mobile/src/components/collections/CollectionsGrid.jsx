// The Outfits tab's Collections view: every collection as a tile
// (CollectionTile) in two columns, alphabetical; tapping one opens it
// (collection.jsx). Pull down to fetch them again. Fills the space it's
// given. (context/collections.md)

import { router } from "expo-router";
import { useState } from "react";
import { FlatList, StyleSheet, useWindowDimensions, View } from "react-native";

import { useCollections } from "@core/hooks/useCollections.js";

import { loaderSizes, space } from "../../theme/soft";
import { BubbleLoader, SoftRefreshControl } from "../soft";
import { EmptyState, Message } from "../ui";
import { CARD_GAP, twoColumnWidth } from "../ui/cardBox";
import { CollectionTile } from "./CollectionTile";

export const CollectionsGrid = () => {
  const collections = useCollections();
  const [refreshing, setRefreshing] = useState(false);

  const { width: screenWidth } = useWindowDimensions();
  const columnWidth = twoColumnWidth(screenWidth, space.gutter);

  const refresh = async () => {
    setRefreshing(true);
    await collections.reload();
    setRefreshing(false);
  };

  const open = (collection) =>
    router.push({ pathname: "/collection", params: { id: collection._id } });

  return (
    <FlatList
      data={collections.collections}
      keyExtractor={(collection) => collection._id}
      numColumns={2}
      columnWrapperStyle={styles.row}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => (
        <CollectionTile collection={item} width={columnWidth} onPress={() => open(item)} />
      )}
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
    />
  );
};

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: space.gutter,
    paddingBottom: space.lg,
    gap: CARD_GAP,
    flexGrow: 1,
  },
  row: {
    gap: CARD_GAP,
  },
  empty: {
    flex: 1,
  },
  spinner: {
    marginVertical: space.lg,
  },
});
