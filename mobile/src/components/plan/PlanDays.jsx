// The Plan tab's page (context/planning-feature.md), shared by the tab
// itself and the outfit screen's Plan (plan-outfit.jsx).
// Top milk panel: `top` if given (plan-outfit's back arrow and title), the
// picked day's date and weather, laid out like Today's (PlanDayHeader),
// then the date strip (every plannable day, today first, a dot on planned
// ones - DateStrip).
// The rest, for the picked day: its outfit (PlannedOutfit - Change /
// Remove plan), or - nothing planned, or Change - the three ways to plan it
// in the middle: Build your own (plan-build.jsx), Generate
// (plan-generate.jsx) and Search (plan-search.jsx). Coming back from planning reloads the plans and
// plays the bubbles. Planning today puts the outfit straight on Today as
// worn (server/services/planService.js); the plan stays, so today shows
// it like any other day.
// `dates` is usePlanDates. `celebrate`: play the bubbles once it opens
// (plan-outfit, just planned).
// Logic: usePlanDates, useDayWeather, usePlanDay.

import { useCallback, useEffect, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { StyleSheet, View } from "react-native";

import { useDayWeather } from "@core/hooks/useDayWeather.js";
import { usePlanDay } from "@core/hooks/usePlanDay.js";

import {
  BottomPanel,
  BubbleCelebration,
  BubbleLoader,
  panelPage,
  SoftNote,
  SoftScreen,
  TopPanel,
} from "../soft";
import { showDialog } from "../soft/Dialog";
import { Button, ListRow } from "../ui";
import { useLocation } from "../../platform/useLocation";
import { choiceTints, space } from "../../theme/soft";
import { DateStrip } from "./DateStrip";
import { PlanDayHeader } from "./PlanDayHeader";
import { PlannedOutfit } from "./PlannedOutfit";
import { takePlannedDate } from "./planChanged";

export const PlanDays = ({ dates, top = null, celebrate = false }) => {
  const date = dates.selected;
  const location = useLocation();
  const dayWeather = useDayWeather({
    date,
    latitude: location.latitude,
    longitude: location.longitude,
  });
  const day = usePlanDay({
    date,
    plan: dates.plan,
    onChange: (plan) => dates.setPlan(date, plan),
  });

  // Change: the ways to plan, in place of the outfit.
  const [changing, setChanging] = useState(false);
  // The day just planned on Build your own / Generate, while the bubbles play.
  const [celebrating, setCelebrating] = useState(celebrate ? date : null);

  // A new day shows its outfit, if it has one.
  useEffect(() => {
    setChanging(false);
  }, [date]);

  // Back on the page: plans may have changed (just planned, or a deleted
  // outfit dropped its plans).
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      const planned = takePlannedDate();

      if (planned) {
        setChanging(false);
        setCelebrating(planned);
      }

      if (firstFocus.current) {
        firstFocus.current = false;
        if (!planned) return;
      }

      dates.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  // After the bubbles: the day shows its outfit.
  const afterCelebration = () => setCelebrating(null);

  const confirmRemove = () =>
    showDialog("Remove plan", "Take this outfit off this day? The outfit stays in your outfits.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: day.remove },
    ]);

  const body = () => {
    // Only the very first time; after that every day is already known.
    if (!dates.loaded) return <BubbleLoader text="Loading your plans" />;

    if (day.plan && !changing) {
      // On its own milk panel, like the outfit on Today.
      return (
        <BottomPanel>
          <PlannedOutfit
            plan={day.plan}
            removing={day.saving}
            onChange={() => setChanging(true)}
            onRemove={confirmRemove}
          />
        </BottomPanel>
      );
    }

    // The three ways to plan, in the middle of the page.
    return (
      <View style={styles.ways}>
        <View style={styles.choices}>
          <ListRow
            label="Build your own"
            text="From your wardrobe"
            tint={choiceTints.buildOwnOutfit}
            onPress={() => router.push({ pathname: "/plan-build", params: { date } })}
          />
          <ListRow
            label="Generate"
            text="For the day's weather"
            tint={choiceTints.recommendOutfits}
            onPress={() => router.push({ pathname: "/plan-generate", params: { date } })}
          />
          <ListRow
            label="Search"
            text="From your outfits"
            tint={choiceTints.searchOutfits}
            onPress={() => router.push({ pathname: "/plan-search", params: { date } })}
          />
        </View>

        {changing ? (
          <Button label="Keep this outfit" variant="text" onPress={() => setChanging(false)} />
        ) : null}
      </View>
    );
  };

  return (
    <SoftScreen weather={dayWeather.weather} scroll={false} edges={[]} contentStyle={panelPage}>
      <TopPanel>
        {top}
        <PlanDayHeader date={date} dayWeather={dayWeather} />
        <DateStrip days={dates.days} selected={date} onSelect={dates.select} />
      </TopPanel>

      {/* The rest of the page: the day's outfit, never scrolling. */}
      <View style={styles.body}>
        {dates.error || day.error || dayWeather.error ? (
          <View style={styles.note}>
            <SoftNote text={dates.error ?? day.error ?? dayWeather.error} />
          </View>
        ) : null}
        {body()}
      </View>

      {celebrating ? <BubbleCelebration onDone={afterCelebration} /> : null}
    </SoftScreen>
  );
};

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
  note: {
    paddingHorizontal: space.gutter,
    paddingTop: space.sm,
  },
  ways: {
    flex: 1,
    justifyContent: "center",
    gap: space.md,
    paddingHorizontal: space.gutter,
  },
  choices: {
    gap: space.sm,
  },
});
