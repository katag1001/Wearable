// Build your own's page body (app/.../plan-build.jsx) - laid out as Build
// outfit: the outfit being built fills the space (tap an item to take it
// out); underneath, a pull-up panel (drag it down to see the outfit bigger
// - the outfit scales with it) with the clothing group chips (Shirts,
// Tops, ... - as in the wardrobe) and Shoes, a search, and those clothes
// in one row that scrolls sideways and loops round - tap to add or remove.
// One pair of shoes (picking another swaps it), optional. `builder` is the
// screen's useCreateMatch, which saves it; fills the space it's given.

import { useRef, useState } from "react";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { router } from "expo-router";
import { Animated, StyleSheet, View } from "react-native";

import { SHOES_CATEGORY } from "@core/hooks/useCreateMatch.js";
import { photoSource } from "@core/images/photoSource.js";

import { iconSizes, ink, loaderSizes, radii, space } from "../../theme/soft";
import { Button, Chip, ChipRow, ImageTile, TextField } from "../ui";
import { BubbleLoader, LoopingRow, PULL_UP_PEEK, PullUpPanel } from "../soft";
import { OutfitImages } from "../today/OutfitImages";
import { useOutfitFollowsPanel } from "../today/useOutfitFollowsPanel";

const TILE_SIZE = 96;
const TILE_GAP = space.xs;

export const PlanBuilder = ({ builder }) => {
  const { selectedItems, selectedShoes } = builder;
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
          {/* Once the panel's measured, so it never shows in the wrong spot
              first (centred in the whole space) and jumps. */}
          {empty && !shownShoe && panelHeight > 0 ? (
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

      </View>

      {/* Drag its top down to see the outfit bigger. */}
      <PullUpPanel offset={panelOffset} onHeight={setPanelHeight}>
        <View style={styles.picker}>
          <View style={styles.controls}>
            <ChipRow scroll>
              {builder.groups.map((group) => (
                <Chip
                  key={group.key}
                  label={group.label}
                  selected={builder.category === group.key}
                  onPress={() => builder.chooseCategory(group.key)}
                />
              ))}
              {builder.hasFootwear ? (
                <Chip
                  label="Shoes"
                  selected={builder.category === SHOES_CATEGORY}
                  onPress={() => builder.chooseCategory(SHOES_CATEGORY)}
                />
              ) : null}
            </ChipRow>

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
            // Just the button, a row of tiles tall, so the panel stays the
            // same height with or without items.
            <View style={styles.rowStatus}>
              <Button
                label="Add an item"
                variant="secondary"
                onPress={() => router.push("/item/add")}
              />
            </View>
          ) : (
            <LoopingRow
              // Starts again on the first item when what's shown changes.
              key={builder.category}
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
  // Exactly a tile tall (loading, or nothing in the group).
  rowStatus: {
    height: TILE_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
});
