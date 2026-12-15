import { useState } from "react";
import { router } from "expo-router";

import { getErrorMessage } from "@core/api/errors.js";

import { useSession } from "../../auth/SessionProvider";
import { SHOW_FORGOT_PASSWORD } from "../../auth/forgotPassword";
import { Button, Message, Screen, TextField } from "../../components/ui";

// On success the root layout's guards open the app (or the style quiz).
// ACCOUNT (context/account-and-passwords-plan.md): says why, when the
// server ended the login (password changed elsewhere - sessionMessage),
// and offers "Forgot password?" while SHOW_FORGOT_PASSWORD is on.
export default function LoginScreen() {
  const { login, sessionMessage } = useSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = email.trim() && password;

  const handleLogin = async () => {
    setMessage("");
    setSubmitting(true);

    try {
      await login(email.trim(), password);
    } catch (error) {
      setMessage(getErrorMessage(error, "Login failed"));
      setSubmitting(false);
    }
  };

  return (
    <Screen
      // OVERHAUL #34: the name in a top panel (was title="LovedWornSeen").
      panelTitle="LovedWornSeen"
      subtitle="Log in to your wardrobe"
      centered
      edges={["top", "bottom"]}
    >
      <Message text={message || sessionMessage} />

      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={canSubmit ? handleLogin : undefined}
      />

      <Button
        label="Log in"
        onPress={handleLogin}
        disabled={!canSubmit}
        loading={submitting}
      />
      {SHOW_FORGOT_PASSWORD ? (
        <Button
          label="Forgot password?"
          variant="text"
          onPress={() => router.push("/forgot-password")}
        />
      ) : null}
      <Button
        label="Create an account"
        variant="text"
        onPress={() => router.push("/register")}
      />
    </Screen>
  );
}
