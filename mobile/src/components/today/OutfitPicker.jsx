// Today's outfit: the sorted outfits as a row of cards (OutfitCarousel),
// each with its shoes - swiped through, next rejecting the one being
// left. Tapping the outfit opens it full screen. On the card, the broken
// heart opens "not this outfit" (onNotThisOutfit(heartRef) - the heart,
// for FeedbackBubble to point at) and the pencil
// under it edits the outfit - its items and shoes - on Build outfit.
// Under the cards, the dots, then the three round buttons (TodayActions):
// Switch (onSwitch(kind) - Today opens TagPicker), Wear (playing
// onCelebrate) and Trends (the outfit's trend, with its picture).
//
// `worn`: the outfit worn today is on show, exactly where it was - the
// page doesn't change - with swiping off (the side cards fade away) and
// Wear turned to Change outfit (back to choosing).
//
// With another tag picked for today (useToday's pickTag) only its outfits
// are on show, without wrapping round: past the last one is a card saying
// there are no more (in the carousel, so swiping back reaches the last
// outfit), and with none at all that card stands in for them. The same
// for a collection (useToday's todayCollection - context/collections.md).
//
// TODAY-EMPTY #7: every "no outfit" case is a card in the outfit's place,
// with what's wrong on it and, for today's own list, "Add a piece" /
// "Create outfits".
//
// Every state has the same shape (TodayCardLayout), so the card never
// changes size. The notes are in the room under the top panel (Today's
// TopNoteLine), not here.
// TODAY-ACTIONS: the card stack (OutfitStack + SwipeDeck), the long Wear
// button, the notes under the card (NoteBanner / NoteIcons) and the room
// for the outfit's notes above the buttons are gone.
// Logic: useTodayLook.

