// Today's outfit: the sorted outfits one at a time, each with its shoes,
// swiped like cards (next rejects the one being left). Tapping the outfit
// opens it full screen to change its details. The heart wears the outfit and its shoes today
// (playing onCelebrate), the shoe opens Change shoes (onChangeShoes), the
// broken heart opens "not this outfit" (onNotThisOutfit - dislike, too
// hot, too cold or a mismatch).
//
// `worn`: the outfit worn today is on show, exactly where it was - the
// page doesn't change - with swiping off (no arrows) and Change outfit in
// place of the hearts (back to choosing).
//
// With another tag picked for today (useToday's pickTag) only its outfits
// are on show, without wrapping round: past the last one is a note that
// there are no more, and with none at all the note stands in for them.
// The same for a collection (useToday's todayCollection -
// context/collections.md), whose outfits outside today's weather say so
// in the banner.
//
// With no outfits for today and fewer than 20 pieces, the empty card asks
// for more pieces (with a link to add one) in place of the weather notice.
//
// The tights and trend notes sit in a banner along the top of the outfit
// card (NoteBanner), sliding with it; each note's X hides it for this
// outfit.
// Logic: useTodayLook.

import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { trendNoteText } from "@core/today/trendNote.js";

import { handOverOutfit } from "../outfits/outfitHandoff";
import { space } from "../../theme/soft";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { ActionButton } from "./ActionButton";
import { NoteBanner } from "./NoteBanner";
import { OutfitImages } from "./OutfitImages";
import { SwipeDeck } from "./SwipeDeck";

