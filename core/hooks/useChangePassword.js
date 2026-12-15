import { useState } from "react";

import { changePassword as changePasswordRequest } from "../api/auth.js";
import { getErrorMessage } from "../api/errors.js";
import { saveSessionToken } from "../auth/session.js";
import { newPasswordProblem } from "../constants/passwords.js";

const emptyForm = { currentPassword: "", newPassword: "", newPassword2: "" };

// Changing the password while logged in (context/account-and-passwords-plan.md
// Part 2). The server ends every other login and sends a fresh token, saved
// here so this device stays logged in. `message` is { text, type }.
export const useChangePassword = () => {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "error" });

  const updateField = (name) => (value) => setForm((prev) => ({ ...prev, [name]: value }));

  const canSubmit = Boolean(form.currentPassword && form.newPassword && form.newPassword2);

  const submit = async () => {
    const problem = newPasswordProblem(form.newPassword, form.newPassword2);

    if (problem) {
      setMessage({ text: problem, type: "error" });
      return false;
    }

    setSaving(true);
    setMessage({ text: "", type: "error" });

    try {
      const data = await changePasswordRequest(form);

      if (data.token) saveSessionToken(data.token);

      setForm(emptyForm);
      setMessage({
        text: "Password changed. You've been logged out everywhere else.",
        type: "success",
      });

      return true;
    } catch (error) {
      setMessage({ text: getErrorMessage(error, "Couldn't change your password."), type: "error" });
      return false;
    } finally {
      setSaving(false);
    }
  };

  return { form, updateField, canSubmit, saving, message, submit };
};
