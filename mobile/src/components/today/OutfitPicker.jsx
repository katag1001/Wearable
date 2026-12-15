// Today's outfit: the sorted outfits one at a time, each with its shoes,
// swiped like cards (next rejects the one being left). Tapping the outfit
// opens it full screen to change its details. The heart wears the outfit and its shoes today
// (playing onCelebrate), the broken heart opens "not this outfit"
// (onNotThisOutfit({ x, y, width, height }) - its place in the window, for
// FeedbackBubble to point at), and the
// pencil under it edits the outfit - its items and shoes - on Build outfit
// (EDIT-BUTTON: replaced the shoe button, Change shoes).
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
// TODAY-EMPTY #7: every "no outfit" case is a card in the outfit's place
// (see onEmptyCard below), with the weather notice on it and "Create
// outfits" / "Add a piece".
//
// The tights and trend notes sit in a banner along the top of the outfit
// card (NoteBanner), sliding with it; each note's X hides it for this
// outfit.
// Logic: useTodayLook.

import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { router } from "expo-router";
import { useRef, useState } from "react"; // FEEDBACK-BUBBLE: useRef
import { Pressable, StyleSheet, View } from "react-native";

import { getTodayDate } from "@core/utils/dates.js"; // TODAY-EMPTY #7
import { emptyCardMessage } from "@core/today/emptyCardMessage.js"; // TODAY-EMPTY #12

import { handOverOutfit, handOverOutfitToEdit } from "../outfits/outfitHandoff"; // EDIT-BUTTON
import { cardIconDisc, radii, space } from "../../theme/soft"; // CARD-ICON-DISC: cardIconDisc; SQUARE-WEAR: radii
import { IconButton } from "../soft/IconButton";
import { ThinIcons } from "../soft/ThinIcons"; // EDIT-BUTTON
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { NoteBanner } from "./NoteBanner";
import { NOTE_ICONS_ON_CARD, NOTES_IN_TOP_PANEL } from "./notesPlacement"; // TOP-NOTES
import { NoteIcons } from "./NoteIcons"; // NOTE-ICONS
import { buildOutfitNotes } from "./outfitNotes"; // TOP-NOTES
import { OutfitDots } from "./OutfitDots";
import { OutfitImages } from "./OutfitImages";
import { OutfitBackground } from "../outfits/OutfitBackground"; // CARD-BACKGROUND
import { backgroundById } from "../outfits/decorations"; // CARD-BACKGROUND
import { OutfitStack, outfitCardStyle } from "./OutfitStack";
import { SwipeDeck } from "./SwipeDeck";