export const OutfitPicker = ({
  today,
  worn = false,
  onCelebrate,
  onChangeShoes,
  onNotThisOutfit,
}) => {
  const { filteredOutfits } = today;
  const outfit = worn ? today.wornOutfit : today.selectedOutfit;
  const shoe = worn ? today.wornShoe : today.selectedShoe;
  // The notes hidden with their X (by key - each outfit's own).
  const [dismissed, setDismissed] = useState(() => new Set());

  const openOutfit = () => {
    // With the stars picked here, which the outfit screen saves.
    handOverOutfit(outfit.matchId, shoe);
    router.push({ pathname: "/outfit", params: { from: "today" } });
  };

  const wear = async () => {
    if (await today.markAsWornToday()) {
      onCelebrate();
    }
  };

  // Past the picked tag's or collection's last outfit, or it has none.
  const collectionName = today.todayCollection?.name ?? null;

  if (!outfit && !worn && (today.pickedTag || collectionName)) {
    const tagWords = today.pickedTag?.toLowerCase();
    const noneLeft = collectionName
      ? `No more outfits in ${collectionName}`
      : `No more ${tagWords} outfits that fit today's weather`;

    if (!filteredOutfits.length) {
      return (
        <EmptyState
          bubble={false}
          title={
            collectionName
              ? `No outfits in ${collectionName} yet`
              : `No ${tagWords} outfits that fit today's weather`
          }
          text={collectionName ? "Add outfits to it from their page." : undefined}
        />
      );
    }

    // Still a card, so swiping back reaches the last outfit.
    return (
      <View style={styles.deck}>
        <SwipeDeck
          enabled={today.canMove}
          onNext={today.goNext}
          onPrev={today.goPrev}
          noun="outfit"
          fill
        >
          <EmptyState bubble={false} title={noneLeft} />
        </SwipeDeck>
      </View>
    );
  }

  if (!outfit) {
    const addPiece = (
      <Button
        label="Add a piece"
        variant="secondary"
        onPress={() => router.push("/item/add")}
      />
    );

    // No outfits at all yet: start them off with a first piece.
    if (!today.hasOutfits) {
      return (
        <EmptyState
          bubble={false}
          title="No outfits saved for today"
          text="Add your first piece to get started"
        >
          {addPiece}
        </EmptyState>
      );
    }

    // Under 20 pieces and nothing for today: more pieces, not the weather
    // notice (useToday's needsMorePieces).
    if (today.needsMorePieces) {
      return (
        <EmptyState
          bubble={false}
          title="Your wardrobe needs a few more pieces"
          text="Add more clothes so we can put together outfits for days like today"
        >
          {addPiece}
        </EmptyState>
      );
    }

    return <EmptyState bubble={false} title="No outfits saved for today" />;
  }

  const trendNote = trendNoteText(outfit.trendNote);
  const shoeTrendNote = today.shoeTrendNote(shoe);
  const outfitKey = outfit.matchId?._id ?? outfit._id;

  // Tights only on today's list thanks to its tights range; trends (the
  // outfit, or the shoe shown) for users who care a lot about trends.
  const notes = [
    outfit.outsideWeather && !worn
      ? { key: "weather", kind: "weather", text: "This one's outside today's weather." }
      : null,
    outfit.withTights ? { key: "tights", kind: "tights", text: "Remember some tights today. It's a bit chilly out." } : null,
    trendNote ? { key: "trend", kind: "trend", text: trendNote } : null,
    shoeTrendNote ? { key: `shoe-${shoe?._id}`, kind: "trend", text: shoeTrendNote } : null,
  ]
    .filter(Boolean)
    .map((note) => ({ ...note, key: `${outfitKey}-${note.key}` }))
    .filter((note) => !dismissed.has(note.key));

  const dismiss = (key) => setDismissed((last) => new Set(last).add(key));

  return (
    <View style={styles.picker}>
      <View style={styles.deck}>
        <SwipeDeck
          enabled={!worn && today.canMove}
          cardKey={outfitKey}
          onNext={today.goNext}
          onPrev={today.goPrev}
          noun="outfit"
          fill
          header={
            notes.length ? (
              <NoteBanner key={outfitKey} notes={notes} onDismiss={dismiss} />
            ) : null
          }
        >
          {/* A tap (not a swipe) opens the outfit to change its details. */}
          <Pressable
            onPress={openOutfit}
            accessibilityRole="button"
            accessibilityLabel="Outfit"
            accessibilityHint="Opens the outfit"
            style={styles.card}
          >
            {/* Shrinks to fit, so the page never scrolls. */}
            <OutfitImages
              match={outfit.matchId}
              footwear={shoe}
              fit
              imageStyle={styles.photo}
            />
          </Pressable>
        </SwipeDeck>
      </View>

      {/* Over the bottom of the photos: the two hearts stacked in the
          bottom left corner (Change outfit once it's worn), the shoe in the
          bottom right. Touches between them still reach the outfit
          (box-none). No stars here for now. */}
      <View style={styles.actions} pointerEvents="box-none">
        {worn ? (
          // Just the circle: the swap icon says it.
          <ActionButton
            icon="repeat"
            label="Change outfit"
            onPress={today.showOutfitPicker}
          />
        ) : (
          <View style={styles.hearts}>
            <ActionButton
              icon="heart-broken-outline"
              iconSet={MaterialCommunityIcons}
              label="Not this outfit"
              onPress={onNotThisOutfit}
            />
            <ActionButton
              icon="heart-outline"
              iconSet={MaterialCommunityIcons}
              label="Wear this outfit today"
              onPress={wear}
              loading={today.wearing}
            />
          </View>
        )}

        {today.footwear.hasFootwear ? (
          <ActionButton
            icon="shoe-sneaker"
            iconSet={MaterialCommunityIcons}
            label="Change shoes"
            onPress={onChangeShoes}
            small
          />
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  picker: {
    flex: 1,
    gap: space.sm,
  },
  deck: {
    flex: 1,
    justifyContent: "center",
  },
  // No box: the outfit sits straight on the page's white middle.
  card: {
    flex: 1,
  },
  // The photos have their backgrounds removed; no tile behind them.
  photo: {
    backgroundColor: "transparent",
  },
  actions: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: space.sm,
    // Above the swipe deck's side arrows (zIndex / elevation 1), which run
    // the full height of the outfit and would otherwise take the taps.
    zIndex: 2,
    elevation: 2,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  hearts: {
    gap: space.sm,
  },
});
