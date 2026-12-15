// Change password (from Account settings, context/account-and-passwords-plan.md
// Part 2): current password, then the new one twice. Every other login of
// the account ends; this phone gets a fresh token and stays logged in.
// Logic: useChangePassword (core/).

import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { PASSWORD_HINT } from "@core/constants/passwords.js";
import { useChangePassword } from "@core/hooks/useChangePassword.js";

import { space, type } from "../../../../theme/soft";
import { Button, Message, Screen, TextField } from "../../../../components/ui";

export default function ChangePasswordScreen() {
  const { form, updateField, canSubmit, saving, message, submit } = useChangePassword();

  return (
    <Screen pageTitle="Change password" onBack={() => router.back()}>
      <Text style={type.body}>
        Changing your password logs you out on every other phone or browser.
      </Text>

      <Message text={message.text} type={message.type} />

      <TextField
        label="Current password"
        value={form.currentPassword}
        onChangeText={updateField("currentPassword")}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
      />
      <TextField
        label="New password"
        value={form.newPassword}
        onChangeText={updateField("newPassword")}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        placeholder={PASSWORD_HINT}
      />
      <TextField
        label="Confirm new password"
        value={form.newPassword2}
        onChangeText={updateField("newPassword2")}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={canSubmit ? submit : undefined}
      />

      <View style={styles.actions}>
        <Button label="Cancel" variant="secondary" onPress={() => router.back()} style={styles.action} />
        <Button
          label="Change password"
          onPress={submit}
          disabled={!canSubmit}
          loading={saving}
          style={styles.action}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: "row",
    gap: space.sm,
    marginTop: space.xs,
  },
  action: {
    flex: 1,
  },
});
