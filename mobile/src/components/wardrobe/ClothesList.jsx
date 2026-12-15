// WARDROBE-MERGE #12 (new file): the Wardrobe page's Clothes view - what
// was the whole Wardrobe tab (backup: context/wardrobe-merge-backup/
// wardrobe.jsx): clothes and footwear, with the group chips, search and
// the filter sheet. The list logic is useWardrobePage (shared with the
// web); pages load as you scroll (useAccumulatedPages). Pull down to
// refresh.
//
// Changed from the old tab: `topTabs` (Clothes | Outfits) tops a milk
// panel (soft/TopPanel) with the count, the magnifying glass and filters
// (ui/SearchToggle) and the group chips; the header and its + are gone -
// the grid starts with a + card (ui/AddCard) instead, and the empty
// states sit under it.

import { useCallback, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { FlatList, StyleSheet, Text, useWindowDimensions } from "react-native";

import { useAccumulatedPages } from "@core/hooks/useAccumulatedPages.js";
import { useWardrobePage } from "@core/hooks/useWardrobePage.js";

import { loaderSizes, space, type } from "../../theme/soft";
import { FilterSheet } from "../filters/FilterSheet";
import { AddCard, Message, SearchToggle } from "../ui"; // WARDROBE-MERGE #16: EmptyState no longer used
import { CARD_GAP, itemCardHeight, twoColumnWidth } from "../ui/cardBox";
import { BubbleLoader, SoftRefreshControl, TopPanel } from "../soft";
import { OutfitRebuildNote } from "../outfits/OutfitRebuildNote";
import { handOverItem, takeWardrobeChanged } from "./itemHandoff";
import { ItemTile } from "./ItemTile";
import { TypeFilter } from "./TypeFilter";

const openItemForm = (kind, item = null) => {
  handOverItem(item);
  router.push({
    pathname: "/item/edit",
    params: item ? { kind, edit: "1" } : { kind },
  });
};

// A new item starts from its photo (item/add.jsx), which can still switch
// to adding by hand.
const addItem = () => router.push("/item/add");

// The + card's place in the list.
const ADD_CARD = { _id: "__add" };

export const ClothesList = ({ topTabs }) => {
  const wardrobe = useWardrobePage();
  // Two columns, sized like the outfit cards.
  const columnWidth = twoColumnWidth(useWindowDimensions().width, space.gridGutter); // GRID-SPACING: was space.gutter
  const [showFilters, setShowFilters] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const list = useAccumulatedPages({
    data: wardrobe.data,
    dataQuery: wardrobe.dataQuery,
    filterQuery: wardrobe.filterQuery,
    listKey: "items",
    page: wardrobe.page,
    setPage: wardrobe.setPage,
    loading: wardrobe.loading,
  });

  // Coming back from a save / delete on the edit screen.
  useFocusEffect(
    useCallback(() => {
      if (takeWardrobeChanged()) {
        list.restart();
        wardrobe.refresh();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    list.restart();
    wardrobe.refresh();
    setTimeout(() => setRefreshing(false), 600);
  };

  // "48 PIECES", or "12 OF 48 PIECES" while filtered.
  const countText = wardrobe.count ? `${wardrobe.count} pieces` : "";

  // The + card first, once the first page is in.
  const data = list.isFirstLoad ? [] : [ADD_CARD, ...list.items];

  return (
    <>
      <TopPanel style={styles.panel}>
        {topTabs}

        <SearchToggle
          leading={<Text style={styles.count}>{countText}</Text>}
          placeholder="Search clothes…"
          value={wardrobe.searchTerm}
          onChangeText={wardrobe.setSearchTerm}
          onFilters={() => setShowFilters(true)}
        />

        <TypeFilter wardrobe={wardrobe} />

        <Message text={wardrobe.error} />
        <OutfitRebuildNote />
      </TopPanel>

      <FlatList
        showsVerticalScrollIndicator={false} // NO-SCROLLBAR
        data={data}
        keyExtractor={(item) => item._id}
        numColumns={2}
        columnWrapperStyle={styles.column}
        contentContainerStyle={styles.list}
        renderItem={({ item }) =>
          item === ADD_CARD ? (
            <AddCard
              label={wardrobe.isFootwear ? "Add footwear" : "Add clothes"}
              width={columnWidth}
              height={itemCardHeight(columnWidth)}
              onPress={addItem}
            />
          ) : (
            <ItemTile
              item={item}
              width={columnWidth}
              onPress={() => openItemForm(wardrobe.kindOnShow, item)}
              {...(!wardrobe.isFootwear && {
                onFavouriteToggled: wardrobe.onItemFavouriteToggled,
                onFavouriteError: wardrobe.setError,
              })}
            />
          )
        }
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <SoftRefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        // Only before the first page is in: after that the + card is there.
        ListEmptyComponent={
          <BubbleLoader size={loaderSizes.medium} fill={false} style={styles.spinner} />
        }
        ListFooterComponent={
          list.isFirstLoad ? null : list.hasMore ? (
            <BubbleLoader size={loaderSizes.medium} fill={false} style={styles.spinner} />
          ) : // WARDROBE-MERGE #14-16: no notes under the + card now - none
          // for nothing matching (#14: "No clothes found" / "No footwear
          // found", "Try a different search or fewer filters."), no
          // footwear (#15: "No footwear yet") or no clothes (#16: "Your
          // wardrobe is empty", "Add your first item with + - outfits are
          // made from your clothes automatically.").
          null
        }
        keyboardShouldPersistTaps="handled"
      />

      <FilterSheet
        visible={showFilters}
        onClose={() => setShowFilters(false)}
        filters={wardrobe.filters}
        setFilters={wardrobe.setFilters}
        availableColors={wardrobe.filterOptions?.colors}
        availablePatterns={wardrobe.filterOptions?.patterns}
        availableTags={wardrobe.filterOptions?.tags}
        // Like the web: pattern for clothes only (footwear has none),
        // subtypes from the type chips and no temperature (only outfits
        // have one).
        showPatterns={!wardrobe.isFootwear}
      />
    </>
  );
};

const styles = StyleSheet.create({
  // A little more room between the panel's rows than Today's.
  panel: {
    gap: space.sm,
  },
  count: type.todaySubline,
  // The same gutter and gaps as the outfit cards; room under the panel.
  list: {
    paddingHorizontal: space.gridGutter, // GRID-SPACING: was space.gutter
    paddingTop: space.gridGutter, // GRID-EDGE: the same small space above the cards as at the sides (was space.md)
    paddingBottom: space.lg,
    flexGrow: 1,
  },
  column: {
    gap: CARD_GAP,
    marginBottom: CARD_GAP,
  },
  spinner: {
    marginVertical: space.lg,
  },
});
