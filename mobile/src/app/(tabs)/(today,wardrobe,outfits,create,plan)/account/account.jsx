// Account settings (from Profile, context/account-and-passwords-plan.md
// Part 1): the logged-in email, Change password (account/password.jsx),
// then Log out and Delete account along the foot - moved here from
// Profile's foot. Log out confirms first; Delete account opens its own
// screen (account/delete.jsx), where the user types DELETE.

import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { useSession } from "../../../../auth/SessionProvider";
import {
  BottomPanel,
  PageHeader,
  panelPage,
  SoftScreen,
  TopPanel,
} from "../../../../components/soft";
import { ListRow, TextAction } from "../../../../components/ui";
import { menuTints, space, type } from "../../../../theme/soft";
import { showDialog } from "../../../../components/soft/Dialog";

export default function AccountSettingsScreen() {
  const { logout, userEmail } = useSession();

  const confirmLogout = () =>
    showDialog("Log out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", onPress: logout },
    ]);

  return (
    <SoftScreen scroll={false} edges={[]} contentStyle={panelPage}>
      <TopPanel>
        <PageHeader title="Account settings" onBack={() => router.back()} small />
      </TopPanel>

      <BottomPanel>
        <View style={styles.menu}>
          {userEmail ? <Text style={styles.email}>Logged in as {userEmail}</Text> : null}

          <ListRow
            label="Change password"
            text="Logs you out everywhere else"
            tint={menuTints.account}
            onPress={() => router.push("/account/password")}
          />
        </View>

        {/* Like Profile's foot used to be: two sublines, one each side. */}
        <View style={styles.actions}>
          <TextAction label="Log out" onPress={confirmLogout} />
          <TextAction label="Delete account" tone="error" onPress={() => router.push("/account/delete")} />
        </View>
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
  email: {
    ...type.caption,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: space.sm,
  },
});
