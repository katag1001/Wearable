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
import { IconButton } from "../soft/IconButton";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { NoteBanner } from "./NoteBanner";
import { OutfitDots } from "./OutfitDots";
import { OutfitImages } from "./OutfitImages";
import { OutfitStack, outfitCardStyle } from "./OutfitStack";
import { SwipeDeck } from "./SwipeDeck";

export const OutfitPicker = ({
  today,
  worn = false,
  onCelebrate,
  onChangeShoes,
  onNotThisOutfit,
  // LOOK-LOG #4 (new): the page's own notes (location and weather errors,
  // the weather notice, the rebuild note), shown in the caption with the
  // outfit's - or under whatever stands in for the outfit.
  pageNotes = [],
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

  // LOOK-LOG #4: with no outfit on show, the page's notes still sit at the
  // bottom, under what's shown instead.
  const withPageNotes = (content) =>
    pageNotes.length ? (
      <View style={styles.picker}>
        <View style={styles.deck}>{content}</View>
        <NoteBanner notes={pageNotes} />
      </View>
    ) : (
      content
    );

  // Past the picked tag's or collection's last outfit, or it has none.
  const collectionName = today.todayCollection?.name ?? null;

  if (!outfit && !worn && (today.pickedTag || collectionName)) {
    const tagWords = today.pickedTag?.toLowerCase();
    const noneLeft = collectionName
      ? `No more outfits in ${collectionName}`
      : `No more ${tagWords} outfits that fit today's weather`;

    if (!filteredOutfits.length) {
      return withPageNotes(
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
    return withPageNotes(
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
      return withPageNotes(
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
      return withPageNotes(
        <EmptyState
          bubble={false}
          title="Your wardrobe needs a few more pieces"
          text="Add more clothes so we can put together outfits for days like today"
        >
          {addPiece}
        </EmptyState>
      );
    }

    return withPageNotes(<EmptyState bubble={false} title="No outfits saved for today" />);
  }

  const trendNote = trendNoteText(outfit.trendNote);
  const shoeTrendNote = today.shoeTrendNote(shoe);
  const outfitKey = outfit.matchId?._id ?? outfit._id;

  // Tights only on today's list thanks to its tights range; trends (the
  // outfit, or the shoe shown) for users who care a lot about trends.
  // LOOK-LOG #4: the page's notes first (was only the outfit's).
  const notes = [
    ...pageNotes,
    outfit.outsideWeather && !worn
      ? { key: "weather", kind: "weather", text: "This one's outside today's weather." }
      : null,
    outfit.withTights ? { key: "tights", kind: "tights", text: "Remember some tights today. It's a bit chilly out." } : null,
    trendNote ? { key: "trend", kind: "trend", text: trendNote } : null,
    shoeTrendNote ? { key: `shoe-${shoe?._id}`, kind: "trend", text: shoeTrendNote } : null,
  ]
    .filter(Boolean)
    .map((note) => (note.fixed ? note : { ...note, key: `${outfitKey}-${note.key}` }))
    .filter((note) => !dismissed.has(note.key));

  const dismiss = (key) => setDismissed((last) => new Set(last).add(key));

  // LOOK-LOG #3: mock-up C. The outfit on the plain page; the broken heart
  // in its top right corner; under it the dots (in place of the side
  // arrows), the notes as a caption (they were a box across the top of the
  // card) and the black Wear button (the round heart buttons over the
  // photos before). The whole old version: context/look-refresh-backup/
  // OutfitPicker.jsx.
  return (
    <View style={styles.picker}>
      {/* LOOK-LOG #5: the outfit on a card, on a stack while there are
          others to swipe to (was straight on the page). */}
      <OutfitStack stacked={!worn && today.canMove}>
        <SwipeDeck
          enabled={!worn && today.canMove}
          cardKey={outfitKey}
          onNext={today.goNext}
          onPrev={today.goPrev}
          noun="outfit"
          fill
          arrows={false}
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

            {/* LOOK-LOG #5: in the card's top right corner, so it goes with
                the card when it's swiped (was over the deck, outside it). */}
            {worn ? null : (
              <IconButton
                icon="heart-broken-outline"
                iconSet={MaterialCommunityIcons}
                label="Not this outfit"
                tone="main"
                onPress={onNotThisOutfit}
                style={styles.notThis}
              />
            )}
          </Pressable>
        </SwipeDeck>
      </OutfitStack>

      {worn ? null : (
        <OutfitDots
          count={filteredOutfits.length}
          index={today.currentIndex}
          onNext={today.goNext}
          onPrev={today.goPrev}
        />
      )}

      {notes.length ? (
        <NoteBanner key={outfitKey} notes={notes} onDismiss={dismiss} />
      ) : null}

      {/* The shoe stays until the to-do "replace Change shoes with Edit". */}
      <View style={styles.actions}>
        {worn ? (
          <Button
            label="Change outfit"
            // OVERHAUL #1: white like Wear (was variant="outline").
            variant="solid"
            onPress={today.showOutfitPicker}
            style={styles.wear}
          />
        ) : (
          <Button
            label="Wear this outfit"
            variant="solid"
            onPress={wear}
            loading={today.wearing}
            style={styles.wear}
          />
        )}

        {today.footwear.hasFootwear ? (
          <IconButton
            icon="shoe-sneaker"
            iconSet={MaterialCommunityIcons}
            label="Change shoes"
            tone="main"
            onPress={onChangeShoes}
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
  // LOOK-LOG #5: the outfit's card (outfitCardStyle). Was just { flex: 1 }
  // - no box, the outfit straight on the page.
  card: {
    flex: 1,
    ...outfitCardStyle,
  },
  // The photos have their backgrounds removed; no tile behind them.
  photo: {
    backgroundColor: "transparent",
  },
  // LOOK-LOG #3: was an absolute row over the bottom of the photos
  // (position absolute, left/right 0, bottom space.sm, zIndex/elevation 2,
  // space-between, flex-end) with `hearts` ({ gap: space.sm }) stacked in it.
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  wear: {
    flex: 1,
  },
  // LOOK-LOG #3 (new): the broken heart in the outfit's top right corner,
  // above the card so a drag starting elsewhere still swipes.
  notThis: {
    position: "absolute",
    top: space.xs, // LOOK-LOG #5: was 0
    right: space.xs, // LOOK-LOG #5: was 0
    zIndex: 2,
    elevation: 2,
  },
});
