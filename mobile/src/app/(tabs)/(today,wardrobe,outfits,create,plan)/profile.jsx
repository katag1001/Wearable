// Profile: the web's /user sidebar as a menu, opened from the person
// button on Today and built like it (context/visual-language.md): the top
// panel has a back arrow and the title, the bottom panel one box per
// preferences screen (src/app/account/). ACCOUNT: Log out and Delete
// account moved from its foot into Account settings (account/account.jsx,
// context/account-and-passwords-plan.md). "Take the tour" goes back
// to Today and runs the app tour again (src/tour). Under the menu, the
// weather data credits the sources' terms ask for
// (server/services/weather/weatherSources.js).

import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import {
  BottomPanel,
  PageHeader,
  panelPage,
  SoftScreen,
  TopPanel,
} from "../../../components/soft";
import { ListRow } from "../../../components/ui";
import { menuTints, space, type } from "../../../theme/soft";
import { useTour } from "../../../tour/TourProvider";

export default function ProfileScreen() {
  const tour = useTour();

  // Profile only opens from Today, so back is Today.
  const takeTour = () => {
    router.back();
    tour.start();
  };

  return (
    <SoftScreen scroll={false} edges={[]} contentStyle={panelPage}>
      <TopPanel>
        <PageHeader title="Profile" onBack={() => router.back()} small />
      </TopPanel>

      <BottomPanel>
        <View style={styles.menu}>
          <ListRow
            label="Weekly preferences"
            text="A tag for each day"
            tint={menuTints.weekly}
            onPress={() => router.push("/account/weekly")}
          />
          <ListRow
            label="Style preferences"
            text="Retake the style quiz"
            tint={menuTints.style}
            onPress={() => router.push("/account/style")}
          />
          <ListRow
            label="Account settings"
            text="Password, log out, delete account"
            tint={menuTints.account}
            onPress={() => router.push("/account/account")}
          />
          {/* ACCOUNT: was "Settings" - renamed so it isn't confused with
              Account settings. */}
          <ListRow
            label="AI settings"
            text="AI photo analysis"
            tint={menuTints.settings}
            onPress={() => router.push("/account/settings")}
          />
          <ListRow
            label="Take the tour"
            text="See how the app works"
            tint={menuTints.tour}
            onPress={takeTour}
          />
        </View>

        <Text style={styles.credits}>
          Weather data from MET Norway (CC BY 4.0). Typical weather from NASA
          Langley Research Center's POWER Project, funded through the NASA
          Earth Science Division.
        </Text>
      </BottomPanel>
    </SoftScreen>
  );
}

const styles = StyleSheet.create({
  menu: {
    flex: 1,
    paddingTop: space.xs,
    gap: space.sm,
  },
  credits: {
    ...type.caption,
    paddingVertical: space.sm,
  },
});
