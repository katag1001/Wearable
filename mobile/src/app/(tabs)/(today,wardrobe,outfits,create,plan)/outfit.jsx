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
//
// OUTFIT-PANEL: laid out like an item's page (item/edit.jsx):
// - No header bar (was "Outfit"): just the back arrow in the top-left
//   corner, so the outfit runs up to the top of the page.
// - The panel has Planning | Details tabs (soft/PageTabs), Planning first.
//   Planning: Plan (not from Today) and the collections - the panel stops
//   part way. Details: the temperature slider, then Tights and Tags rows
//   with down arrows (OutfitDetails) - it can be pulled up fully.
// - Delete outfit at the bottom of either (not from Today), the
//   see-through red button with a trash icon (was a text button).

import { useCallback, useEffect, useRef, useState } from "react";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { deleteMatches } from "@core/api/matches.js";
import { getErrorMessage } from "@core/api/errors.js";
import { useMatchCard } from "@core/hooks/useMatchCard.js";
import { useOutfitPlans } from "@core/hooks/useOutfitPlans.js";
import { dayTitle } from "@core/plan/calendar.js";

import { colors } from "../../../theme/tokens";
import { iconSizes, space, type } from "../../../theme/soft";
import {
  Atmosphere,
  BackButton,
  FLOATING_BACK_CLEARANCE,
  PageTabs,
  PULL_UP_PEEK,
  PullUpPanel,
  PullUpScrollView,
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
import { Button, Message, SectionTitle, TextAction } from "../../../components/ui";
import { showDialog } from "../../../components/soft/Dialog";

// How much of the page the details panel covers part way up. Fully open,
// it reaches the back arrow (OUTFIT-PANEL: was the header).
// OUTFIT-PANEL: a little taller, for the tabs (was 0.42).
// PLAN-CHANGE: taller again, for the planned days - as the item page's
// (was 0.47).
const PART_WAY = 0.52;

// OUTFIT-PANEL: the room above the outfit, below the status bar.
const TOP_ROOM = space.sm;

// OUTFIT-PANEL: the panel's tabs - Planning first.
const TABS = [
  { key: "planning", label: "Planning" },
  { key: "details", label: "Details" },
];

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

  // OUTFIT-PANEL: the panel's tab - Details lets it open fully.
  const [tab, setTab] = useState("planning");
  const onDetails = tab === "details";

  // The page below the status bar (OUTFIT-PANEL: was below the header -
  // useHeaderSpace), the details panel's position and height, and the
  // outfit following it.
  const insets = useSafeAreaInsets();
  const headerSpace = insets.top + TOP_ROOM;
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
  // PLAN-CHANGE: `moveFrom` - a day it's planned for, to move it to
  // another (its Change); without, another day.
  const planOutfit = (moveFrom = null) => {
    handOverOutfitToPlan(match, moveFrom);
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
      {/* OUTFIT-PANEL: no header bar (was headerShown, title "Outfit"). */}
      <Stack.Screen options={{ headerShown: false }} />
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
        {/* OUTFIT-SIDE: three columns - the back arrow, the outfit, and
            the heart, broken heart and pencil down the right side, off the
            card, so they stay Today's size instead of shrinking with the
            outfit (they were on the card, its top right corner; the arrow
            was over the outfit's top left). */}
        <View style={styles.outfitArea}>
          {/* OUTFIT-PANEL: the way back, on its own (was the header's). */}
          <View style={styles.side}>
            <BackButton />
          </View>

          <View style={styles.fill} onLayout={follow.onLayout}>
            <Animated.View style={[styles.fill, follow.style]}>
              <OutfitImages match={match} footwear={handedOver.footwear} fit card />
            </Animated.View>
          </View>

          {/* OUTFIT-SIDE: at the bottom of the space left showing (was
              at the top of the column). */}
          <Animated.View style={[styles.side, styles.sideBottom, follow.bottomStyle]}>
            <OutfitHearts
              favourite={match.favourite}
              onFavourite={card.toggleFavourite}
              onMismatch={() => setMismatching(true)}
              onEdit={editItems}
              style={styles.sideIcons}
            />
          </Animated.View>
        </View>

        {pageHeight > 0 && (
          <PullUpPanel
            // OUTFIT-PANEL: fully open only on Details (was always).
            stops={onDetails ? [PULL_UP_PEEK, partWay, "full"] : [PULL_UP_PEEK, partWay]}
            initialStop={1}
            offset={panelOffset}
            onHeight={setPanelHeight}
            // OUTFIT-PANEL: fully open, below the back arrow (was pageHeight).
            style={{ height: pageHeight - FLOATING_BACK_CLEARANCE }}
            // Part way up, dragging the details moves the panel, so it
            // opens fully from anywhere on it; fully open, they scroll.
            dragContent
          >
            <PullUpScrollView
              style={styles.fill}
              contentContainerStyle={styles.details}
              // OUTFIT-PANEL: only Details scrolls (Planning stays part way).
              scrollEnabled={onDetails}
              keyboardShouldPersistTaps="handled"
            >
              <PageTabs options={TABS} value={tab} onChange={setTab} />

              {onDetails ? (
                <OutfitDetails card={card} />
              ) : (
                // PLAN-SPACING: a smaller gap between Plan and the
                // collections than the panel's (md), making up for the
                // room now under the Collections title.
                <View style={styles.planningTab}>
                  {/* No planning from Today. (OUTFIT-PANEL: was on top of
                      the details.) */}
                  {/* PLAN-CHANGE: the days it's planned for, each with Change
                      (another day instead), then Plan for one more. (Was
                      just Plan, reading "Planned for Fri 12 Dec +1".) */}
                  {fromToday ? null : (
                    <View style={styles.planning}>
                      {plans.dates.length > 0 ? (
                        <View>
                          <SectionTitle title="Planned for" field />
                          {plans.dates.map((date) => (
                            <View key={date} style={styles.plannedDay}>
                              <Text style={styles.plannedDayText}>{dayTitle(date)}</Text>
                              <TextAction
                                label="Change"
                                accessibilityLabel={`Change ${dayTitle(date)}`}
                                onPress={() => planOutfit(date)}
                              />
                            </View>
                          ))}
                        </View>
                      ) : null}

                      <View style={styles.planRow}>
                        <PlanButton
                          label={plans.dates.length > 0 ? "Plan another day" : "Plan"}
                          planned={false}
                          onPress={() => planOutfit()}
                        />
                      </View>
                    </View>
                  )}

                  <OutfitCollections
                    match={match}
                    onChange={(collections) => {
                      changeMatch({ collections });
                      markOutfitsChanged();
                    }}
                  />
                </View>
              )}

              <Message text={error} />

              {!fromToday && (
                <Button
                  label="Delete outfit"
                  // OUTFIT-PANEL: as the item page's Delete (was variant "text").
                  variant="danger"
                  icon="trash-2"
                  iconPosition="start"
                  compact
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
    // OUTFIT-SIDE: the arrow, the outfit and the icons side by side.
    flexDirection: "row",
    gap: space.xs,
    marginHorizontal: space.gutter,
    // OUTFIT-PANEL: the room's in TOP_ROOM now (was marginTop space.xs).
    marginBottom: PULL_UP_PEEK + space.sm,
  },
  // PLAN-SPACING (new).
  planningTab: {
    gap: space.xs,
  },
  // PLAN-CHANGE (new): the planned days, then Plan.
  planning: {
    gap: space.sm,
  },
  plannedDay: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
    paddingVertical: space.xs,
  },
  plannedDayText: {
    ...type.menuLabel,
    flex: 1,
  },
  // OUTFIT-PANEL (new): Plan on the left of the Planning tab.
  planRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
  },
  // Fills the panel's visible part, so Delete outfit can sit at its bottom.
  details: {
    flexGrow: 1,
    paddingHorizontal: space.gutter,
    paddingBottom: space.lg,
    // OUTFIT-PANEL: roomier, as the item page's panel (was gap space.sm, no
    // paddingTop).
    gap: space.md,
    paddingTop: space.xs,
  },
  // At the bottom of the panel, however short the details above it are.
  delete: {
    marginTop: "auto",
  },
  // The heart, with the broken heart straight underneath it.
  // OUTFIT-SIDE: the columns either side of the outfit, as wide as an
  // icon (was cornerIcons - absolute in the card's top right).
  side: {
    width: iconSizes.regular,
    paddingTop: space.xxs,
  },
  // OUTFIT-SIDE: the icons' column, its icons at its bottom.
  sideBottom: {
    justifyContent: "flex-end",
    paddingTop: 0,
    paddingBottom: space.xxs,
  },
  // OUTFIT-SIDE: spaced as Today's broken heart and pencil (was space.xs).
  sideIcons: {
    gap: space.md,
  },
  plan: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  planLabel: type.textAction,
});
