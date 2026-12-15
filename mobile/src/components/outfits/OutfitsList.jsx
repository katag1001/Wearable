// The Outfits tab's content: outfits in two Pinterest-style columns that
// stack independently (outfitColumns.js). The list logic is useMatchesPage
// (shared with the web); pages load as you scroll. Long-press outfits to
// select several and delete them together.
//
// `itemFilter` shows only outfits with one item ("View new matches"
// after adding clothes), waiting for them to be made if `waitForNew`.
// `itemName` names the item on its filter chip (an item's View outfits -
// item/outfits.jsx); without `onClearItemFilter` the chip can't be cleared.
//
// `onPick(match)`: the Plan tab's Search (plan-search.jsx) - a tap picks
// the outfit instead of opening it, and there's no selecting or building.
// `title`, `onBack` (a back arrow) and `error` (shown with the list's
// own) go with it.
//
// Collections (context/collections.md): the Outfits tab itself
// (`showCollections`) has "All outfits | Collections" at the top - the
// Collections view is CollectionsGrid, with a + to make one - and the
// selection bar's "Add to collection". `collection` ({ _id, name }) shows
// only that collection's outfits (collection.jsx): its selection bar has
// "Remove from collection", and `headerIcon` / `footer` are its rename
// and Delete collection. The filter sheet has the user's collections.
//
// WARDROBE-MERGE #10: `topTabs` (the Wardrobe page's Clothes | Outfits)
// puts the whole top in a milk panel under them, with no header or +; the
// grids start with a + card instead (Build an outfit / New collection).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { FlatList, StyleSheet, useWindowDimensions, View } from "react-native";

import { useAccumulatedPages } from "@core/hooks/useAccumulatedPages.js";
import { useMatchSelection } from "@core/hooks/useMatchSelection.js";
import { useMatchesPage } from "@core/hooks/useMatchesPage.js";
import { useCollections } from "@core/hooks/useCollections.js";
import { seasonOptions } from "@core/constants/optionsBank.js";

import { loaderSizes, space } from "../../theme/soft";
import { FilterSheet } from "../filters/FilterSheet";
import { BubbleLoader, PageHeader, SmallTabs, SoftRefreshControl, TopPanel } from "../soft";
import {
  AddCard,
  Button,
  Chip,
  ChipRow,
  EmptyState,
  Message,
  SearchRow,
  SearchToggle,
  SegmentedControl,
} from "../ui";
import { AddToCollectionSheet } from "../collections/AddToCollectionSheet";
import { CollectionNameSheet } from "../collections/CollectionNameSheet";
import { CollectionsGrid } from "../collections/CollectionsGrid";
import { CARD_GAP, itemCardHeight, twoColumnWidth } from "../ui/cardBox";
import { OutfitCard } from "./OutfitCard";
import { splitIntoColumns } from "./outfitColumns";
import { handOverOutfit } from "./outfitHandoff";
import { useOutfitRebuild } from "../../outfitRebuild/OutfitRebuildProvider";
import { OutfitRebuildNote } from "./OutfitRebuildNote";
import { takeOutfitsChanged } from "./outfitsChanged";
import { SelectionBar } from "./SelectionBar";
import { showDialog } from "../soft/Dialog";

// The FlatList's one row: both columns. It's one row so the list keeps
// paging, refresh and its empty / footer states.
const COLUMNS_ROW = [{ key: "columns" }];

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// "All outfits | Collections" on the Outfits tab.
const VIEWS = [
  { key: "outfits", label: "All outfits" },
  { key: "collections", label: "Collections" },
];

// The view last open, for coming back to the tab this session.
let lastView = "outfits";

