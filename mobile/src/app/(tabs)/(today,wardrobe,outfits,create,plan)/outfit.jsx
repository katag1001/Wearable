// One outfit, full screen: its photos (with a heart to favourite it and a
// broken heart - "Dislike this outfit" or mark two of its items as a
// mismatch, OutfitMismatch) filling the page, and its temperature range
// and tags to edit on a pull-up panel (as on Build outfit): it opens part
// way up, drags down to see the outfit on its own, or up to see every
// field. The outfit shrinks and moves up as the panel rises to part way
// (useOutfitFollowsPanel). Changes save themselves as they're made
// (useAutoSaveOutfit). Plan sits at the top of the panel (not from Today):
// it opens plan-outfit.jsx to put the outfit on a day, and reads "Planned
// for Fri 12 Dec" once it's planned (useOutfitPlans). Under the tags, its
// collections (OutfitCollections - context/collections.md), also from
// Today. Opened
// from the Outfits list, or by tapping the outfit on Today (?from=today).
// ?mismatch=1 opens straight on the broken heart, and closing it goes back
// rather than to the outfit.
//
// The outfit is handed over by the opener (outfitHandoff); every change is
// handed back (markOutfitEdited) so Today can show it, and the Outfits
// list refreshes (markOutfitsChanged). From Today, wearing and deleting
// stay on Today's own buttons (they wear the shoes too), and there's no
// Plan. Logic: useMatchCard (shared with the web's expanded card).
//
// The pencil under the broken heart edits its items and shoes on Build
// outfit (?edit=1), which starts with them picked - and arranges it by
// hand (move, resize, layer; backgrounds, stickers, text). Coming back from a
// saved edit, the screen switches to the outfit the edit became
// (server/services/outfitEditService.js - it can be another outfit).

import { useCallback, useEffect, useRef, useState } from "react";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Animated, StyleSheet, Text, View } from "react-native";

import { deleteMatches } from "@core/api/matches.js";
import { getErrorMessage } from "@core/api/errors.js";
import { useMatchCard } from "@core/hooks/useMatchCard.js";
import { useOutfitPlans } from "@core/hooks/useOutfitPlans.js";

import { colors } from "../../../theme/tokens";
import { space, type } from "../../../theme/soft";
import {
  Atmosphere,
  PULL_UP_PEEK,
  PullUpPanel,
  PullUpScrollView,
  useHeaderSpace,
} from "../../../components/soft";
import { OutfitCollections } from "../../../components/collections/OutfitCollections";
import { OutfitDetails } from "../../../components/outfits/OutfitDetails";
import { OutfitHearts } from "../../../components/outfits/OutfitHearts";
import { OutfitMismatch } from "../../../components/outfits/OutfitMismatch";
import {
  useAutoSaveOutfit,
} from "../../../components/outfits/useAutoSaveOutfit";
import {
  handOverOutfitToEdit,
  handOverOutfitToPlan,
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

// "Plan" (or "Planned for Fri 12 Dec") with a round calendar button on
// its right, Today's own button in the small size: it lights up once the
// outfit is planned for a day.
const PlanButton = ({ label, planned, onPress }) => (
  <View style={styles.plan}>
    <Text style={styles.planLabel}>{label}</Text>
    <ActionButton
      icon={planned ? "calendar-check" : "calendar-blank-outline"}
      iconSet={MaterialCommunityIcons}
      label={label}
      onPress={onPress}
      active={planned}
      small
    />
  </View>
);

export default function OutfitScreen() {
  const { from, mismatch } = useLocalSearchParams();
  // The outfit on show ({ match, footwear }), and how many saved
  // edits have switched it - each starts the screen afresh.
  const [shown, setShown] = useState(() => ({ handedOver: takeOutfit(), edits: 0 }));

  useFocusEffect(
    useCallback(() => {
      const result = takeOutfitEditResult();

      if (result) {
        setShown((prev) => ({
          handedOver: { match: result.match, footwear: result.shoe },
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
  // The broken heart, in place of the screen while open.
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
    card: true, // OUTFIT-CARD #5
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

  useAutoSaveOutfit({ card, onSaved: changeMatch });

  // The days it's planned for - read again on coming back from Plan.
  const plans = useOutfitPlans(fromToday ? null : match?._id);
  const plansFocused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (plansFocused.current) plans.reload();
      plansFocused.current = true;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  // Opened without an outfit (e.g. after a reload) - nothing to show.
  useEffect(() => {
    if (!match) {
      router.back();
      return;
    }

    card.startEditing();
    // Once, for the outfit this screen opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!match) return null;

  // Plan: the outfit on a day of the Plan tab's calendar.
  const planOutfit = () => {
    handOverOutfitToPlan(match);
    router.push("/plan-outfit");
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

  // A dislike or mismatch saved: the outfits deleted (a dislike, this one;
  // a mismatch, those with the pair - this one too, unless it's a
  // favourite or user-built) - Today and the Outfits list are told.
  const handleRemoved = (deletedMatchIds) => {
    markOutfitsRemoved(deletedMatchIds);
    markOutfitsChanged();
    router.back();
  };

  // The pencil: its items and shoes on Build outfit.
  const editItems = () => {
    handOverOutfitToEdit(match);
    router.push({ pathname: "/build-outfit", params: { edit: "1" } });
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
          onRemoved={handleRemoved}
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

        {/* The outfit, laid out to the panel's tucked-away top.
            OUTFIT-CARD #6: on its card (as on the Outfits tab), the hearts
            in the card's top right corner, over the outfit - they move
            and shrink with it. Were in the outfit space's corner, after
            the Animated.View, and the outfit had no card. */}
        <View style={styles.outfitArea}>
          <View style={styles.fill} onLayout={follow.onLayout}>
            <Animated.View style={[styles.fill, follow.style]}>
              <OutfitImages match={match} footwear={handedOver.footwear} fit card>
                <OutfitHearts
                  favourite={match.favourite}
                  onFavourite={card.toggleFavourite}
                  onMismatch={() => setMismatching(true)}
                  onEdit={editItems}
                  style={styles.cornerIcons}
                />
              </OutfitImages>
            </Animated.View>
          </View>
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
                card={card}
                top={
                  // No planning from Today.
                  fromToday ? null : (
                    <PlanButton
                      label={plans.label}
                      planned={plans.dates.length > 0}
                      onPress={planOutfit}
                    />
                  )
                }
              />

              <OutfitCollections
                match={match}
                onChange={(collections) => {
                  changeMatch({ collections });
                  markOutfitsChanged();
                }}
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
  plan: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  planLabel: type.textAction,
});
