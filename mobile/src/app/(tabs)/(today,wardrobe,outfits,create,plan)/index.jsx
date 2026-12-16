// Today tab: "Hey <name>" with the profile button, the day and weather,
// then today's outfit filling the rest of the page - swipe to pick one with
// its shoes (OutfitPicker). Wearing it leaves the page as it is - only the
// buttons change, to Change outfit - with bubbles rising over it. The broken
// heart opens FeedbackBubble over the page (FEEDBACK-BUBBLE - was
// OutfitFeedback in place of the page); its Mismatch shows OutfitFeedback's
// Mismatch page in place of the page (the outfits stay loaded behind it). The pencil edits the outfit on Build outfit (EDIT-BUTTON:
// replaced Change shoes, which showed ShoeChooser in place of the page).
// TODAY-ACTIONS: the Switch button under the cards (Tag or Collection)
// slides up TagPicker to pick another tag for today (today only) - or a
// collection (context/collections.md); the header's "[tag] outfit" line
// just says which (the collection's name while it's a collection's) - it
// was the way in, tapped. Drawn in the soft look
// (context/visual-language.md), the atmosphere tinted by the weather.
// The page is two tabs: the greeting, day and weather on one pulled down
// from the top, everything else on one pulled up from the bottom, with a
// strip of the weather-tinted atmosphere showing between them.
// Logic: useWeather, useTodayLook - both shared with the web
// homepage. While the app tour runs (src/tour) the outfit is its sample
// outfit. Today's notes sit in a fixed two-line room just under the top
// panel (TopNoteLine), notes or none, so the cards never change size.

import { useCallback, useEffect, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { useTodayLook } from "@core/hooks/useTodayLook.js";
import { useWeather } from "@core/hooks/useWeather.js";
import { getTodayDayOfWeek } from "@core/utils/dates.js";

import { useSession } from "../../../auth/SessionProvider";
import {
  takeEditedOutfits,
  takeOutfitEditResult, // EDIT-BUTTON
  takeRemovedOutfits,
  takeReplacedOutfits,
} from "../../../components/outfits/outfitHandoff";
import { takePlanChanged, takeTodayCelebrate } from "../../../components/plan/planChanged";
import { weatherBandOf } from "@core/today/emptyCardMessage.js"; // TODAY-EMPTY #12
import {
  // LOOK-LOG #3: BottomPanel no longer used here.
  BubbleCelebration,
  // TODAY-LOADING: BubbleLoader no longer used here (LoadingStack has it).
  PageHeader,
  panelPage,
  SoftNote,
  SoftScreen,
  TopPanel,
  WeatherIcon,
} from "../../../components/soft";
import { FeedbackBubble } from "../../../components/today/FeedbackBubble"; // FEEDBACK-BUBBLE
import { BubbleHost } from "../../../components/soft/BubbleHost"; // BUBBLE-HOST
import { OutfitFeedback } from "../../../components/today/OutfitFeedback";
import { LoadingStack } from "../../../components/today/LoadingStack"; // TODAY-LOADING
import { OutfitPicker } from "../../../components/today/OutfitPicker";
import { buildOutfitNotes, emptyCardNotes } from "../../../components/today/outfitNotes";
import { TopNoteLine } from "../../../components/today/TopNoteLine";
// EDIT-BUTTON: ShoeChooser no longer used here.
import { TagPicker } from "../../../components/today/TagPicker";
import { askForDailyOutfitReminders } from "../../../notifications/dailyOutfitReminder";
import { useOutfitRebuild } from "../../../outfitRebuild/OutfitRebuildProvider";
import { useLocation } from "../../../platform/useLocation";
import { space, type } from "../../../theme/soft";
import { showDialog } from "../../../components/soft/Dialog";
import { SampleOutfit } from "../../../tour/SampleOutfit";
import { useTour } from "../../../tour/TourProvider";

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);



