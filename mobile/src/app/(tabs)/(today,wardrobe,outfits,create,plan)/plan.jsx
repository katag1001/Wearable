// The Plan tab (context/planning-feature.md), all on one page.
// Top panel, laid out like Today's: the picked day's weekday over its
// date on the left, its temperature over the season on the right
// (forecast within the week, an estimate after that), then the date strip
// (every plannable day, today first, a dot on planned ones - DateStrip)
// and, when planning, "Build your own | Generate". Everything under the
// day's line tucks up (TuckUpPanel's handle).
// The rest of the page, for the picked day - it never scrolls: its plan
// (PlannedOutfit - Change outfit / Change shoes / Remove plan), or Build
// your own (PlanBuilder, laid out as Build outfit with its pull-up
// panel) or Generate (PlanGenerator, the recommendations).
// Change shoes shows ShoeChooser over the page. Planning today puts
// the outfit straight on Today as worn (server/services/planService.js),
// so today never shows a plan. Logic: usePlanDates, useDayWeather,
// usePlanDay.

import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { useDayWeather } from "@core/hooks/useDayWeather.js";
import { usePlanDates } from "@core/hooks/usePlanDates.js";
import { usePlanDay } from "@core/hooks/usePlanDay.js";
import { dayAndMonth, weekdayName } from "@core/plan/calendar.js";
import { temperatureText } from "@core/plan/dayWeather.js";
import { fromPlanDate, getSeason } from "@core/utils/dates.js";

import {
  BubbleCelebration,
  BubbleLoader,
  panelPage,
  SoftNote,
  SoftScreen,
  TuckUpPanel,
  WeatherIcon,
} from "../../../components/soft";
import { showDialog } from "../../../components/soft/Dialog";
import { DateStrip } from "../../../components/plan/DateStrip";
import { PlanBuilder } from "../../../components/plan/PlanBuilder";
import { PlanGenerator } from "../../../components/plan/PlanGenerator";
import { PlannedOutfit } from "../../../components/plan/PlannedOutfit";
import { markPlanChanged } from "../../../components/plan/planChanged";
import { ShoeChooser } from "../../../components/today/ShoeChooser";
import { Button, SegmentedControl } from "../../../components/ui";
import { useLocation } from "../../../platform/useLocation";
import { space, type } from "../../../theme/soft";

const WAYS_TO_PLAN = [
  { key: "build", label: "Build your own" },
  { key: "generate", label: "Generate" },
];

