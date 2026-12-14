// Building an outfit by hand - the one body shared by Build / Edit outfit
// (app/.../build-outfit.jsx) and the Plan tab's Build your own
// (plan-build.jsx). Each screen adds only its own header and what saving
// does; `builder` is the screen's useCreateMatch, which saves it.
//
// Most of the space is the outfit being built, as cut-outs to arrange by
// hand (ArrangeCanvas): touch a piece to bring it to the front, drag to
// move, pinch to resize, and hold a piece and drag it to the bin to take
// it out. Once
// arranged, it's saved that way (useCreateMatch's layout). Nothing picked
// yet: a small hanger.
// Underneath, on a panel like the top of a card that's popped up (drag it
// down to see the outfit bigger - PullUpPanel; the outfit scales with it,
// without re-laying out, so nothing flashes): the clothing group chips
// (Shirts, Tops, Jumpers & cardigans, ... - as in the wardrobe;
// core/wardrobe/clothingGroups.js) and Shoes, a search, and that group's
// clothes in one row that scrolls sideways and loops round - tap to add or
// remove. One pair of shoes (picking another swaps it), optional.
//
// Above the chips, Clothes / Backgrounds / Stickers says what the row
// below picks from (decorations.js), each with its own chips: a background
// (Colour, Pattern) fills the outfit behind everything - one at a time,
// tap it again to take it off; a sticker (Beauty, Food & drink, ...) is
// added in the middle, on top, to arrange like the clothes - each once,
// tap it again (or bin it) to take it off. Both are saved with the
// arrangement. Backgrounds > Mine and Stickers > Mine are the user's own
// (platform/myDecorations.js): "Add your own" picks a photo (a sticker's
// cut out on the phone; a background's cropped to the outfit's shape) and
// puts it on the outfit; hold one to delete it from the phone.
// Text (Handwritten, Bold, ...): tap a font to write words in it
// (WordsSheet) - they're added in the middle, on top, to arrange like a
// sticker; double-tap them on the outfit to change them. Stickers and
// words turn with a two-finger twist.
//
// OUTFIT-CARD #9: the outfit's built on its card (OutfitFrame) - exactly
// the shape and look of its card on the Outfits tab. The background fills
// the card, nothing reaches past its edge, and the blank card shows before
// anything's picked. (The background used to fill the whole space, wider
// than the canvas, and pieces could hang off it.)
//
// `outfitAreaStyle`: the outfit space's margins on that screen. Fills the
// space it's given, and clips the outfit as it moves with the panel.

import { useRef, useState } from "react";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { router } from "expo-router";
import { Animated, StyleSheet, Text, View } from "react-native";

import { SHOES_CATEGORY } from "@core/hooks/useCreateMatch.js";
import { photoSource } from "@core/images/photoSource.js";
import {
  CANVAS_ASPECT,
  FOOTWEAR_KEY,
  isTextKey,
  newStickerPiece,
  newTextPiece,
  wordsItem,
  stickerIdOf,
  stickerKey,
} from "@core/outfits/outfitLayout.js";

import { iconSizes, ink, loaderSizes, radii, space, surface, textSizes, type } from "../../theme/soft";
import { colors } from "../../theme/tokens";
// ADD-TILE: AddCard (Button no longer used); CHIP-SEARCH: SearchToggle (TextField no longer used).
import { AddCard, Chip, ChipRow, ImageTile, SearchToggle } from "../ui";
import { BubbleLoader, LoopingRow, PULL_UP_PEEK, PressableScale, PullUpPanel } from "../soft";
import { useOutfitFollowsPanel } from "../today/useOutfitFollowsPanel";
import { showDialog } from "../soft/Dialog";
import { PermissionDeniedError } from "../../platform/imagePicker";
import {
  addMyBackground,
  addMySticker,
  deleteMyBackground,
  deleteMySticker,
  useMyBackgrounds,
  useMyStickers,
} from "../../platform/myDecorations";
import { ArrangeCanvas } from "./ArrangeCanvas";
import { OutfitBackground } from "./OutfitBackground";
import { OutfitFrame } from "./OutfitFrame";
import { WordsSheet } from "./WordsSheet";
import { DEFAULT_WORD_COLOUR, WORD_GROUPS } from "./words";
import {
  BACKGROUND_GROUPS,
  MY_GROUP,
  STICKER_GROUPS,
  backgroundById,
  outfitPieces,
} from "./decorations";

