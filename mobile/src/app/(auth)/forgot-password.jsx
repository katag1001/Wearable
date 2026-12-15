// Forgot password (from Log in, context/account-and-passwords-plan.md
// Part 5), two steps on one screen: the email (the server emails a 6-digit
// code), then the code and a new password - which logs straight in (the
// root layout's guards then open the app). Only offered while
// SHOW_FORGOT_PASSWORD is on (src/auth/forgotPassword.js).
// Logic: useForgotPassword (core/).

import { router } from "expo-router";

import { PASSWORD_HINT } from "@core/constants/passwords.js";
import { useForgotPassword } from "@core/hooks/useForgotPassword.js";

import { useSession } from "../../auth/SessionProvider";
import { Button, Message, Screen, TextField } from "../../components/ui";

export default function ForgotPasswordScreen() {
  const { startSession } = useSession();
  const {
    step,
    form,
    updateField,
    busy,
    message,
    canRequest,
    canReset,
    requestCode,
    resetPassword,
    startAgain,
  } = useForgotPassword({ onReset: startSession });

  const backToLogin = () => (router.canGoBack() ? router.back() : router.replace("/login"));

  return (
    <Screen
      panelTitle="Reset password"
      subtitle={
        step === "email"
          ? "We'll email you a code"
          : `Enter the code we sent to ${form.email.trim()}`
      }
      centered
      edges={["top", "bottom"]}
    >
      <Message text={message.text} type={message.type} />

      {step === "email" ? (
        <>
          <TextField
            label="Email"
            value={form.email}
            onChangeText={updateField("email")}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="go"
            onSubmitEditing={canRequest ? requestCode : undefined}
          />
          <Button label="Send code" onPress={requestCode} disabled={!canRequest} loading={busy} />
        </>
      ) : (
        <>
          <TextField
            label="Code"
            value={form.code}
            onChangeText={updateField("code")}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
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
            onSubmitEditing={canReset ? resetPassword : undefined}
          />
          <Button label="Reset password" onPress={resetPassword} disabled={!canReset} loading={busy} />
          <Button label="Send a new code" variant="text" onPress={startAgain} />
        </>
      )}

      <Button label="Back to log in" variant="text" onPress={backToLogin} />
    </Screen>
  );
}
