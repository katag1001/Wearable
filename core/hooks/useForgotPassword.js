import { useState } from "react";

import { confirmPasswordReset, requestPasswordReset } from "../api/auth.js";
import { getErrorMessage } from "../api/errors.js";
import { newPasswordProblem } from "../constants/passwords.js";

const emptyForm = { email: "", code: "", newPassword: "", newPassword2: "" };

// "Forgot password" (context/account-and-passwords-plan.md Part 5), in two
// steps: "email" (ask for a code) then "code" (the emailed code and a new
// password). On success `onReset(data)` gets the login-shaped answer -
// pass useAuthSession's startSession to log straight in.
export const useForgotPassword = ({ onReset }) => {
  const [step, setStep] = useState("email");
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "error" });

  const updateField = (name) => (value) => setForm((prev) => ({ ...prev, [name]: value }));

  const showError = (error, fallback) =>
    setMessage({ text: getErrorMessage(error, fallback), type: "error" });

  const requestCode = async () => {
    setBusy(true);
    setMessage({ text: "", type: "error" });

    try {
      const data = await requestPasswordReset(form.email);

      setStep("code");
      setMessage({ text: data.message, type: "success" });
    } catch (error) {
      showError(error, "Couldn't send a code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    const problem = newPasswordProblem(form.newPassword, form.newPassword2);

    if (problem) {
      setMessage({ text: problem, type: "error" });
      return;
    }

    setBusy(true);
    setMessage({ text: "", type: "error" });

    try {
      const data = await confirmPasswordReset(form);

      // Logs in - the screen is left behind, so nothing more to set.
      await onReset(data, form.email);
    } catch (error) {
      showError(error, "Couldn't reset your password. Please try again.");
      setBusy(false);
    }
  };

  // Back to the email step, e.g. to ask for a new code.
  const startAgain = () => {
    setStep("email");
    setForm((prev) => ({ ...emptyForm, email: prev.email }));
    setMessage({ text: "", type: "error" });
  };

  const canRequest = Boolean(form.email.trim());
  const canReset = Boolean(form.code.trim() && form.newPassword && form.newPassword2);

  return {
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
  };
};
