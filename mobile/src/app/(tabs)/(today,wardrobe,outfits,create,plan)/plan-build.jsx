// Build your own, from the Plan tab (?date=YYYY-MM-DD) - works exactly as
// Build outfit, with the same body. Top milk panel: the back arrow, the
// title and the +, then the day's date and weather. The rest is the outfit
// being built (arranged by hand) and the pull-up panel of groups, Shoes
// (one pair), search and clothes (components/outfits/OutfitBuilder, shared
// with Build outfit). The + makes the outfit (or uses the one
// already built from these clothes), favourites it and plans it for the
// day with the shoes, then goes back to the Plan tab, which plays the
// bubbles. Going back with an outfit started asks first ("Leave without
// saving?"). Logic: useCreateMatch, useDayWeather.
// TODAY-EMPTY #6: ?from=today (Today's empty card's "Create outfits", with
// today's date): the same, then back to Today, which shows the outfit as
// worn today (planning today wears it - server planService) and plays the
// bubbles.

import { useEffect, useRef } from "react";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import { StyleSheet, View } from "react-native";

import { useCreateMatch } from "@core/hooks/useCreateMatch.js";
import { useDayWeather } from "@core/hooks/useDayWeather.js";
import { getTodayDate } from "@core/utils/dates.js";

import { space } from "../../../theme/soft";
import { panelPage, SoftScreen } from "../../../components/soft";
import { showDialog } from "../../../components/soft/Dialog";
import { markOutfitsChanged } from "../../../components/outfits/outfitsChanged";
import { OutfitBuilder } from "../../../components/outfits/OutfitBuilder";
import { markPlanChanged } from "../../../components/plan/planChanged";
import { PlanScreenTop } from "../../../components/plan/PlanScreenTop";
import { useLocation } from "../../../platform/useLocation";

export default function PlanBuildScreen() {
  const { date, from } = useLocalSearchParams();
  const navigation = useNavigation();
  const location = useLocation();
  const dayWeather = useDayWeather({
    date,
    latitude: location.latitude,
    longitude: location.longitude,
  });
  const builder = useCreateMatch({ planDate: date });
  const { result } = builder;

  const empty = builder.selectedItems.length === 0;
  const started = !empty || builder.selectedShoes.length > 0;

  // Read by the back check, which is set up once.
  const startedRef = useRef(started);
  startedRef.current = started;
  const saved = useRef(false);

  // Planned: back to the Plan tab (it plays the bubbles). Failed: say why.
  useEffect(() => {
    if (!result) return;

    if (result.ok) {
      markOutfitsChanged();
      // TODAY-EMPTY #6: celebrate on Today when opened from there.
      markPlanChanged({
        date,
        today: date === getTodayDate(),
        celebrate: from === "today",
      });
      saved.current = true;
      router.back();
      return;
    }

    showDialog(result.title, result.message, [{ text: "OK", onPress: builder.clearResult }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  // Leaving with an outfit started but not added: ask first. Covers the
  // back arrow and the phone's own back.
  useEffect(
    () =>
      navigation.addListener("beforeRemove", (event) => {
        if (saved.current || !startedRef.current) return;

        event.preventDefault();

        showDialog(
          "Leave without saving?",
          "This outfit hasn't been added to the day yet, so it will be lost.",
          [
            { text: "Back", style: "cancel" },
            {
              text: "Leave without saving",
              style: "destructive",
              onPress: () => navigation.dispatch(event.data.action),
            },
          ]
        );
      }),
    [navigation]
  );

  return (
    <SoftScreen weather={dayWeather.weather} scroll={false} edges={[]} contentStyle={panelPage}>
      <PlanScreenTop
        title="Build your own"
        date={date}
        dayWeather={dayWeather}
        canAdd={!empty}
        adding={builder.submitting}
        onAdd={builder.submit}
      />

      <View style={styles.body}>
        <OutfitBuilder builder={builder} outfitAreaStyle={styles.outfitArea} />
      </View>
    </SoftScreen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
  outfitArea: {
    paddingTop: space.sm,
  },
});