export default function PlanScreen() {
  const dates = usePlanDates();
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
    weather: dayWeather.weather,
    onChange: (plan) => dates.setPlan(date, plan),
  });

  const [way, setWay] = useState("build");
  // Change outfit: the ways to plan, in place of the plan.
  const [changing, setChanging] = useState(false);
  // { footwear, outfit, startShoe, onChoose } while Change shoes is open.
  const [shoeChooser, setShoeChooser] = useState(null);
  const [celebrating, setCelebrating] = useState(false);
  // An outfit started in Build your own but not planned yet.
  const [unsaved, setUnsaved] = useState(false);

  // Does `action` - after asking first if it would throw away an outfit
  // that hasn't been planned (another day, Generate, Keep this outfit).
  // Leaving the tab keeps it, so that never asks.
  const leaveBuild = (action) => {
    if (!unsaved) {
      action();
      return;
    }

    showDialog(
      "Leave without saving?",
      "This outfit hasn't been added to the day yet, so it will be lost.",
      [
        { text: "Back", style: "cancel" },
        { text: "Leave without saving", style: "destructive", onPress: action },
      ]
    );
  };

  const selectDate = (next) => {
    if (next !== date) leaveBuild(() => dates.select(next));
  };

  const changeWay = (next) => {
    if (next !== way) leaveBuild(() => setWay(next));
  };

  // A new day shows its plan, if it has one (the way to plan stays).
  useEffect(() => {
    setChanging(false);
  }, [date]);

  // Back on the tab: plans may have changed elsewhere (a deleted outfit
  // drops its plans).
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      dates.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  // Fetches the new plan while the bubbles play.
  const planned = () => {
    markPlanChanged({ today: dates.isToday });
    setCelebrating(true);
    dates.reload();
  };

  // After the bubbles: the day shows its plan (today: it's on Today).
  const afterCelebration = () => {
    setCelebrating(false);
    setChanging(false);

    if (dates.isToday) {
      showDialog("Planned for today", "It's on Today now, marked as worn.");
    }
  };

  const confirmRemove = () =>
    showDialog("Remove plan", "Take this outfit off this day? The outfit stays in your outfits.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await day.remove();
        },
      },
    ]);

  const changePlanShoes = () =>
    setShoeChooser({
      footwear: day.footwear,
      outfit: day.plan.outfit,
      startShoe: day.plan.footwear,
      onChoose: day.changeShoe,
    });

  // The ways to plan show unless the day has a plan on show.
  const showWays = dates.loaded && (!day.plan || changing);

  const body = () => {
    // Only the very first time; after that every day is already known.
    if (!dates.loaded) return <BubbleLoader text="Loading your plans" />;

    if (day.plan && !changing) {
      return (
        <PlannedOutfit
          plan={day.plan}
          hasFootwear={day.footwear.hasFootwear}
          removing={day.saving}
          onChangeOutfit={() => setChanging(true)}
          onChangeShoes={changePlanShoes}
          onRemove={confirmRemove}
        />
      );
    }

    return way === "build" ? (
      <PlanBuilder date={date} onPlanned={planned} onUnsavedChange={setUnsaved} />
    ) : (
      <PlanGenerator
        date={date}
        dayWeather={dayWeather}
        onPlanned={planned}
        onChangeShoes={setShoeChooser}
      />
    );
  };

  return (
    <SoftScreen
      weather={dayWeather.weather}
      scroll={false}
      edges={[]}
      contentStyle={panelPage}
    >
      {/* The day and its weather stay; the dates and the ways to plan
          tuck up under them. */}
      <TuckUpPanel
        header={
        <View style={styles.header}>
          <View style={styles.column}>
            <Text style={styles.headline}>{weekdayName(date)}</Text>
            <Text style={styles.subline}>{dayAndMonth(date)}</Text>
          </View>

          {dayWeather.weather ? (
            <View style={[styles.column, styles.right]}>
              <View style={styles.temperature}>
                <WeatherIcon code={dayWeather.weather.code} />
                <Text style={styles.headline}>{temperatureText(dayWeather.weather)}</Text>
              </View>
              <Text style={styles.subline}>
                {dayWeather.weather.kind === "estimate" ? "Estimate · " : ""}
                {getSeason(fromPlanDate(date), dayWeather.latitude)}
              </Text>
            </View>
          ) : dayWeather.loading ? (
            <View style={[styles.column, styles.right, styles.waiting]}>
              <Text style={styles.subline}>Finding the weather</Text>
            </View>
          ) : null}
        </View>
        }
      >
        <DateStrip days={dates.days} selected={date} onSelect={selectDate} />

        {showWays ? (
          <SegmentedControl options={WAYS_TO_PLAN} value={way} onChange={changeWay} />
        ) : null}

        {showWays && changing ? (
          <Button
            label="Keep this outfit"
            variant="text"
            onPress={() => leaveBuild(() => setChanging(false))}
          />
        ) : null}
      </TuckUpPanel>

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

      {/* Over the page, not in place of it, so Generate keeps its place
          (and the shoe picked) underneath. */}
      {shoeChooser ? (
        <View style={styles.overlay}>
          <ShoeChooser
            footwear={shoeChooser.footwear}
            outfit={shoeChooser.outfit}
            startShoe={shoeChooser.startShoe}
            chooseLabel="Choose these"
            onChoose={shoeChooser.onChoose}
            onClose={() => setShoeChooser(null)}
          />
        </View>
      ) : null}
    </SoftScreen>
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
  subline: type.todaySubline,
  temperature: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  body: {
    flex: 1,
  },
  note: {
    paddingHorizontal: space.gutter,
    paddingTop: space.sm,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
    elevation: 10,
  },
});
