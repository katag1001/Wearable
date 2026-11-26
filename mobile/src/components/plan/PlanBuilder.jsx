// Build your own, on the Plan tab - laid out as Build outfit: the outfit
// being built fills the space (tap an item to take it out), with the
// heart in its corner to plan it; underneath, a pull-up panel (drag it
// down to see the outfit bigger - the outfit scales with it) with the
// category chips (and the chosen category's subtypes), a search, and
// those clothes in one row that scrolls sideways and loops round - tap to
// add or remove. The Shoes chip takes one pair, which becomes the plan's
// shoe. The heart makes the outfit (or finds the one already built from
// these clothes), favourites it and plans it for `date`, then
// `onPlanned()`. Picking another day empties it. Fills the space it's
// given. Logic: useCreateMatch (as Build outfit).

import { useEffect, useRef, useState } from "react";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { router } from "expo-router";
import { Animated, StyleSheet, View } from "react-native";

import { ITEM_CATEGORIES, ITEM_CATEGORY_LABELS } from "@core/filters/filterDefaults.js";
import { SHOES_CATEGORY, useCreateMatch } from "@core/hooks/useCreateMatch.js";
import { photoSource } from "@core/images/photoSource.js";

import { iconSizes, ink, loaderSizes, radii, space } from "../../theme/soft";
import { Button, Chip, ChipRow, EmptyState, ImageTile, TextField } from "../ui";
import { markOutfitsChanged } from "../outfits/outfitsChanged";
import { BubbleLoader, LoopingRow, PULL_UP_PEEK, PullUpPanel } from "../soft";
import { showDialog } from "../soft/Dialog";
import { ActionButton } from "../today/ActionButton";
import { OutfitImages } from "../today/OutfitImages";
import { useOutfitFollowsPanel } from "../today/useOutfitFollowsPanel";

const TILE_SIZE = 96;
const TILE_GAP = space.xs;