export default function TodayScreen() {
  const { firstName } = useSession();
  const location = useLocation();
  const weather = useWeather({
    latitude: location.latitude,
    longitude: location.longitude,
    locationUnavailable: Boolean(location.error),
  });
  const today = useTodayLook({ todayReady: weather.ready, tagFilter: false });
  const tour = useTour();

  // Once the location question is answered (the first visit, at the end
  // of setup), the notifications one - asked only if never answered
  // (src/notifications/dailyOutfitReminder.js).
  const locationAnswered = location.latitude !== null || Boolean(location.error);

  useEffect(() => {
    if (locationAnswered) askForDailyOutfitReminders();
  }, [locationAnswered]);

  // Over the whole page while true.
  const [celebrating, setCelebrating] = useState(false);
  // EDIT-BUTTON: choosingShoes (Change shoes open) removed.
  // FEEDBACK-BUBBLE: now only the Mismatch page (was the whole broken
  // heart page).
  const [givingFeedback, setGivingFeedback] = useState(false);
  // FEEDBACK-BUBBLE (new): the broken heart's position while its bubble is
  // open, or null.
  const [feedbackAnchor, setFeedbackAnchor] = useState(null);
  // TODAY-ACTIONS: the kind TagPicker is open on ("tags" | "collections" -
  // Switch's choice), or null while it's shut. Was pickingTag (true/false).
  const [switchKind, setSwitchKind] = useState(null);
  // TOP-NOTES: the notes hidden with their X (by key - each outfit's own).
  const [dismissedNotes, setDismissedNotes] = useState(() => new Set());

  // Read by the focus check below, which is made once.
  const weatherReady = useRef(weather.ready);
  weatherReady.current = weather.ready;

  // Coming back from the outfit screen: show its changes.
  useFocusEffect(
    useCallback(() => {
      const edited = takeEditedOutfits();

      Object.entries(edited).forEach(([matchId, fields]) =>
        today.updateMatch(matchId, fields)
      );

      // An outfit's items edited there: what it became takes its place
      // (before the removals - the edit may have deleted it).
      takeReplacedOutfits().forEach(({ fromId, match, onList }) =>
        today.replaceOutfit(fromId, match, onList)
      );
      // EDIT-BUTTON: edited from Today's own pencil, the result meant for
      // the outfit screen is dropped (the swap above shows it), so an
      // outfit screen opened later doesn't switch to it.
      takeOutfitEditResult();

      const removed = takeRemovedOutfits();

      if (removed.length) today.dropOutfits(removed);

      // Today itself was planned on the Plan tab: the server has worn it,
      // so fetch the list (and the worn outfit) again.
      // (Before today's first load, that load picks it up anyway.)
      if (takePlanChanged("today") && weatherReady.current) today.reload();
      // TODAY-EMPTY #5: built and worn from the empty card: the bubbles.
      if (takeTodayCelebrate()) setCelebrating(true);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  // Today's list built again after a preference change: show the new one.
  // LOOK-LOG #4: `updating` added (was just rebuiltCount) - the rebuild
  // note now sits in pageNotes rather than OutfitRebuildNote.
  const { rebuiltCount, updating } = useOutfitRebuild();
  const seenRebuilds = useRef(rebuiltCount);

  useEffect(() => {
    if (rebuiltCount === seenRebuilds.current) return;

    seenRebuilds.current = rebuiltCount;
    if (weather.ready) today.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rebuiltCount]);

  // Errors from wearing and the broken heart. Marking worn has the bubble
  // celebration instead of an alert.
  useEffect(() => {
    if (today.notice?.kind === "worn") {
      today.clearNotice();
    } else if (today.notice) {
      showDialog(today.notice.title, today.notice.message, [
        { text: "OK", onPress: today.clearNotice },
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today.notice]);

  const showingWorn =
    !today.loading &&
    !today.checkingToday &&
    !today.message &&
    Boolean(today.wornToday) &&
    !today.showSelector;

  // LOOK-LOG #4 (new): the page's own notes - location and weather errors, the "few outfits fit
  // the weather" notice (shared/todayMessages.json - only while swiping,
  // not on the outfit worn today) and "Updating your outfits…". No cross:
  // they go when they're no longer true.
  const pageNotes = [
    location.error ? { key: "location", kind: "error", text: location.error } : null,
    weather.error ? { key: "weather-error", kind: "error", text: weather.error } : null,
    !showingWorn && today.weatherNoticeText
      ? { key: "weather-notice", kind: "info", text: today.weatherNoticeText }
      : null,
    updating ? { key: "rebuild", kind: "info", text: "Updating your outfits…" } : null,
  ]
    .filter(Boolean)
    .map((note) => ({ ...note, fixed: true }));

  const outfitSection = () => {
    if (tour?.running) {
      return <SampleOutfit />;
    }

    if (!weather.ready && today.loading) {
      // TODAY-LOADING: the empty card stack with the bubble on it (was BubbleLoader on the page).
      return weather.error ? null : <LoadingStack text="Loading outfits" />;
    }

    if (today.changingTag) {
      return <LoadingStack text="Finding your outfits" />; // TODAY-LOADING: was BubbleLoader
    }

    if (today.loading || today.checkingToday) {
      return <LoadingStack text="Preparing today's outfits" />; // TODAY-LOADING: was BubbleLoader
    }

    if (today.message) {
      return <SoftNote text={today.message} />;
    }

    // The same picker either way, so wearing the outfit changes nothing on
    // screen but the buttons (and the bubbles fly over it).
    return (
      <OutfitPicker
        today={today}
        worn={showingWorn}
        onCelebrate={() => setCelebrating(true)}
        // FEEDBACK-BUBBLE: was () => setGivingFeedback(true).
        onNotThisOutfit={setFeedbackAnchor}
        // TODAY-ACTIONS: Switch - needs today's weather (a new tag can mean
        // building today's list again).
        onSwitch={setSwitchKind}
        canSwitch={Boolean(weather.weather) && !today.changingTag}
        // TODAY-EMPTY #12: for the empty card's weather words.
        weatherBand={weatherBandOf(weather.weather)}
      />
    );
  };

  if (givingFeedback) {
    // FEEDBACK-BUBBLE: straight onto Mismatch (was the choices first).
    return (
      <OutfitFeedback
        today={today}
        startStep="mismatch"
        onClose={() => setGivingFeedback(false)}
      />
    );
  }

  // EDIT-BUTTON: Change shoes (ShoeChooser in place of the page, saving
  // the worn outfit's shoes straight away) removed.

  // One label: the collection's name if today's list is one's, else the
  // tag.
  const tag = today.todayCollection
    ? today.todayCollection.name
    : today.todayTag
      ? `${capitalise(today.todayTag)} outfit`
      : "Today";

  const section = outfitSection();

  // TOP-NOTES: the notes for the room under the top panel - the outfit on
  // show's (with the page's own), else the page's own. Cleared with their
  // X, the page's own too (for as long as Today is open; they come back
  // next time the app starts).
  const shownOutfit = showingWorn ? today.wornOutfit : today.selectedOutfit;
  const notes = (
    section?.type !== OutfitPicker
      ? pageNotes
      : shownOutfit
        ? buildOutfitNotes({
            outfit: shownOutfit,
            worn: showingWorn,
            pageNotes,
            dismissed: dismissedNotes,
          })
        : emptyCardNotes({ today, worn: showingWorn, pageNotes })
  ).filter((note) => !dismissedNotes.has(note.key));
  const dismissNote = (key) => setDismissedNotes((last) => new Set(last).add(key));

  // BUBBLE-HOST: the page's own layer for the bubbles pointing at things
  // on it (Switch, Trends, the broken heart) - they were Modals.
  return (
    <BubbleHost>
    <SoftScreen
      // LOOK-LOG #13: no weather, so the atmosphere matches Wardrobe's
      // (was weather={weather.weather}, which leaned it cold or warm).
      // Fixed to the screen (no scrolling) - the outfit photos shrink to
      // fit it.
      scroll={false}
      // The top tab runs up under the status bar, so the page handles the
      // safe area and gutter itself.
      edges={[]}
      contentStyle={panelPage}
      // LOOK-LOG #13: the atmosphere is back behind the cards, as on
      // Wardrobe - `plain` (#3, a white page) taken off.
    >
      {/* The top tab, pulled down from the top of the screen. */}
      {/* LOOK-LOG #9: the glow (#7, `glow`) taken off again. */}
      <TopPanel>
        {/* The greeting, with the way to the profile menu on the right. */}
        <PageHeader
          title={firstName ? `Hey ${firstName}` : "Hello"}
          icon="user"
          iconLabel="Profile"
          onIconPress={() => router.push("/profile")}
        />

        {/* Two matching columns: weekday over tag on the left, temperature
            over season on the right, line for line. */}
        <View style={styles.header}>
          <View style={styles.column}>
            <Text style={styles.headline}>{capitalise(getTodayDayOfWeek())}</Text>
            {/* TODAY-ACTIONS: just says which - Switch changes it (was
                tapped here, and the tour's "tag" step). */}
            <Text style={styles.subline}>{tag}</Text>
          </View>

          {weather.weather ? (
            <View style={[styles.column, styles.right]}>
              <View style={styles.temperature}>
                <WeatherIcon code={weather.weather.code} /* LOOK-LOG #8: rainbow taken off */ />
                <Text style={styles.headline}>
                  {weather.weather.min}° – {weather.weather.max}°
                </Text>
              </View>
              <Text style={styles.subline}>
                {weather.isFallback ? "Last known · " : ""}
                {weather.season}
              </Text>
            </View>
          ) : !weather.error && !location.error ? (
            <View style={[styles.column, styles.right, styles.waiting]}>
              <Text style={styles.subline}>Finding the weather</Text>
            </View>
          ) : null}
        </View>

      </TopPanel>

      {/* LOOK-LOG #3: the outfit straight on the white page - this was the
          bottom milk panel, <BottomPanel>, pulled up to meet the top one. */}
      <View style={styles.body}>
        {/* CAROUSEL: today's notes in their fixed room on the page, just
            under the top panel. */}
        <TopNoteLine notes={notes} onDismiss={dismissNote} />

        <View style={styles.outfit}>{section}</View>
      </View>

      <TagPicker
        visible={Boolean(switchKind)}
        startKind={switchKind}
        todayTag={today.todayTag}
        todayCollection={today.todayCollection}
        onPick={(tagName) => today.pickTag(tagName, weather.weather)}
        onPickCollection={(collection) => today.pickCollection(collection, weather.weather)}
        onClose={() => setSwitchKind(null)}
      />

      {/* FEEDBACK-BUBBLE (new): the broken heart's choices. */}
      {feedbackAnchor ? (
        <FeedbackBubble
          today={today}
          anchorRef={feedbackAnchor}
          onClose={() => setFeedbackAnchor(null)}
          onMismatch={() => {
            setFeedbackAnchor(null);
            setGivingFeedback(true);
          }}
        />
      ) : null}

      {celebrating ? (
        <BubbleCelebration onDone={() => setCelebrating(false)} />
      ) : null}
    </SoftScreen>
    </BubbleHost>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: space.sm,
  },
  column: {
    gap: space.xxs,
    flexShrink: 1,
  },
  right: {
    alignItems: "flex-end",
  },
  // Level with the season line when there's no temperature yet.
  waiting: {
    justifyContent: "flex-end",
  },
  headline: type.todayHeadline,
  // The tag and season: the same light Inter as the line above, smaller,
  // in spaced capitals.
  subline: type.todaySubline,
  temperature: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  outfit: {
    flex: 1,
  },
  // LOOK-LOG #3 (new): BottomPanel's spacing without its milk, corners or
  // shadow.
  body: {
    flex: 1,
    paddingHorizontal: space.gutter,
    paddingTop: space.sm,
    // TodayCardLayout's PAGE_BOTTOM counts on this (its spaces under the
    // Wear button) - change both together.
    paddingBottom: space.md,
    gap: space.sm,
  },
});