import { router } from "expo-router";
import { useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { emptyCardMessage } from "@core/today/emptyCardMessage.js"; // TODAY-EMPTY #12
import { trendNoteOf } from "@core/today/trendNote.js";
import { getTodayDate } from "@core/utils/dates.js"; // TODAY-EMPTY #7

import { handOverOutfit, handOverOutfitToEdit } from "../outfits/outfitHandoff"; // EDIT-BUTTON
import { OutfitBackground } from "../outfits/OutfitBackground"; // CARD-BACKGROUND
import { backgroundById } from "../outfits/decorations"; // CARD-BACKGROUND
import { cardIconDisc, space } from "../../theme/soft";
import { IconButton } from "../soft/IconButton";
import { ThinIcons } from "../soft/ThinIcons"; // EDIT-BUTTON
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { OutfitCarousel } from "./OutfitCarousel";
import { middleCardStyle, outfitCardStyle } from "./outfitCardStyle";
import { OutfitDots } from "./OutfitDots";
import { OutfitImages } from "./OutfitImages";
import { TodayActions } from "./TodayActions";
import { TodayCardLayout } from "./TodayCardLayout";

const keyOf = (item) => item.matchId?._id ?? item._id;

export const OutfitPicker = ({
  today,
  worn = false,
  onCelebrate,
  onNotThisOutfit,
  // TODAY-ACTIONS (new): Switch's choice ("tags" | "collections"), and
  // whether it can be used now.
  onSwitch,
  canSwitch = true,
  // TODAY-EMPTY #12: today's weather band ("cold" | "mild" | "hot", or
  // null) - the empty card's weather words.
  weatherBand = null,
}) => {
  const { filteredOutfits } = today;
  const outfit = worn ? today.wornOutfit : today.selectedOutfit;
  const shoe = worn ? today.wornShoe : today.selectedShoe;
  // FEEDBACK-BUBBLE: the broken heart, measured when tapped so its bubble
  // can point at it.
  const heartRef = useRef(null);
  // The carousel's { next, prev }, for the dots.
  const carousel = useRef(null);

  // BUBBLE-HOST: hands over the heart itself (was its place in the
  // window, measured here).
  const notThisOutfit = () => onNotThisOutfit(heartRef);

  const openOutfit = () => {
    handOverOutfit(outfit.matchId, shoe);
    router.push({ pathname: "/outfit", params: { from: "today" } });
  };

  // EDIT-BUTTON: the pencil - its items and shoes on Build outfit
  // (?edit=1). Saving comes straight back here, and Today swaps in what
  // the edit became (index.jsx's focus check).
  const editOutfit = () => {
    handOverOutfitToEdit(outfit.matchId);
    router.push({ pathname: "/build-outfit", params: { edit: "1" } });
  };

  const wear = async () => {
    if (await today.markAsWornToday()) onCelebrate();
  };

  // The buttons with nothing to wear (an empty card) - Switch still works,
  // the way out of an empty tag or collection.
  const idleActions = <TodayActions canWear={false} canSwitch={canSwitch} onSwitch={onSwitch} />;

  const emptyCard = ({ title, text, button = null }) => (
    <View style={[middleCardStyle, styles.emptyCard]}>
      <EmptyState title={title} text={text}>
        {button}
      </EmptyState>
    </View>
  );

  const onEmptyCard = (card) => <TodayCardLayout actions={idleActions}>{card}</TodayCardLayout>;

  const collectionName = today.todayCollection?.name ?? null;
  const listHasEnd = Boolean(today.pickedTag || collectionName);
  const count = filteredOutfits.length;
  // Past the picked tag's or collection's last outfit: the "no more" card
  // in the carousel.
  const atEnd = !worn && !outfit && listHasEnd && count > 0;
  const noneLeft = collectionName
    ? `No more outfits in ${collectionName}`
    : `No more ${today.pickedTag?.toLowerCase()} outfits that fit today's weather`;

  if (!outfit && !atEnd) {
    // A picked tag or collection with no outfits at all: no button - Switch
    // is the way on.
    if (!worn && listHasEnd) {
      return onEmptyCard(
        emptyCard({
          title: collectionName
            ? `No outfits in ${collectionName} yet`
            : `No ${today.pickedTag?.toLowerCase()} outfits that fit today's weather`,
          text: collectionName ? "Add outfits to it from their page." : undefined,
        })
      );
    }

    // TODAY-EMPTY #12: Add a piece is the main (white) button and comes
    // first - the card's there to get more pieces in.
    const createButton = (
      <Button
        label="Create outfits"
        variant="secondary"
        onPress={() =>
          router.push({ pathname: "/plan-build", params: { date: getTodayDate(), from: "today" } })
        }
      />
    );
    const addButton = (
      <Button label="Add a piece" variant="solid" onPress={() => router.push("/item/add")} />
    );

    // No clothes at all (or, from an older server with no count, no
    // outfits at all): start them off.
    const firstPiece =
      today.clothesCount === 0 || (today.clothesCount == null && !today.hasOutfits);

    if (firstPiece) {
      return onEmptyCard(
        emptyCard({ ...emptyCardMessage({ kind: "firstPiece" }), button: addButton })
      );
    }

    // The words (shared/todayMessages.json "emptyCard", one a day): short
    // of pieces (under 10 clothes, or under 20 pieces - needsMorePieces),
    // "fewPieces"; otherwise nothing fits the weather, a title for today's
    // weather.
    const short = !today.canCreateOutfits || today.needsMorePieces;
    const message = emptyCardMessage(
      short ? { kind: "fewPieces" } : { kind: "weather", band: weatherBand }
    );

    return onEmptyCard(
      emptyCard({
        ...message,
        button: (
          <>
            {addButton}
            {createButton}
          </>
        ),
      })
    );
  }

  const outfitKey = atEnd ? "end" : keyOf(outfit);

  // One outfit's card - the current one and those either side alike, so
  // a card sliding into the middle is never rebuilt (its photos would
  // reload). The side cards take no taps (the carousel's), and show their
  // own shoes. `null`: the "no more" card past a picked list's end.
  const outfitCard = (item, isCurrent) => {
    if (!item) {
      return (
        <View style={[styles.card, styles.emptyCard]}>
          <EmptyState title={noneLeft} />
        </View>
      );
    }

    return (
      // A tap (not a swipe) opens the outfit to change its details.
      <Pressable
        onPress={openOutfit}
        disabled={!isCurrent}
        accessibilityRole="button"
        accessibilityLabel="Outfit"
        accessibilityHint="Opens the outfit"
        style={styles.card}
      >
        {/* CARD-BACKGROUND: the outfit's background fills the whole card. */}
        <OutfitBackground background={backgroundById(item.matchId?.background)} />

        {/* Shrinks to fit, so the page never scrolls. */}
        <OutfitImages
          match={item.matchId}
          footwear={isCurrent ? shoe : today.footwear.shoeFor(item)}
          fit
          imageStyle={styles.photo}
          showBackground={false} // CARD-BACKGROUND
        />

        {/* EDIT-BUTTON: the broken heart and the pencil under it, in the
            card's bottom right corner (the side cards' too, so nothing
            pops in as a card slides to the middle). Neither on the worn
            outfit. */}
        {worn ? null : (
          <View style={styles.cornerButtons}>
            {/* FEEDBACK-BUBBLE: wrapped so it can be measured - only the
                current card's. */}
            <View ref={isCurrent ? heartRef : undefined} collapsable={false}>
              <IconButton
                icon="heart-broken"
                iconSet={ThinIcons}
                label="Not this outfit"
                tone="soft"
                size="regular"
                style={styles.iconDisc} // CARD-ICON-DISC
                onPress={notThisOutfit}
              />
            </View>
            <IconButton
              icon="pencil"
              iconSet={ThinIcons}
              label="Edit outfit"
              tone="soft"
              size="regular"
              style={styles.iconDisc} // CARD-ICON-DISC
              onPress={editOutfit}
            />
          </View>
        )}
      </Pressable>
    );
  };

  // The outfits around the current one, two each side (the outer ones off
  // screen, so their photos have loaded before they slide in), as
  // useToday's goNext / goPrev reach them - wrapping round, or with a
  // picked tag or collection stopping at the ends (the "no more" card just
  // past the last).
  const canSwipe = !worn && today.canMove;
  const index = atEnd ? count : today.currentIndex;
  const around = (offset) => {
    if (offset === 0) return { offset, key: outfitKey, item: atEnd ? null : outfit };
    // Kept while worn, so the side cards fade away rather than vanish.
    if (!today.canMove) return null;

    const at = listHasEnd ? index + offset : (((index + offset) % count) + count) % count;
    const item = filteredOutfits[at];

    if (item) return { offset, key: keyOf(item), item };
    return listHasEnd && at === count ? { offset, key: "end", item: null } : null;
  };
  const carouselItems = [-2, -1, 0, 1, 2].map(around).filter(Boolean);

  // The outfit's trend for the Trends button - its own, else its shoe's
  // (one at most), with its picture.
  const outfitTrend = atEnd ? null : (trendNoteOf(outfit.trendNote) ?? today.shoeTrend(shoe));

  return (
    <TodayCardLayout
      dots={
        worn ? null : (
          <OutfitDots
            count={count}
            index={today.currentIndex}
            onNext={() => carousel.current?.next()}
            onPrev={() => carousel.current?.prev()}
          />
        )
      }
      actions={
        <TodayActions
          worn={worn}
          wearing={today.wearing}
          canWear={!atEnd}
          onWear={wear}
          onChangeOutfit={today.showOutfitPicker}
          canSwitch={canSwitch}
          onSwitch={onSwitch}
          trend={outfitTrend}
          trendKey={outfitKey}
        />
      }
    >
      <OutfitCarousel
        enabled={canSwipe}
        items={carouselItems}
        cardKey={outfitKey}
        onNext={today.goNext}
        onPrev={today.goPrev}
        renderCard={outfitCard}
        bleed={space.gutter}
        controlRef={carousel}
      />
    </TodayCardLayout>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    ...outfitCardStyle,
  },
  // An empty card's words in its middle.
  emptyCard: {
    justifyContent: "center",
  },
  // The photos have their backgrounds removed; no tile behind them.
  photo: {
    backgroundColor: "transparent",
  },
  // EDIT-BUTTON: the broken heart over the pencil in the card's bottom
  // right corner, above the card so a drag starting elsewhere still
  // swipes. CARD-ICON-DISC: less the circle's padding.
  cornerButtons: {
    position: "absolute",
    bottom: space.lg - cardIconDisc.padding,
    right: space.lg - cardIconDisc.padding,
    gap: space.xxs,
    alignItems: "center",
    zIndex: 2,
    elevation: 2,
  },
  // CARD-ICON-DISC: a white circle, no shadow, behind each icon.
  iconDisc: {
    backgroundColor: cardIconDisc.fill,
    borderRadius: cardIconDisc.radius,
    padding: cardIconDisc.padding,
  },
});
