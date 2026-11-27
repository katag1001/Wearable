// Generate, from the Plan tab (?date=YYYY-MM-DD) - laid out as Build your
// own. Top milk panel: the back arrow, the title and the +, then the day's
// date and weather. The rest is the swipe deck of outfits for the day's
// weather (each with its best shoe, and the shoe button to change it) and
// the pull-up panel of "By plan | By tag" and the choices
// (components/plan/PlanGenerator). The + plans the outfit on show with its
// shoe (and favourites it), then goes back to the Plan tab, which plays
// the bubbles. Change shoes opens over the page, so the deck keeps its
// place. Logic: usePlanSuggestions, useDayWeather.

import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";

import { useDayWeather } from "@core/hooks/useDayWeather.js";
import { usePlanSuggestions } from "@core/hooks/usePlanSuggestions.js";
import { getTodayDate } from "@core/utils/dates.js";

import { panelPage, SoftScreen } from "../../../components/soft";
import { PlanGenerator } from "../../../components/plan/PlanGenerator";
import { markPlanChanged } from "../../../components/plan/planChanged";
import { PlanScreenTop } from "../../../components/plan/PlanScreenTop";
import { ShoeChooser } from "../../../components/today/ShoeChooser";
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
    latitude: dayWeather.latitude,
  });

  // { footwear, outfit, startShoe, onChoose } while Change shoes is open.
  const [shoeChooser, setShoeChooser] = useState(null);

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
          onChangeShoes={setShoeChooser}
        />
      </View>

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
  body: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
    elevation: 10,
  },
});
