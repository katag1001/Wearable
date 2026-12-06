// One outfit, full screen: its photos (with a heart to favourite it and a
// broken heart to mark two of its items as a mismatch) filling the page,
// and its star rating, temperature range and tags to edit on a pull-up
// panel (as on Build outfit): it opens part way up, drags down to see the
// outfit on its own, or up to see every field. The outfit shrinks and
// moves up as the panel rises to part way (useOutfitFollowsPanel).
// Changes save themselves as they're made (useAutoSaveOutfit) - asking
// first when a 1-2 star rating would delete the outfit. "Wear today" sits
// on the stars' line. Saving 1-2 stars
// can delete it (server/services/matchRatingService.js). Opened from the Outfits
// list, or by tapping the outfit on Today (?from=today). ?mismatch=1 opens
// straight on the broken heart's item picker (an outfit card's broken
// heart), and closing it goes back rather than to the outfit.
//
// The outfit is handed over by the opener (outfitHandoff); every change is
// handed back (markOutfitEdited) so Today can show it, and the Outfits
// list refreshes (markOutfitsChanged). From Today, wearing and deleting
// stay on Today's own buttons (they wear the shoes too), so only Save
// shows here. Logic: useMatchCard (shared with the web's expanded card).
//
// The arrange icon under the pencil moves, resizes and layers its pieces
// by hand (arrange-outfit.jsx); coming back, it switches to the saved
// arrangement the same way.
//
// The pencil under the broken heart edits its items and shoes on Build
// outfit (?edit=1), which starts with them picked. Coming back from a
// saved edit, the screen switches to the outfit the edit became
// (server/services/outfitEditService.js - it can be another outfit).

import { useCallback, useEffect, useRef, useState } from "react";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Animated, StyleSheet, Text, View } from "react-native";

import { deleteMatches } from "@core/api/matches.js";
import { getErrorMessage } from "@core/api/errors.js";
import { useMatchCard } from "@core/hooks/useMatchCard.js";
import { ratingDeletesOutfit } from "@core/matches/rating.js";

import { colors } from "../../../theme/tokens";
import { space, type } from "../../../theme/soft";
import {
  Atmosphere,
  PULL_UP_PEEK,
  PullUpPanel,
  PullUpScrollView,
  useHeaderSpace,
} from "../../../components/soft";
import { OutfitDetails } from "../../../components/outfits/OutfitDetails";
import { OutfitHearts } from "../../../components/outfits/OutfitHearts";
import { OutfitMismatch } from "../../../components/outfits/OutfitMismatch";
import {
  useAutoSaveOutfit,
} from "../../../components/outfits/useAutoSaveOutfit";
import {
  handOverOutfitToArrange,
  handOverOutfitToEdit,
  markOutfitEdited,
  markOutfitsRemoved,
  takeOutfit,
  takeOutfitEditResult,
} from "../../../components/outfits/outfitHandoff";
import { markOutfitsChanged } from "../../../components/outfits/outfitsChanged";
import { ActionButton } from "../../../components/today/ActionButton";
import { OutfitImages } from "../../../components/today/OutfitImages";
import {
  useOutfitFollowsPanel,
} from "../../../components/today/useOutfitFollowsPanel";
import { Button, Message } from "../../../components/ui";
import { showDialog } from "../../../components/soft/Dialog";

// How much of the page the details panel covers part way up. Fully open,
// it reaches the header.
const PART_WAY = 0.42;

// "Wear today" with Today's own heart button on its right (the small
// size): it lights up blush, as on Today, once the outfit is worn today
// ("Worn today").
const MarkWorn = ({ worn, loading, onPress }) => (
  <View style={styles.markWorn}>
    <Text style={styles.markWornLabel}>{worn ? "Worn today" : "Wear today"}</Text>
    <ActionButton
      icon={worn ? "heart" : "heart-outline"}
      iconSet={MaterialCommunityIcons}
      label={worn ? "Worn today" : "Wear today"}
      onPress={onPress}
      loading={loading}
      active={worn}
      disabled={worn}
      small
    />
  </View>
);

