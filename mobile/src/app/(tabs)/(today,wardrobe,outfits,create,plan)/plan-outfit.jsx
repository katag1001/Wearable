// Plan, from the outfit screen (its Plan button): planning that outfit for
// a day. First the Plan tab's date strip (a dot on planned days) over the
// outfit - tapping a day plans it there. A day that already has another
// outfit asks first ("Change it to this one?"); a day already planned
// with this outfit just shows it. Once planned, the page becomes the Plan
// tab's own (PlanDays) on that day, with the bubbles. No shoes are picked
// here (the plan has none). Planning today puts the outfit straight on
// Today as worn (server/services/planService.js), so Today reloads.
// The outfit is handed over by the outfit screen (outfitHandoff); with
// nothing handed over it just goes back.
// Logic: usePlanDates, usePlanPick.

import { useEffect, useState } from "react";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { usePlanDates } from "@core/hooks/usePlanDates.js";
import { usePlanPick } from "@core/hooks/usePlanPick.js";
import { dayTitle } from "@core/plan/calendar.js";

import { takeOutfitToPlan } from "../../../components/outfits/outfitHandoff";
import { DateStrip } from "../../../components/plan/DateStrip";
import { markPlanChanged } from "../../../components/plan/planChanged";
import { PlanDays } from "../../../components/plan/PlanDays";
import {
  BackButton,
  BottomPanel,
  BubbleLoader,
  panelPage,
  SoftNote,
  SoftScreen,
  TopPanel,
} from "../../../components/soft";
import { showDialog } from "../../../components/soft/Dialog";
import { OutfitImages } from "../../../components/today/OutfitImages";
import { space, type } from "../../../theme/soft";

// The back arrow and title, at the top of either step's top panel.
const TitleBar = ({ title }) => (
  <View style={styles.bar}>
    <BackButton />
    <Text style={styles.title} numberOfLines={1}>
      {title}
    </Text>
  </View>
);

export default function PlanOutfitScreen() {
  const [match] = useState(takeOutfitToPlan);
  const dates = usePlanDates();
  const planPick = usePlanPick({ date: dates.today });
  // Once planned (or picked a day it's already on): the Plan tab's page.
  const [planned, setPlanned] = useState(null);

  // Opened without an outfit (e.g. after a reload) - nothing to plan.
  useEffect(() => {
    if (!match) router.back();
  }, [match]);

  if (!match) return null;

  const plan = async (date) => {
    if (!(await planPick.pick(match, date))) return;

    // Shown straight away; the reload catches the rest.
    dates.setPlan(date, { date, outfit: { matchId: match }, footwear: null });
    dates.select(date);
    dates.reload();
    // Today itself was worn straight away - Today fetches its list again.
    markPlanChanged({ today: date === dates.today });
    setPlanned({ date, celebrate: true });
  };

  const pickDay = (date) => {
    if (planPick.planning) return;

    const existing = dates.planOn(date);
    const existingId = existing?.outfit?.matchId?._id;

    if (existingId && String(existingId) === String(match._id)) {
      dates.select(date);
      setPlanned({ date, celebrate: false });
      return;
    }

    if (!existing) {
      plan(date);
      return;
    }

    showDialog(
      "Day already planned",
      `${dayTitle(date)} already has an outfit planned. Change it to this one?`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Change", onPress: () => plan(date) },
      ]
    );
  };

  if (planned) {
    return (
      <PlanDays
        dates={dates}
        top={<TitleBar title="Plan" />}
        celebrate={planned.celebrate}
      />
    );
  }

  return (
    <SoftScreen scroll={false} edges={[]} contentStyle={panelPage}>
      <TopPanel>
        <TitleBar title="Plan this outfit" />
        <Text style={styles.hint}>Pick a day for this outfit</Text>
        <DateStrip days={dates.days} selected={null} onSelect={pickDay} />
      </TopPanel>

      {dates.error || planPick.error ? (
        <View style={styles.note}>
          <SoftNote text={planPick.error ?? dates.error} />
        </View>
      ) : null}

      <BottomPanel>
        <View style={styles.outfit}>
          {/* OUTFIT-CARD #7: on its card (was `fit` alone). */}
          <OutfitImages match={match} fit card />
        </View>
      </BottomPanel>

      {/* While the day is saved. */}
      {planPick.planning ? (
        <View style={styles.saving} pointerEvents="auto">
          <BubbleLoader text="Planning this outfit" />
        </View>
      ) : null}
    </SoftScreen>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  title: {
    ...type.menuTitle,
    flex: 1,
  },
  hint: type.todaySubline,
  note: {
    paddingHorizontal: space.gutter,
  },
  outfit: {
    flex: 1,
  },
  saving: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    elevation: 10,
  },
});