export const OutfitsList = ({
  itemFilter,
  waitForNew,
  onClearItemFilter,
  itemName,
  onPick,
  title = "Outfits",
  onBack,
  error,
  showCollections = false,
  collection = null,
  headerIcon = null,
  footer = null,
  topTabs = null,
}) => {
  const picking = Boolean(onPick);

  const outfits = useMatchesPage({
    itemFilter,
    waitForNewMatches: waitForNew,
    collectionFilter: collection?._id ?? null,
  });

  const collections = useCollections();
  const [view, setViewState] = useState(showCollections ? lastView : "outfits");
  const setView = (next) => {
    lastView = next;
    setViewState(next);
  };
  const showingCollections = showCollections && view === "collections";
  // WARDROBE-MERGE #11: the outfit grid's + card (Build an outfit).
  const showAddCard = Boolean(topTabs) && !picking && !collection;
  // The selection bar's "Add to collection" sheet, and the Collections
  // view's + (a new, empty one).
  const [addingToCollection, setAddingToCollection] = useState(false);
  const [makingCollection, setMakingCollection] = useState(false);

  const [showFilters, setShowFilters] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const list = useAccumulatedPages({
    data: outfits.data,
    dataQuery: outfits.dataQuery,
    filterQuery: outfits.filterQuery,
    listKey: "matches",
    page: outfits.page,
    setPage: outfits.setPage,
    loading: outfits.loading,
  });

  const { selectedIds, toggleSelected, clearSelection } = useMatchSelection(
    list.items
  );
  const selectMode = selectedIds.size > 0;

  const { width: screenWidth } = useWindowDimensions();
  const columnWidth = twoColumnWidth(screenWidth, space.gridGutter); // GRID-SPACING: was space.gutter
  // WARDROBE-MERGE #11: the + card takes the top of the left column.
  const columns = useMemo(
    () =>
      splitIntoColumns(
        list.items,
        columnWidth,
        CARD_GAP,
        showAddCard ? [itemCardHeight(columnWidth) + CARD_GAP] : []
      ),
    [list.items, columnWidth, showAddCard]
  );

  const renderCard = (match) => (
    <OutfitCard
      key={match._id}
      match={match}
      width={columnWidth}
      selected={selectedIds.has(match._id)}
      selectMode={selectMode}
      onEdit={() => {
        if (picking) return onPick(match);

        handOverOutfit(match);
        router.push("/outfit");
      }}
      // Picking: no selecting several.
      onToggleSelect={picking ? () => {} : toggleSelected}
      onFavouriteToggle={outfits.onFavouriteToggle}
      onChanged={refreshList}
      onError={outfits.setError}
    />
  );

  const refreshList = () => {
    list.restart();
    outfits.refresh();
  };

  // Coming back after building or changing an outfit.
  useFocusEffect(
    useCallback(() => {
      if (takeOutfitsChanged()) {
        refreshList();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  // Outfits rebuilt after a preference change while this list is showing.
  const { rebuiltCount } = useOutfitRebuild();
  const seenRebuilds = useRef(rebuiltCount);

  useEffect(() => {
    if (rebuiltCount === seenRebuilds.current) return;

    seenRebuilds.current = rebuiltCount;
    takeOutfitsChanged();
    refreshList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rebuiltCount]);

  const handleRefresh = () => {
    setRefreshing(true);
    refreshList();
    setTimeout(() => setRefreshing(false), 600);
  };

  // Out of the collection on show (the outfits stay).
  const removeFromCollection = async (ids) => {
    const result = await collections.changeOutfits(collection._id, { remove: ids });

    if (!result.ok) {
      outfits.setError(result.error);
      return;
    }

    clearSelection();
    refreshList();
  };

  const selectionActions = picking
    ? []
    : collection
      ? [{ label: "Remove from collection", onPress: () => removeFromCollection([...selectedIds]) }]
      : [{ label: "Add to collection", onPress: () => setAddingToCollection(true) }];

  // The header's icon: the collection screen's own, the Collections
  // view's + (a new collection), or + to build an outfit.
  const header = headerIcon ?? (showingCollections
    ? { icon: "plus", label: "New collection", onPress: () => setMakingCollection(true) }
    : picking
      ? null
      : { icon: "plus", label: "Build an outfit", onPress: () => router.push("/build-outfit") });

  const confirmDelete = (ids) =>
    showDialog(
      ids.length > 1 ? "Delete outfits" : "Delete outfit",
      ids.length > 1
        ? `Are you sure you want to delete ${ids.length} outfits?`
        : "Are you sure you want to delete this outfit?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            list.restart();

            if (await outfits.deleteMatches(ids)) {
              clearSelection();
            }
          },
        },
      ]
    );

  // WARDROBE-MERGE #10: the season and item chips and the notes, pulled
  // out so the Wardrobe page can put them in its top panel (unchanged).
  const filterRows = (
    <>
      <ChipRow scroll>
        {seasonOptions.map((season) => (
          <Chip
            key={season}
            label={capitalise(season)}
            selected={outfits.selectedSeason === season}
            onPress={() => outfits.toggleSeason(season)}
          />
        ))}
      </ChipRow>

      {itemFilter ? (
        <ChipRow>
          <Chip
            label={itemName ? `Outfits with ${itemName}` : "Outfits with your new item"}
            icon={onClearItemFilter ? "x" : undefined}
            selected
            onPress={onClearItemFilter}
          />
        </ChipRow>
      ) : null}
    </>
  );

  const notes = (
    <>
      <Message text={error ?? outfits.error} />
      <OutfitRebuildNote />
    </>
  );

  // WARDROBE-MERGE #10: the empty states, pulled out so the Wardrobe
  // page can show them under its + card. Its "No outfits yet" has no
  // Build button - the + card is that.
  const emptyState =
    collection && outfits.data?.filteredTotal === 0 && !outfits.searchTerm ? (
      <EmptyState
        bubble={false}
        title={`No outfits in ${collection.name} yet`}
        text="Add them from an outfit's page, or select some on the Outfits tab."
      />
    ) : outfits.data?.total === 0 ? (
      <EmptyState
        bubble={false}
        title="No outfits yet"
        text="Outfits are made for you when you add clothes to your Wardrobe - or build one yourself."
      >
        {picking || showAddCard ? null : (
          <Button
            label="Build an outfit"
            variant="secondary"
            onPress={() => router.push("/build-outfit")}
          />
        )}
      </EmptyState>
    ) : (
      <EmptyState
        bubble={false}
        title="No outfits found"
        text="Try a different search or fewer filters."
      />
    );

  // WARDROBE-MERGE #11: with the + card the columns row shows as soon as
  // the first page is in, even with no outfits (the empty state goes
  // under the card). Was data={list.items.length ? COLUMNS_ROW : []}.
  const hasColumnsRow = list.items.length > 0 || (showAddCard && !list.isFirstLoad);
  const onlyAddCard = showAddCard && !list.isFirstLoad && list.items.length === 0;

  // The outfits themselves: the season, item and search rows, the list
  // and the selection bar (not on the Collections view).
  const outfitsBody = (
    <>
      {/* WARDROBE-MERGE #10: on the Wardrobe page these rows are in its
          top panel instead. */}
      {/* OVERHAUL #33: these rows are always in the top panel now (the
          return below), so this old row is gone. Was, without topTabs:
          <View style={styles.filters}>{filterRows}<SearchRow
            placeholder="Search outfits…" ... />{notes}</View> */}

      {outfits.waitingForNewMatch ? (
        <BubbleLoader text="Finding your new matches…" />
      ) : (
        <FlatList
          showsVerticalScrollIndicator={false} // NO-SCROLLBAR
          data={hasColumnsRow ? COLUMNS_ROW : []}
          keyExtractor={(row) => row.key}
          extraData={[columns, selectedIds]}
          contentContainerStyle={[
            styles.list,
            styles.listUnderPanel, // OVERHAUL #33: was topTabs && ...
            selectMode && styles.listUnderBar,
          ]}
          renderItem={() => (
            <View style={styles.columns}>
              {columns.map((column, index) => (
                <View key={index} style={styles.column}>
                  {/* WARDROBE-MERGE #11: the + card tops the left column. */}
                  {showAddCard && index === 0 ? (
                    <AddCard
                      label="Build an outfit"
                      width={columnWidth}
                      height={itemCardHeight(columnWidth)}
                      onPress={() => router.push("/build-outfit")}
                    />
                  ) : null}
                  {column.map(renderCard)}
                </View>
              ))}
            </View>
          )}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.5}
          refreshControl={
            <SoftRefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
          ListEmptyComponent={
            list.isFirstLoad ? (
              <BubbleLoader size={loaderSizes.medium} fill={false} style={styles.spinner} />
            ) : (
              emptyState
            )
          }
          ListFooterComponent={
            // Not during the first load: the empty state already shows one.
            list.hasMore && !list.isFirstLoad ? (
              <BubbleLoader size={loaderSizes.medium} fill={false} style={styles.spinner} />
            ) : onlyAddCard ? (
              // WARDROBE-MERGE #11: no outfits - the empty state under the + card.
              emptyState
            ) : (
              footer
            )
          }
          keyboardShouldPersistTaps="handled"
        />
      )}

      {/* Floating over the bottom of the list while outfits are picked. */}
      {selectMode && (
        <SelectionBar
          count={selectedIds.size}
          onClear={clearSelection}
          onDelete={() => confirmDelete([...selectedIds])}
          actions={selectionActions}
          style={styles.selectionBar}
        />
      )}

      <FilterSheet
        visible={showFilters}
        onClose={() => setShowFilters(false)}
        filters={outfits.filters}
        setFilters={outfits.setFilters}
        availableColors={outfits.filterOptions?.colors}
        availablePatterns={outfits.filterOptions?.patterns}
        availableTags={outfits.filterOptions?.tags}
        clothesByCategory={outfits.filterOptions?.clothesByCategory}
        showTemperature
        showSeasons
        showFavourites
        showItemFilter
        // Not on a collection's own screen - it's already one.
        collections={collection ? [] : collections.collections}
      />

      <AddToCollectionSheet
        visible={addingToCollection}
        matchIds={[...selectedIds]}
        onAdded={() => {
          clearSelection();
          refreshList();
        }}
        onClose={() => setAddingToCollection(false)}
      />
    </>
  );

  const nameSheet = (
    <CollectionNameSheet
      visible={makingCollection}
      title="New collection"
      saveLabel="Make"
      onSave={collections.create}
      onClose={() => setMakingCollection(false)}
    />
  );

  // WARDROBE-MERGE #10: on the Wardrobe page - its Clothes | Outfits tabs
  // (`topTabs`) top a milk panel, then All outfits | Collections with the
  // magnifying glass and filters, then the season and item chips. No
  // header or +: the grids start with a + card.
  if (topTabs) {
    return (
      <>
        <TopPanel style={styles.panel}>
          {topTabs}

          <SearchToggle
            leading={
              showCollections ? (
                <SmallTabs options={VIEWS} value={view} onChange={setView} />
              ) : null
            }
            placeholder="Search outfits…"
            value={outfits.searchTerm}
            onChangeText={outfits.setSearchTerm}
            onFilters={() => setShowFilters(true)}
            searchable={!showingCollections}
          />

          {showingCollections ? null : filterRows}
          {notes}
        </TopPanel>

        {showingCollections ? (
          <CollectionsGrid onAdd={() => setMakingCollection(true)} />
        ) : (
          outfitsBody
        )}

        {nameSheet}
      </>
    );
  }

  return (
    <>
      {/* OVERHAUL #33: a milk top panel like the Wardrobe page's - the
          header, then the magnifying glass and filters, then the chips and
          notes (a collection, an item's View outfits, Plan's Search). Was a
          plain View (styles.header) with the header and the switch only;
          the search box and chips sat under it. */}
      <TopPanel style={styles.panel}>
        <PageHeader
          title={title}
          onBack={onBack}
          icon={header?.icon}
          iconLabel={header?.label}
          onIconPress={header?.onPress}
        />

        {showCollections ? (
          <SegmentedControl options={VIEWS} value={view} onChange={setView} />
        ) : null}

        {showingCollections ? null : (
          <>
            <SearchToggle
              placeholder="Search outfits…"
              value={outfits.searchTerm}
              onChangeText={outfits.setSearchTerm}
              onFilters={() => setShowFilters(true)}
            />
            {filterRows}
            {notes}
          </>
        )}
      </TopPanel>

      {showingCollections ? (
        <CollectionsGrid />
      ) : (
        outfitsBody
      )}

      {nameSheet}
    </>
  );
};

const styles = StyleSheet.create({
  // WARDROBE-MERGE #10: the Wardrobe page's top panel, a little more
  // room between its rows than Today's, and the grid below it.
  panel: {
    gap: space.sm,
  },
  // The same gutter and top spacing as Today (SoftScreen).
  header: {
    paddingHorizontal: space.gutter,
    paddingTop: space.pageTop,
    paddingBottom: space.sm,
    gap: space.sm,
  },
  // The season, item and search rows, under the header.
  filters: {
    paddingHorizontal: space.gutter,
    paddingBottom: space.sm,
    gap: space.sm,
  },
  list: {
    paddingHorizontal: space.gridGutter, // GRID-SPACING: was space.gutter
    paddingBottom: space.lg,
    flexGrow: 1,
  },
  // WARDROBE-MERGE #10: room between the top panel and the first cards.
  listUnderPanel: {
    paddingTop: space.gridGutter, // GRID-EDGE: the same small space above the cards as at the sides (was space.md)
  },
  // Room to scroll the last cards out from under the selection bar.
  listUnderBar: {
    paddingBottom: space.xxl * 2,
  },
  selectionBar: {
    position: "absolute",
    left: space.gutter,
    right: space.gutter,
    bottom: space.sm,
  },
  columns: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: CARD_GAP,
  },
  column: {
    gap: CARD_GAP,
  },
  spinner: {
    marginVertical: space.lg,
  },
});
