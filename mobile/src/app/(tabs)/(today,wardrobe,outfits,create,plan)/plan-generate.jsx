// Generate, from the Plan tab (?date=YYYY-MM-DD) - laid out as Build your
// own. Top milk panel: the back arrow, the title and the +, then the day's
// date and weather. The rest is the swipe deck of outfits for the day's
// weather (each with its best shoe, and the pencil to edit it) and
// the pull-up panel of "By plan | By tag" and the choices
// (components/plan/PlanGenerator). The + plans the outfit on show with its
// shoe (and favourites it), then goes back to the Plan tab, which plays
// the bubbles. The pencil edits the outfit on show - items and shoes - on
// Build outfit (?edit=1); coming back, what the edit became takes its
// place in the deck. EDIT-BUTTON: was the shoe button, opening Change
// shoes (ShoeChooser) over the page. Logic: usePlanSuggestions,
// useDayWeather.

import { useCallback, useRef } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";

import { useDayWeather } from "@core/hooks/useDayWeather.js";
import { usePlanSuggestions } from "@core/hooks/usePlanSuggestions.js";
import { getTodayDate } from "@core/utils/dates.js";

import { panelPage, SoftScreen } from "../../../components/soft";
import { PlanGenerator } from "../../../components/plan/PlanGenerator";
import { markPlanChanged } from "../../../components/plan/planChanged";
import { PlanScreenTop } from "../../../components/plan/PlanScreenTop";
// EDIT-BUTTON: the pencil's hand-over and hand-back (ShoeChooser no
// longer used here).
import {
  handOverOutfitToEdit,
  takeOutfitEditResult,
} from "../../../components/outfits/outfitHandoff";
import { useLocation } from "../../../platform/useLocation";

export default function PlanGenerateScreen() {
  const { date } = useLocalSearchParams();
  const location = useLocation();
  const dayWeather = useDayWeather({
    date,
    latitude: location.latitude,
    longitude: location.longitude,
  });
  const suggestions = usePlanSuggestions({
    date,
    weather: dayWeather.weather,
  });

  // EDIT-BUTTON: the id of the outfit sent to Build outfit to edit (was
  // `shoeChooser`, Change shoes's state).
  const editingId = useRef(null);

  const edit = (outfit) => {
    editingId.current = outfit.matchId._id;
    handOverOutfitToEdit(outfit.matchId);
    router.push({ pathname: "/build-outfit", params: { edit: "1" } });
  };

  // Back from a saved edit: what it became takes the outfit's place.
  // (Today is told by Build outfit itself.)
  const replaceOutfit = suggestions.replaceOutfit;
  const replaceRef = useRef(replaceOutfit);
  replaceRef.current = replaceOutfit;

  useFocusEffect(
    useCallback(() => {
      const result = takeOutfitEditResult();

      if (result && editingId.current) {
        replaceRef.current(editingId.current, result.match, result.shoe);
      }
      editingId.current = null;
    }, [])
  );

  const ready = Boolean(suggestions.current) && !suggestions.loading && !dayWeather.loading;

  const plan = async () => {
    if (!(await suggestions.planCurrent())) return;

    markPlanChanged({ date, today: date === getTodayDate() });
    router.back();
  };

  return (
    <SoftScreen weather={dayWeather.weather} scroll={false} edges={[]} contentStyle={panelPage}>
      <PlanScreenTop
        title="Generate"
        date={date}
        dayWeather={dayWeather}
        canAdd={ready}
        adding={suggestions.planning}
        onAdd={plan}
      />

      <View style={styles.body}>
        <PlanGenerator
          suggestions={suggestions}
          dayWeather={dayWeather}
          onEdit={edit}
        />
      </View>
    </SoftScreen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
  // EDIT-BUTTON: `overlay` (Change shoes over the page) removed.
});