// The clothes row's tiles.
const TILE_SIZE = 96;
const TILE_GAP = space.xs;

// What the row picks from.
const LAYERS = [
  { key: "clothes", label: "Clothes" },
  { key: "backgrounds", label: "Backgrounds" },
  { key: "stickers", label: "Stickers" },
  { key: "words", label: "Text" },
];
const DECORATION_GROUPS = {
  backgrounds: BACKGROUND_GROUPS,
  stickers: STICKER_GROUPS,
  words: WORD_GROUPS,
};
const SEARCH_PLACEHOLDERS = {
  backgrounds: "Search backgrounds…",
  stickers: "Search stickers…",
  words: "Search fonts…",
};

// A font in the Words row: "Aa" in it, with its name.
const FontTile = ({ font, onPress }) => (
  <PressableScale
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={`Write in ${font.label}`}
    style={fontTileStyles.tile}
  >
    <Text style={[fontTileStyles.sample, { fontFamily: font.family }]}>Aa</Text>
    <Text style={fontTileStyles.name} numberOfLines={1}>
      {font.label}
    </Text>
  </PressableScale>
);
// The tile that adds one of your own, first in Mine.
const ADD_OWN = { id: "add-own", label: "Add your own" };

export const OutfitBuilder = ({ builder, outfitAreaStyle }) => {
  const { selectedItems, selectedShoes } = builder;
  // The shoe shown with the outfit: the first picked.
  const shownShoe = selectedShoes[0] ?? null;

  // The clothes panel's position and height, for the outfit to follow.
  const panelOffset = useRef(new Animated.Value(0)).current;
  const [panelHeight, setPanelHeight] = useState(0);
  // The outfit's space, once measured, and the piece selected on it.
  const [area, setArea] = useState(null);
  const [selectedKey, setSelectedKey] = useState(null);
  // What the row picks from (LAYERS), each decoration layer's chip, and
  // their search (the clothes have the builder's).
  const [layer, setLayer] = useState("clothes");
  const [decorationGroup, setDecorationGroup] = useState({
    backgrounds: BACKGROUND_GROUPS[0].key,
    stickers: STICKER_GROUPS[0].key,
    words: WORD_GROUPS[0].key,
  });
  const [decorationSearch, setDecorationSearch] = useState("");
  const myStickers = useMyStickers();
  const myBackgrounds = useMyBackgrounds();
  // A photo being turned into a sticker or background.
  const [addingOwn, setAddingOwn] = useState(false);

  // The outfit as it's arranged (core/outfits/outfitLayout.js); each item
  // keeps its category (which is its role) for taking it out again.
  const outfit = {
    clothes: selectedItems.map(({ category, item }) => ({
      ...item,
      type: item.type || category,
    })),
    layout: builder.layout,
  };
  const categoryOf = (item) =>
    selectedItems.find((selected) => selected.item._id === item._id)?.category;
  const pieces = outfitPieces(outfit, shownShoe);
  const background = backgroundById(builder.background);

  const hasSticker = (id) => pieces.some((piece) => piece.key === stickerKey(id));

  // Tapped in the row: on in the middle, on top - or off again.
  const toggleSticker = (sticker) => {
    builder.arrange(
      hasSticker(sticker.id)
        ? pieces.filter((piece) => piece.key !== stickerKey(sticker.id))
        : [...pieces, newStickerPiece(sticker.id, sticker)]
    );
  };

  // Picks a photo (camera or library), keeps it on the phone (a sticker
  // cut out first) and puts it on the outfit.
  const addOwn = async (kind, source) => {
    setAddingOwn(true);

    try {
      if (kind === "backgrounds") {
        const added = await addMyBackground(source);

        if (added?.item) builder.chooseBackground(added.item.id);
        return;
      }

      const added = await addMySticker(source);

      if (!added?.item) return;

      builder.arrange([...pieces, newStickerPiece(added.item.id, added.item)]);

      if (!added.cutOut) {
        showDialog(
          "Added as it is",
          "This phone couldn't cut the background out of that photo, so the whole photo is your sticker."
        );
      }
    } catch (error) {
      showDialog(
        "Couldn't add it",
        error instanceof PermissionDeniedError ? error.message : "Something went wrong adding that photo."
      );
    } finally {
      setAddingOwn(false);
    }
  };

  const chooseOwn = (kind) => {
    if (addingOwn) return;

    const [title, message] =
      kind === "backgrounds"
        ? ["Add your own background", "It's kept on this phone only."]
        : ["Add your own sticker", "The background is cut out, and it's kept on this phone only."];

    showDialog(title, message, [
      { text: "Cancel", style: "cancel" },
      { text: "Take a photo", onPress: () => addOwn(kind, "camera") },
      { text: "Choose a photo", onPress: () => addOwn(kind, "library") },
    ]);
  };

  // Held down: deleted from the phone (and taken off this outfit).
  const confirmDeleteOwn = (kind, item) => {
    const what = kind === "backgrounds" ? "background" : "sticker";

    showDialog(`Delete this ${what}?`, "It comes off this phone and every outfit it's on.", [
      { text: "Keep it", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          if (kind === "backgrounds") {
            if (builder.background === item.id) builder.chooseBackground(null);
            deleteMyBackground(item.id);
            return;
          }

          if (hasSticker(item.id)) {
            builder.arrange(pieces.filter((piece) => piece.key !== stickerKey(item.id)));
          }
          deleteMySticker(item.id);
        },
      },
    ]);
  };

  // The words being written or changed: { words, editKey } (editKey: the
  // words on the outfit being changed, or null for new ones), or null.
  const [writing, setWriting] = useState(null);

  const startWords = (font) =>
    setWriting({ words: { text: "", font: font.id, colour: DEFAULT_WORD_COLOUR }, editKey: null });

  const editWords = (piece) =>
    setWriting({
      words: { text: piece.item.text, font: piece.item.font, colour: piece.item.colour },
      editKey: piece.key,
    });

  const finishWords = (words) => {
    const editKey = writing?.editKey;

    setWriting(null);

    builder.arrange(
      editKey
        ? pieces.map((piece) => (piece.key === editKey ? { ...piece, item: wordsItem(words) } : piece))
        : [...pieces, newTextPiece(words)]
    );
  };

  const toggleBackground = (item) =>
    builder.chooseBackground(builder.background === item.id ? null : item.id);

  // Dropped in the bin: out of the outfit.
  const removePiece = (piece) => {
    setSelectedKey(null);

    if (stickerIdOf(piece.key) || isTextKey(piece.key)) {
      builder.arrange(pieces.filter((entry) => entry.key !== piece.key));
      return;
    }

    builder.toggleItem(
      piece.key === FOOTWEAR_KEY ? SHOES_CATEGORY : categoryOf(piece.item),
      piece.item
    );
  };

  // The canvas: as big as fits the space, keeping its shape.
  const canvasWidth = area
    ? Math.floor(Math.min(area.width, area.height / CANVAS_ASPECT))
    : 0;

  const empty = pieces.length === 0 && !background;

  // A decoration layer's chips and the items under the chosen one.
  const decorating = layer !== "clothes";
  const decorationGroups = decorating ? DECORATION_GROUPS[layer] : [];
  const searchFor = decorationSearch.trim().toLowerCase();
  const showingMine = decorating && decorationGroup[layer] === MY_GROUP;
  const mine = layer === "stickers" ? myStickers : myBackgrounds;
  const decorationItems = showingMine
    ? [ADD_OWN, ...mine.filter((item) => item.label.toLowerCase().includes(searchFor))]
    : decorating
      ? (
          decorationGroups.find((group) => group.key === decorationGroup[layer]) ??
          decorationGroups[0]
        ).items.filter((item) => item.label.toLowerCase().includes(searchFor))
      : [];

  const chooseLayer = (key) => {
    setLayer(key);
    setDecorationSearch("");
  };
  // How much of the outfit's space the open clothes panel covers (the
  // space is laid out to the panel's peek), so the hanger sits above it.
  const hangerBottom = Math.max(0, panelHeight - PULL_UP_PEEK - space.sm);

  // The outfit shrinks and moves up as the panel opens.
  const follow = useOutfitFollowsPanel({
    match: outfit,
    footwear: shownShoe,
    panelOffset,
    panelHeight,
    arranged: true,
  });

  return (
    <View style={styles.builder}>
      {/* The outfit being built - most of the space. */}
      <View style={[styles.outfitArea, outfitAreaStyle]}>
        <View
          style={styles.fill}
          onLayout={(event) => {
            follow.onLayout(event);
            setArea(event.nativeEvent.layout);
          }}
        >
          <Animated.View style={[styles.fill, styles.centred, follow.style]}>
            {/* OUTFIT-CARD #9: the card, with the background filling it
                behind the pieces, clipped to it. Was the background straight
                in here (filling the whole space) and the canvas only once
                something was picked (canvasWidth > 0 && !empty). */}
            {canvasWidth > 0 ? (
              <OutfitFrame
                width={canvasWidth}
                height={Math.floor(canvasWidth * CANVAS_ASPECT)}
                clip
              >
                <OutfitBackground background={background} />
                {empty ? null : (
                  <ArrangeCanvas
                    pieces={pieces}
                    width={canvasWidth}
                    // The same copy as the clothes row below, so a picked item
                    // is usually already loaded.
                    imageSize={300}
                    selectedKey={selectedKey}
                    onSelect={setSelectedKey}
                    onChange={builder.arrange}
                    onRemove={removePiece}
                    onEditWords={editWords}
                  />
                )}
              </OutfitFrame>
            ) : null}
          </Animated.View>
          {/* Nothing picked yet: a small hanger in the middle of the space
              left above the open clothes panel - once the panel's measured,
              so it never shows in the wrong spot first and jumps. */}
          {empty && panelHeight > 0 ? (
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
            {/* What the row picks from - slides sideways, like the chips under it. */}
            <ChipRow scroll>
              {LAYERS.map((option) => (
                <Chip
                  key={option.key}
                  label={option.label}
                  selected={layer === option.key}
                  onPress={() => chooseLayer(option.key)}
                />
              ))}
            </ChipRow>

            {/* CHIP-SEARCH: the search line is gone - a magnifying glass
                starts the chips row and opens the search over it (ui/
                SearchToggle, as on the Clothes page). Was the chips row,
                then a TextField variant="search" line under it. */}
            {decorating ? (
              <SearchToggle
                key="decorations"
                searchFirst
                placeholder={SEARCH_PLACEHOLDERS[layer]}
                value={decorationSearch}
                onChangeText={setDecorationSearch}
                leading={
                  <ChipRow scroll>
                    {decorationGroups.map((group) => (
                      <Chip
                        key={group.key}
                        label={group.label}
                        selected={decorationGroup[layer] === group.key}
                        onPress={() => setDecorationGroup((prev) => ({ ...prev, [layer]: group.key }))}
                      />
                    ))}
                  </ChipRow>
                }
              />
            ) : (
              <SearchToggle
                key="clothes"
                searchFirst
                placeholder={builder.category === SHOES_CATEGORY ? "Search shoes…" : "Search clothing…"}
                value={builder.searchTerm}
                onChangeText={builder.setSearchTerm}
                leading={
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
                }
              />
            )}
          </View>

          {decorating ? (
            decorationItems.length === 0 ? (
              // Nothing matches the search: the row's space, empty.
              <View style={styles.rowStatus} />
            ) : (
              <LoopingRow
                key={layer + "-" + decorationGroup[layer]}
                items={decorationItems}
                itemWidth={TILE_SIZE}
                gap={TILE_GAP}
                contentPadding={space.gutter}
                keyExtractor={(item) => item.id}
                renderItem={(item) =>
                  layer === "words" ? (
                    <FontTile font={item} onPress={() => startWords(item)} />
                  ) : item === ADD_OWN ? (
                    <ImageTile
                      placeholder={
                        !addingOwn ? "+ Add your own" : layer === "stickers" ? "Cutting out…" : "Adding…"
                      }
                      label={ADD_OWN.label}
                      onPress={() => chooseOwn(layer)}
                      style={styles.tile}
                    />
                  ) : layer === "stickers" ? (
                    <ImageTile
                      source={item.source}
                      label={item.label}
                      selected={hasSticker(item.id)}
                      onPress={() => toggleSticker(item)}
                      onLongPress={item.mine ? () => confirmDeleteOwn("stickers", item) : undefined}
                      resizeMode="contain"
                      style={styles.tile}
                    />
                  ) : (
                    <ImageTile
                      source={item.source}
                      label={item.label}
                      selected={builder.background === item.id}
                      onPress={() => toggleBackground(item)}
                      onLongPress={item.mine ? () => confirmDeleteOwn("backgrounds", item) : undefined}
                      style={[
                        styles.backgroundTile,
                        item.colour ? { backgroundColor: item.colour } : null,
                      ]}
                    />
                  )
                }
              />
            )
          ) : builder.loading ? (
            <BubbleLoader size={loaderSizes.medium} fill={false} style={styles.rowStatus} />
          ) : builder.categoryItems.length === 0 ? (
            // ADD-TILE: the Clothes page's + card (ui/AddCard), tile-sized,
            // where the first item would sit (was a "Add an item" secondary
            // pill centred in rowStatus), so the panel stays the same height
            // with or without items.
            <View style={styles.addRow}>
              <AddCard
                label="Add an item"
                width={TILE_SIZE}
                height={TILE_SIZE}
                labelStyle={styles.addLabel}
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

      <WordsSheet
        words={writing?.words ?? null}
        editing={Boolean(writing?.editKey)}
        onClose={() => setWriting(null)}
        onDone={finishWords}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  // Clips the outfit as it moves with the panel, so it never reaches over
  // what's above it (a screen's top panel).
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
  },
  centred: {
    justifyContent: "center",
    alignItems: "center", // OUTFIT-CARD #9: the card's centred both ways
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
  // The photos are trimmed to the item: pad them so they sit smaller in
  // the tile, with room round them.
  tile: {
    width: TILE_SIZE,
    padding: space.sm + 2,
    borderRadius: radii.tile,
  },
  // A background fills its tile.
  backgroundTile: {
    width: TILE_SIZE,
    borderRadius: radii.tile,
  },
  // Exactly a tile tall (loading, or nothing in the group).
  rowStatus: {
    height: TILE_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  // ADD-TILE: the + tile's row - starts at the gutter like the item row.
  addRow: {
    height: TILE_SIZE,
    paddingHorizontal: space.gutter,
    flexDirection: "row",
  },
  // ADD-TILE: the + card's label a touch smaller here (menuText is xxs, 11).
  addLabel: {
    fontSize: textSizes.xxxs,
  },
});

const fontTileStyles = StyleSheet.create({
  tile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    borderRadius: radii.tile,
    borderCurve: "continuous",
    backgroundColor: surface.white,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 6,
  },
  sample: {
    fontSize: 30,
    color: colors.main,
  },
  name: {
    ...type.caption,
    color: ink.muted,
  },
});