export const OutfitPicker = ({
  today,
  worn = false,
  onCelebrate,
  // EDIT-BUTTON: onChangeShoes removed (the shoe button's).
  onNotThisOutfit,
  // LOOK-LOG #4 (new): the page's own notes (location and weather errors,
  // the weather notice, the rebuild note), shown in the caption with the
  // outfit's - or under whatever stands in for the outfit.
  pageNotes = [],
  // TODAY-EMPTY #12 (new): today's weather band ("cold" | "mild" | "hot",
  // or null) - the empty card's weather words.
  weatherBand = null,
}) => {
  const { filteredOutfits } = today;
  const outfit = worn ? today.wornOutfit : today.selectedOutfit;
  const shoe = worn ? today.wornShoe : today.selectedShoe;
  // The notes hidden with their X (by key - each outfit's own).
  const [dismissed, setDismissed] = useState(() => new Set());
  // FEEDBACK-BUBBLE (new): the broken heart, measured when tapped so its
  // bubble can point at it.
  const heartRef = useRef(null);

  const notThisOutfit = () => {
    const heart = heartRef.current;

    if (!heart) return;
    heart.measureInWindow((x, y, width, height) => onNotThisOutfit({ x, y, width, height }));
  };

  const openOutfit = () => {
    // With the stars picked here, which the outfit screen saves.
    handOverOutfit(outfit.matchId, shoe);
    router.push({ pathname: "/outfit", params: { from: "today" } });
  };

  // EDIT-BUTTON (new): the pencil - its items and shoes on Build outfit
  // (?edit=1), as the outfit screen's pencil. Saving comes straight back
  // here, and Today swaps in what the edit became (index.jsx's focus check).
  const editOutfit = () => {
    handOverOutfitToEdit(outfit.matchId);
    router.push({ pathname: "/build-outfit", params: { edit: "1" } });
  };

  const wear = async () => {
    if (await today.markAsWornToday()) {
      onCelebrate();
    }
  };

  // TODAY-EMPTY #7: with no outfit on show, an empty card stands in for it
  // (the outfit card, with nothing stacked behind it): what's wrong on it
  // and, for today's own list, one button - "Create outfits" (10+
  // clothes: Plan's Build your own for today, which wears it) or "Add a
  // piece". The page's notes sit under it, less any now on the card.
  // Was "No outfits saved for today" etc. straight on the page - the old
  // code is kept, commented out, after this block.
  const onEmptyCard = (content, notes = pageNotes) => (
    <View style={styles.picker}>
      <OutfitStack stacked={false}>{content}</OutfitStack>
      {/* TOP-NOTES: in the top panel instead, while NOTES_IN_TOP_PANEL. */}
      {notes.length && !NOTES_IN_TOP_PANEL ? <NoteBanner notes={notes} /> : null}
    </View>
  );

  const emptyCard = ({ title, text, button = null }) => (
    <View style={styles.card}>
      <EmptyState title={title} text={text}>
        {button}
      </EmptyState>
    </View>
  );

  // Past the picked tag's or collection's last outfit, or it has none.
  const collectionName = today.todayCollection?.name ?? null;

  if (!outfit && !worn && (today.pickedTag || collectionName)) {
    const tagWords = today.pickedTag?.toLowerCase();
    const noneLeft = collectionName
      ? `No more outfits in ${collectionName}`
      : `No more ${tagWords} outfits that fit today's weather`;

    // On the card, no button - picking another tag is the way on.
    if (!filteredOutfits.length) {
      return onEmptyCard(
        emptyCard({
          title: collectionName
            ? `No outfits in ${collectionName} yet`
            : `No ${tagWords} outfits that fit today's weather`,
          text: collectionName ? "Add outfits to it from their page." : undefined,
        })
      );
    }

    // Still swipeable, so swiping back reaches the last outfit.
    return onEmptyCard(
      <SwipeDeck
        enabled={today.canMove}
        onNext={today.goNext}
        onPrev={today.goPrev}
        noun="outfit"
        fill
      >
        {emptyCard({ title: noneLeft })}
      </SwipeDeck>
    );
  }

  if (!outfit) {
    // TODAY-EMPTY #8: the two buttons as their own pieces, so a wardrobe
    // that's short of pieces can have both (see `button` below). Was one
    // `button`: Create outfits with 10+ clothes, else Add a piece.
    // TODAY-EMPTY #12: Add a piece is the main (white) button and comes
    // first - the card's there to get more pieces in. Was Create outfits
    // solid and first, Add a piece secondary.
    const createButton = (
      <Button
        label="Create outfits"
        variant="secondary"
        onPress={() =>
          router.push({
            pathname: "/plan-build",
            params: { date: getTodayDate(), from: "today" },
          })
        }
      />
    );
    const addButton = (
      <Button
        label="Add a piece"
        variant="solid"
        onPress={() => router.push("/item/add")}
      />
    );

    // The weather notice is never under the card as well (the card says
    // it its own way).
    const notesUnder = pageNotes.filter((note) => note.key !== "weather-notice");

    // No clothes at all (or, from an older server with no count, no
    // outfits at all): start them off.
    const firstPiece =
      today.clothesCount === 0 || (today.clothesCount == null && !today.hasOutfits);

    if (firstPiece) {
      return onEmptyCard(
        emptyCard({ ...emptyCardMessage({ kind: "firstPiece" }), button: addButton }),
        notesUnder
      );
    }

    // TODAY-EMPTY #12: every card with clothes has both buttons, Add a
    // piece first. The words (shared/todayMessages.json "emptyCard", one a
    // day): short of pieces (under 10 clothes, or under 20 pieces -
    // needsMorePieces), "fewPieces"; otherwise nothing fits the weather, a
    // title for today's weather. Was: "Your wardrobe needs a few more
    // pieces" or the weather notice / "Nothing in your wardrobe suits
    // today's weather yet", with #9's line under it, and just Create
    // outfits when there were enough pieces.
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
      }),
      notesUnder
    );
  }

  // TODAY-EMPTY #12: #8 and #9's version of the buttons and words:
  //   const createButton = (
  //     <Button
  //       label="Create outfits"
  //       variant="solid"
  //       onPress={() =>
  //         router.push({
  //           pathname: "/plan-build",
  //           params: { date: getTodayDate(), from: "today" },
  //         })
  //       }
  //     />
  //   );
  //   const addButton = (
  //     <Button
  //       label="Add a piece"
  //       variant="secondary"
  //       onPress={() => router.push("/item/add")}
  //     />
  //   );
  //
  //   // No clothes at all (or, from an older server with no count, no
  //   // outfits at all): start them off.
  //   const firstPiece =
  //     today.clothesCount === 0 || (today.clothesCount == null && !today.hasOutfits);
  //
  //   if (firstPiece) {
  //     return onEmptyCard(
  //       emptyCard({ title: "Add your first piece to get started", button: addButton })
  //     );
  //   }
  //
  //   // TODAY-EMPTY #8: some pieces but not enough (under 10 clothes, or
  //   // under 20 pieces - needsMorePieces): both, Create outfits first.
  //   // Enough: just Create outfits.
  //   const short = !today.canCreateOutfits || today.needsMorePieces;
  //   // TODAY-EMPTY #9 (new): the line under the title, saying what the
  //   // buttons do - both, or just Create outfits.
  //   const buttonsText = short
  //     ? "Create an outfit from what you have, or add more pieces so we can put outfits together for you"
  //     : "Create an outfit from your wardrobe to wear today";
  //   const button =
  //     short ? (
  //       <>
  //         {createButton}
  //         {addButton}
  //       </>
  //     ) : (
  //       createButton
  //     );
  //
  //   // Under 20 pieces and nothing for today: more pieces, not the weather
  //   // notice (useToday's needsMorePieces).
  //   if (today.needsMorePieces) {
  //     return onEmptyCard(
  //       emptyCard({
  //         title: "Your wardrobe needs a few more pieces",
  //         // TODAY-EMPTY #9: was "Add more clothes so we can put together
  //         // outfits for days like today".
  //         text: buttonsText,
  //         button,
  //       })
  //     );
  //   }
  //
  //   // The weather notice ("Your wardrobe needs some winter warmers...") on
  //   // the card, not under it too.
  //   const notice = today.weatherNoticeText;
  //
  //   return onEmptyCard(
  //     emptyCard({
  //       title: notice ?? "Nothing in your wardrobe suits today's weather yet",
  //       text: buttonsText, // TODAY-EMPTY #9 (new)
  //       button,
  //     }),
  //     pageNotes.filter((note) => note.key !== "weather-notice")
  //   );
  // }
  //

  // TODAY-EMPTY #7: the old version, before the empty card:
  // // LOOK-LOG #4: with no outfit on show, the page's notes still sit at the
  // // bottom, under what's shown instead.
  // const withPageNotes = (content) =>
  //   pageNotes.length ? (
  //     <View style={styles.picker}>
  //       <View style={styles.deck}>{content}</View>
  //       <NoteBanner notes={pageNotes} />
  //     </View>
  //   ) : (
  //     content
  //   );
  //
  // // Past the picked tag's or collection's last outfit, or it has none.
  // const collectionName = today.todayCollection?.name ?? null;
  //
  // if (!outfit && !worn && (today.pickedTag || collectionName)) {
  //   const tagWords = today.pickedTag?.toLowerCase();
  //   const noneLeft = collectionName
  //     ? `No more outfits in ${collectionName}`
  //     : `No more ${tagWords} outfits that fit today's weather`;
  //
  //   if (!filteredOutfits.length) {
  //     return withPageNotes(
  //       <EmptyState
  //         bubble={false}
  //         title={
  //           collectionName
  //             ? `No outfits in ${collectionName} yet`
  //             : `No ${tagWords} outfits that fit today's weather`
  //         }
  //         text={collectionName ? "Add outfits to it from their page." : undefined}
  //       />
  //     );
  //   }
  //
  //   // Still a card, so swiping back reaches the last outfit.
  //   return withPageNotes(
  //     <View style={styles.deck}>
  //       <SwipeDeck
  //         enabled={today.canMove}
  //         onNext={today.goNext}
  //         onPrev={today.goPrev}
  //         noun="outfit"
  //         fill
  //       >
  //         <EmptyState bubble={false} title={noneLeft} />
  //       </SwipeDeck>
  //     </View>
  //   );
  // }
  //
  // if (!outfit) {
  //   const addPiece = (
  //     <Button
  //       label="Add a piece"
  //       variant="secondary"
  //       onPress={() => router.push("/item/add")}
  //     />
  //   );
  //
  //   // No outfits at all yet: start them off with a first piece.
  //   if (!today.hasOutfits) {
  //     return withPageNotes(
  //       <EmptyState
  //         bubble={false}
  //         title="No outfits saved for today"
  //         text="Add your first piece to get started"
  //       >
  //         {addPiece}
  //       </EmptyState>
  //     );
  //   }
  //
  //   // Under 20 pieces and nothing for today: more pieces, not the weather
  //   // notice (useToday's needsMorePieces).
  //   if (today.needsMorePieces) {
  //     return withPageNotes(
  //       <EmptyState
  //         bubble={false}
  //         title="Your wardrobe needs a few more pieces"
  //         text="Add more clothes so we can put together outfits for days like today"
  //       >
  //         {addPiece}
  //       </EmptyState>
  //     );
  //   }
  //
  //   return withPageNotes(<EmptyState bubble={false} title="No outfits saved for today" />);
  // }
  //

  const outfitKey = outfit.matchId?._id ?? outfit._id;

  // TOP-NOTES: the list is built in outfitNotes.js now (shared with the
  // top panel's TopNoteLine) - the same notes, in the same order.
  const notes = buildOutfitNotes({ today, outfit, shoe, worn, pageNotes, dismissed });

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
            {/* CARD-BACKGROUND: the outfit's background fills the whole
                card, edge to edge (was only behind the outfit's canvas,
                inside the card's padding). */}
            <OutfitBackground background={backgroundById(outfit.matchId?.background)} />

            {/* Shrinks to fit, so the page never scrolls. */}
            <OutfitImages
              match={outfit.matchId}
              footwear={shoe}
              fit
              imageStyle={styles.photo}
              showBackground={false} // CARD-BACKGROUND
            />

            {/* NOTE-ICONS (new): the outfit's own tips as icons in the
                card's top left (the broken heart has the right). */}
            {NOTE_ICONS_ON_CARD ? (
              <NoteIcons
                key={outfitKey}
                // The page's own notes too, unless they're in the top panel.
                notes={NOTES_IN_TOP_PANEL ? notes.filter((note) => !note.fixed) : notes}
                style={styles.noteIcons}
              />
            ) : null}

            {/* LOOK-LOG #5: on the card, so it goes with the card when it's
                swiped (was over the deck, outside it).
                EDIT-BUTTON: the broken heart and the pencil under it, in the
                card's bottom right corner, small and soft (was the broken
                heart alone, top right, tone "main", regular size). Neither
                on the worn outfit. */}
            {worn ? null : (
              <View style={styles.cornerButtons}>
                {/* FEEDBACK-BUBBLE: wrapped so it can be measured. */}
                <View ref={heartRef} collapsable={false}>
                <IconButton
                  icon="heart-broken"
                  iconSet={ThinIcons} // EDIT-BUTTON: thin line (was MaterialCommunityIcons "heart-broken-outline")
                  label="Not this outfit"
                  tone="soft"
                  size="regular" // EDIT-BUTTON: was "small"
                  style={styles.iconDisc} // CARD-ICON-DISC
                  // FEEDBACK-BUBBLE: was onPress={onNotThisOutfit} (no position).
                  onPress={notThisOutfit}
                />
                </View>
                <IconButton
                  icon="pencil"
                  iconSet={ThinIcons} // EDIT-BUTTON: thin line (was MaterialCommunityIcons "pencil-outline")
                  label="Edit outfit"
                  tone="soft"
                  size="regular" // EDIT-BUTTON: was "small"
                  style={styles.iconDisc} // CARD-ICON-DISC
                  onPress={editOutfit}
                />
              </View>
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

      {/* TOP-NOTES: in the top panel instead, while NOTES_IN_TOP_PANEL. */}
      {/* NOTE-ICONS: nor while they're icons on the card. */}
      {notes.length && !NOTES_IN_TOP_PANEL && !NOTE_ICONS_ON_CARD ? (
        <NoteBanner key={outfitKey} notes={notes} onDismiss={dismiss} />
      ) : null}

      {/* EDIT-BUTTON: the shoe button (Change shoes, shown with any shoes
          in the wardrobe, worn or not) is gone - the pencil on the card
          edits the whole outfit, shoes included. */}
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
    borderRadius: radii.button, // SQUARE-WEAR: squared corners (was the pill, radii.pill)
  },
  // NOTE-ICONS (new): the tip icons in the card's top left, above the
  // photos like the broken heart.
  noteIcons: {
    position: "absolute",
    top: space.xs,
    left: space.xs,
    zIndex: 2,
    elevation: 2,
  },
  // EDIT-BUTTON: the broken heart over the pencil in the card's bottom
  // right corner, above the card so a drag starting elsewhere still
  // swipes. Was `notThis` (LOOK-LOG #3): the broken heart alone, top right
  // (top / right space.xs).
  cornerButtons: {
    position: "absolute",
    // CARD-ICON-DISC: less the circle's padding, so the icons stay where
    // they were (was space.lg / space.lg / gap space.md).
    bottom: space.lg - cardIconDisc.padding, // EDIT-BUTTON: was space.sm
    right: space.lg - cardIconDisc.padding, // EDIT-BUTTON: was space.sm
    gap: space.xxs,
    alignItems: "center",
    zIndex: 2,
    elevation: 2,
  },
  // CARD-ICON-DISC (new): a white circle, no shadow, behind each icon.
  iconDisc: {
    backgroundColor: cardIconDisc.fill,
    borderRadius: cardIconDisc.radius,
    padding: cardIconDisc.padding,
  },
});