export const PlanBuilder = ({ date, onPlanned }) => {
  const builder = useCreateMatch({ planDate: date });
  const { result, selectedItems, selectedShoes } = builder;
  const shownShoe = selectedShoes[0] ?? null;

  const panelOffset = useRef(new Animated.Value(0)).current;
  const [panelHeight, setPanelHeight] = useState(0);

  // The outfit as OutfitImages lays it out; each item keeps its category
  // (which is its role) for taking it out again.
  const outfit = {
    clothes: selectedItems.map(({ category, item }) => ({
      ...item,
      type: item.type || category,
    })),
  };
  const categoryOf = (item) =>
    selectedItems.find((selected) => selected.item._id === item._id)?.category;

  // A new day starts empty.
  useEffect(() => {
    builder.clearSelection();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  // Planned: empty again and tell the page. Failed: say why.
  useEffect(() => {
    if (!result) return;

    if (result.ok) {
      markOutfitsChanged();
      builder.clearResult();
      builder.clearSelection();
      onPlanned();
      return;
    }

    showDialog(result.title, result.message, [{ text: "OK", onPress: builder.clearResult }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  const empty = selectedItems.length === 0;
  // How much of the outfit's space the open panel covers, so the hanger
  // sits above it.
  const hangerBottom = Math.max(0, panelHeight - PULL_UP_PEEK - space.sm);

  const follow = useOutfitFollowsPanel({
    match: outfit,
    footwear: shownShoe,
    panelOffset,
    panelHeight,
  });

  return (
    <View style={styles.builder}>
      {/* The outfit being built - most of the space. */}
      <View style={styles.outfitArea}>
        <View style={styles.fill} onLayout={follow.onLayout}>
          <Animated.View style={[styles.fill, follow.style]}>
            <OutfitImages
              match={outfit}
              footwear={shownShoe}
              fit
              imageSize={300}
              showLoading
              imageStyle={styles.photo}
              onItemPress={(item) => builder.toggleItem(categoryOf(item) ?? SHOES_CATEGORY, item)}
              itemLabel={(item) => `Remove ${item.name || "item"}`}
            />
          </Animated.View>
          {empty && !shownShoe ? (
            <View style={[styles.emptyOutfit, { bottom: hangerBottom }]} pointerEvents="none">
              <MaterialCommunityIcons
                name="hanger"
                size={iconSizes.medium}
                color={ink.muted}
                accessibilityLabel="No items picked yet"
              />
            </View>
          ) : null}
        </View>

        {/* Top right, clear of the panel. */}
        {!empty ? (
          <View style={styles.plan}>
            <ActionButton
              icon="heart-outline"
              iconSet={MaterialCommunityIcons}
              label="Plan this outfit"
              onPress={builder.submit}
              loading={builder.submitting}
              small
            />
          </View>
        ) : null}
      </View>

      {/* Drag its top down to see the outfit bigger. */}
      <PullUpPanel offset={panelOffset} onHeight={setPanelHeight}>
        <View style={styles.picker}>
          <View style={styles.controls}>
            <ChipRow scroll>
              {ITEM_CATEGORIES.map((category) => (
                <Chip
                  key={category}
                  label={ITEM_CATEGORY_LABELS[category]}
                  selected={builder.category === category}
                  onPress={() => builder.chooseCategory(category)}
                />
              ))}
              {builder.hasFootwear ? (
                <Chip
                  label="Shoes (one pair)"
                  selected={builder.category === SHOES_CATEGORY}
                  onPress={() => builder.chooseCategory(SHOES_CATEGORY)}
                />
              ) : null}
            </ChipRow>

            {builder.subtypes.length > 0 ? (
              <ChipRow scroll>
                {builder.subtypes.map((subtype) => (
                  <Chip
                    key={subtype}
                    label={subtype}
                    selected={builder.selectedSubtypes.includes(subtype)}
                    onPress={() => builder.toggleSubtype(subtype)}
                  />
                ))}
              </ChipRow>
            ) : null}

            <TextField
              placeholder={builder.category === SHOES_CATEGORY ? "Search shoes…" : "Search clothing…"}
              value={builder.searchTerm}
              onChangeText={builder.setSearchTerm}
              autoCapitalize="none"
            />
          </View>

          {builder.loading ? (
            <BubbleLoader size={loaderSizes.medium} fill={false} style={styles.rowStatus} />
          ) : builder.categoryItems.length === 0 ? (
            <EmptyState title="No items found" compact style={styles.rowStatus}>
              <Button
                label="Add an item"
                variant="secondary"
                onPress={() => router.push("/item/add")}
              />
            </EmptyState>
          ) : (
            <LoopingRow
              // Starts again on the first item when what's shown changes.
              key={`${builder.category}-${builder.selectedSubtypes.join(",")}`}
              items={builder.categoryItems}
              itemWidth={TILE_SIZE}
              gap={TILE_GAP}
              contentPadding={space.gutter}
              keyExtractor={(item) => item._id}
              renderItem={(item) => (
                <ImageTile
                  source={photoSource(item.imageKey, 300)}
                  placeholder={item.name}
                  label={item.name}
                  selected={builder.isSelected(builder.category, item)}
                  onPress={() => builder.toggleItem(builder.category, item)}
                  resizeMode="contain"
                  style={styles.tile}
                />
              )}
            />
          )}
        </View>
      </PullUpPanel>
    </View>
  );
};

const styles = StyleSheet.create({
  // Clips the outfit as it moves with the panel, so it never reaches over
  // the top panel (and its Build your own | Generate switch).
  builder: {
    flex: 1,
    overflow: "hidden",
  },
  fill: {
    flex: 1,
  },
  // Laid out to the panel's tucked-away top (just the peek below it).
  outfitArea: {
    flex: 1,
    marginBottom: PULL_UP_PEEK + space.sm,
    marginHorizontal: space.gutter,
    paddingTop: space.sm,
  },
  photo: {
    backgroundColor: "transparent",
  },
  emptyOutfit: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.6,
  },
  plan: {
    position: "absolute",
    top: space.sm,
    right: 0,
  },
  // Inside the pull-up panel (which draws the card itself).
  picker: {
    gap: space.sm,
    paddingBottom: space.sm,
  },
  controls: {
    gap: space.sm,
    paddingHorizontal: space.gutter,
  },
  tile: {
    width: TILE_SIZE,
    padding: space.sm + 2,
    borderRadius: radii.tile,
  },
  rowStatus: {
    minHeight: TILE_SIZE,
    justifyContent: "center",
  },
});