export default function OutfitScreen() {
  const { from, mismatch } = useLocalSearchParams();
  // The outfit on show ({ match, footwear, rating }), and how many saved
  // edits have switched it - each starts the screen afresh.
  const [shown, setShown] = useState(() => ({ handedOver: takeOutfit(), edits: 0 }));

  useFocusEffect(
    useCallback(() => {
      const result = takeOutfitEditResult();

      if (result) {
        setShown((prev) => ({
          handedOver: { match: result.match, footwear: result.shoe, rating: null },
          edits: prev.edits + 1,
        }));
      }
    }, [])
  );

  return (
    <OutfitView
      key={shown.edits}
      handedOver={shown.handedOver}
      fromToday={from === "today"}
      // Only as first opened - not after an edit.
      openedForMismatch={mismatch === "1" && shown.edits === 0}
    />
  );
}

function OutfitView({ handedOver, fromToday, openedForMismatch }) {
  const [match, setMatch] = useState(handedOver?.match ?? null);
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(false);
  // The broken heart's item picker, in place of the screen while open.
  const [mismatching, setMismatching] = useState(openedForMismatch);

  // The page below the header, the details panel's position and height,
  // and the outfit following it.
  const headerSpace = useHeaderSpace();
  const [pageHeight, setPageHeight] = useState(0);
  const panelOffset = useRef(new Animated.Value(0)).current;
  const [panelHeight, setPanelHeight] = useState(0);
  const partWay = Math.round(pageHeight * PART_WAY);
  const follow = useOutfitFollowsPanel({
    match: match ?? {},
    footwear: handedOver?.footwear,
    panelOffset,
    panelHeight,
    openVisible: partWay,
  });

  // This screen's copy; the changes are handed back to Today too.
  const changeMatch = (fields) => {
    setMatch((prev) => ({ ...prev, ...fields }));
    markOutfitEdited(match._id, fields);
  };

  const card = useMatchCard({
    match: match ?? {},
    onChanged: markOutfitsChanged,
    onFavouriteToggle: (_, fields) => {
      changeMatch(fields);
      markOutfitsChanged();
    },
    onError: setError,
  });

  useAutoSaveOutfit({
    card,
    onSaved: changeMatch,
    onDeleted: ({ leaving }) => {
      markOutfitsRemoved([match._id]);
      markOutfitsChanged();
      if (!leaving) router.back();
    },
  });

  // Opened without an outfit (e.g. after a reload) - nothing to show.
  useEffect(() => {
    if (!match) {
      router.back();
      return;
    }

    // From Today, with any stars picked there.
    card.startEditing(
      handedOver.rating != null ? { rating: handedOver.rating } : undefined
    );
    // Once, for the outfit this screen opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!match) return null;

  // 1-2 stars deletes most outfits: ask before that's saved.
  const rate = (rating) => {
    if (!ratingDeletesOutfit(match, rating)) {
      card.setRating(rating);
      return;
    }

    showDialog(
      "Remove this outfit?",
      "Rating it 1 or 2 stars removes it from your outfits.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => card.setRating(rating),
        },
      ]
    );
  };

  const handleMarkWorn = async () => {
    if (await card.markWorn()) {
      changeMatch({ lastWornDate: new Date().toISOString() });
    }
  };

  const deleteOutfit = async () => {
    setDeleting(true);

    try {
      await deleteMatches([match._id]);
      markOutfitsChanged();
      router.back();
    } catch (err) {
      setDeleting(false);
      setError(getErrorMessage(err, "Failed to delete outfit"));
    }
  };

  // Saved: the outfits with the pair are gone (this one too, unless it's a
  // favourite or user-built) - Today and the Outfits list are told.
  const handleMismatched = (deletedMatchIds) => {
    markOutfitsRemoved(deletedMatchIds);
    markOutfitsChanged();
    router.back();
  };

  // The pencil: its items and shoes on Build outfit.
  const editItems = () => {
    handOverOutfitToEdit(match);
    router.push({ pathname: "/build-outfit", params: { edit: "1" } });
  };

  // Arranging it by hand, with the shoes on show.
  const arrange = () => {
    handOverOutfitToArrange(match, handedOver.footwear ?? null);
    router.push("/arrange-outfit");
  };

  const confirmDelete = () =>
    showDialog("Delete outfit", "Are you sure you want to delete this outfit?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: deleteOutfit },
    ]);

  if (mismatching) {
    return (
      <>
        {/* A panel page with its own back arrow and title. */}
        <Stack.Screen options={{ headerShown: false }} />
        <OutfitMismatch
          match={match}
          onClose={() =>
            openedForMismatch ? router.back() : setMismatching(false)
          }
          onMismatched={handleMismatched}
        />
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: "Outfit" }} />
      <View
        style={[styles.screen, { paddingTop: headerSpace }]}
        onLayout={(event) =>
          setPageHeight(event.nativeEvent.layout.height - headerSpace)
        }
      >
        <Atmosphere />

        {/* The outfit, laid out to the panel's tucked-away top. */}
        <View style={styles.outfitArea}>
          <View style={styles.fill} onLayout={follow.onLayout}>
            <Animated.View style={[styles.fill, follow.style]}>
              <OutfitImages match={match} footwear={handedOver.footwear} fit />
            </Animated.View>
          </View>

          <OutfitHearts
            favourite={match.favourite}
            onFavourite={card.toggleFavourite}
            onMismatch={() => setMismatching(true)}
            onEdit={editItems}
            onArrange={arrange}
            style={styles.cornerIcons}
          />
        </View>

        {pageHeight > 0 && (
          <PullUpPanel
            stops={[PULL_UP_PEEK, partWay, "full"]}
            initialStop={1}
            offset={panelOffset}
            onHeight={setPanelHeight}
            style={{ height: pageHeight }}
            // Part way up, dragging the details moves the panel, so it
            // opens fully from anywhere on it; fully open, they scroll.
            dragContent
          >
            <PullUpScrollView
              style={styles.fill}
              contentContainerStyle={styles.details}
            >
              <OutfitDetails
                card={{ ...card, setRating: rate }}
                ratingAside={
                  // From Today, wearing stays on Today's own heart.
                  fromToday ? null : (
                    <MarkWorn
                      worn={card.wornToday}
                      loading={card.markingWorn}
                      onPress={handleMarkWorn}
                    />
                  )
                }
              />

              <Message text={error} />

              {!fromToday && (
                <Button
                  label="Delete outfit"
                  variant="text"
                  onPress={confirmDelete}
                  loading={deleting}
                  style={styles.delete}
                />
              )}
            </PullUpScrollView>
          </PullUpPanel>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.pageBackground,
  },
  fill: {
    flex: 1,
  },
  // Always laid out to the panel's tucked-away top (just the peek below).
  outfitArea: {
    flex: 1,
    marginHorizontal: space.gutter,
    marginTop: space.xs,
    marginBottom: PULL_UP_PEEK + space.sm,
  },
  // Fills the panel's visible part, so Delete outfit can sit at its bottom.
  details: {
    flexGrow: 1,
    paddingHorizontal: space.gutter,
    paddingBottom: space.lg,
    gap: space.sm,
  },
  // At the bottom of the panel, however short the details above it are.
  delete: {
    marginTop: "auto",
  },
  // The heart, with the broken heart straight underneath it.
  cornerIcons: {
    position: "absolute",
    top: space.xxs,
    right: space.xxs,
  },
  markWorn: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  markWornLabel: type.textAction,
});
