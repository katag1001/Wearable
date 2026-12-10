// Search, from the Plan tab (?date=YYYY-MM-DD): the Outfits tab's list -
// seasons, search and filters - with a back arrow, where tapping an outfit
// plans it for the day (with the shoe on its card) and goes back to the
// Plan tab, which plays the bubbles. Logic: usePlanPick.

import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { usePlanPick } from "@core/hooks/usePlanPick.js";
import { getTodayDate } from "@core/utils/dates.js";

import { colors } from "../../../theme/tokens";
import { OutfitsList } from "../../../components/outfits/OutfitsList";
import { markPlanChanged } from "../../../components/plan/planChanged";
import { Atmosphere, BubbleLoader } from "../../../components/soft";

export default function PlanSearchScreen() {
  const { date } = useLocalSearchParams();
  const planPick = usePlanPick({ date });

  const pick = async (match) => {
    if (!(await planPick.pick(match))) return;

    markPlanChanged({ date, today: date === getTodayDate() });
    router.back();
  };

  return (
    <SafeAreaView style={styles.screen} edges={[]}> {/* OVERHAUL #33: was edges={["top"]} - the list's top panel runs up under the status bar itself */}
      <Atmosphere />

      <OutfitsList
        title="Search"
        onBack={() => router.back()}
        onPick={pick}
        error={planPick.error}
      />

      {/* While the picked outfit is saved. */}
      {planPick.planning ? (
        <View style={styles.saving} pointerEvents="auto">
          <BubbleLoader text="Planning this outfit" />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.pageBackground,
  },
  saving: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    elevation: 10,
  },
});
