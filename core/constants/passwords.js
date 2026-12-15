// core/constants/passwords.js
//
// The new-password rule, shared with the server (shared/passwordRules.json,
// server/services/passwordService.js). Only for SETTING a password -
// logging in never checks the length, so older short passwords still work.

import passwordRules from "../../shared/passwordRules.json";

export const MIN_PASSWORD_LENGTH = passwordRules.minLength;

export const PASSWORD_HINT = `At least ${MIN_PASSWORD_LENGTH} characters`;

// The problem with a new password, or "" - the same checks as the server,
// so the form can say so before sending.
export const newPasswordProblem = (password, password2) => {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Passwords must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }

  if (password !== password2) {
    return "Passwords must match";
  }

  return "";
};
