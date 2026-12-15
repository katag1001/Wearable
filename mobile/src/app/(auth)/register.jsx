import { useState } from "react";
import { router } from "expo-router";

import { register } from "@core/api/auth.js";
import { getErrorMessage } from "@core/api/errors.js";
import { PASSWORD_HINT } from "@core/constants/passwords.js";

import { Button, Message, Screen, TextField } from "../../components/ui";
import { markTourPending } from "../../tour/tourStorage";

const emptyForm = { firstName: "", email: "", password: "", password2: "" };

// Like the web: on success the form clears and the user logs in. The new
// account is offered the app tour when it first reaches Today (src/tour).
export default function RegisterScreen() {
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState({ text: "", type: "error" });
  const [submitting, setSubmitting] = useState(false);

  const updateField = (name) => (value) =>
    setForm((prev) => ({ ...prev, [name]: value }));

  const canSubmit =
    form.firstName.trim() && form.email.trim() && form.password && form.password2;

  const handleRegister = async () => {
    setMessage({ text: "", type: "error" });
    setSubmitting(true);

    try {
      const data = await register({
        ...form,
        firstName: form.firstName.trim(),
        email: form.email.trim(),
      });

      setMessage({ text: data.message, type: data.ok ? "success" : "error" });

      if (data.ok) {
        markTourPending(form.email);
        setForm(emptyForm);
      }
    } catch (error) {
      setMessage({
        text: getErrorMessage(error, "Registration failed"),
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen
      // OVERHAUL #34: in a top panel (was title="Create an account").
      panelTitle="Create an account"
      subtitle="Start building your wardrobe"
      centered
      edges={["top", "bottom"]}
    >
      <Message text={message.text} type={message.type} />

      <TextField
        label="First name"
        value={form.firstName}
        onChangeText={updateField("firstName")}
        autoCapitalize="words"
        autoComplete="given-name"
        textContentType="givenName"
        maxLength={50}
      />
      <TextField
        label="Email"
        value={form.email}
        onChangeText={updateField("email")}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <TextField
        label="Password"
        value={form.password}
        onChangeText={updateField("password")}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        // ACCOUNT: the 8-character rule (server checks it too).
        placeholder={PASSWORD_HINT}
      />
      <TextField
        label="Confirm password"
        value={form.password2}
        onChangeText={updateField("password2")}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
      />

      <Button
        label="Register"
        onPress={handleRegister}
        disabled={!canSubmit}
        loading={submitting}
      />
      <Button
        label="Back to log in"
        variant="text"
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace("/login")
        }
      />
    </Screen>
  );
}
