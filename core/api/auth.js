// core/api/auth.js

import { api } from "./client.js";

// Emails are stored in lowercase (context/account-and-passwords-plan.md);
// the server lowercases too, this just keeps what the app saves the same.
const cleanEmail = (email) => (email || "").trim().toLowerCase();

// { ok, token, email, firstName } on success; axios throws on a 4xx/5xx.
export const login = async (email, password) => {
  const response = await api.post("/users/login", { email: cleanEmail(email), password });

  return response.data;
};

// { ok, message }. password2 is the "confirm password" field, checked on
// the server. firstName is required (it needn't be unique).
export const register = async ({ firstName, email, password, password2 }) => {
  const response = await api.post("/users/register", {
    firstName,
    email: cleanEmail(email),
    password,
    password2,
  });

  return response.data;
};

// Permanently deletes the logged-in user and all their data.
export const deleteAccount = async () => {
  const response = await api.delete("/users/delete");

  return response.data;
};

// { ok, decoded, firstName } for a valid token.
export const verifyToken = async () => {
  const response = await api.post("/users/verify_token");

  return response.data;
};

/* -------------------- ACCOUNT: passwords -------------------- */

// { ok, message, token, email, firstName } - a fresh token: every other
// login of the account ends.
export const changePassword = async ({ currentPassword, newPassword, newPassword2 }) => {
  const response = await api.put("/users/password", {
    currentPassword,
    newPassword,
    newPassword2,
  });

  return response.data;
};

// { ok, message } - the same answer whether or not the email has an
// account.
export const requestPasswordReset = async (email) => {
  const response = await api.post("/users/password-reset/request", { email: cleanEmail(email) });

  return response.data;
};

// { ok, message, token, email, firstName } - logged straight in.
export const confirmPasswordReset = async ({ email, code, newPassword, newPassword2 }) => {
  const response = await api.post("/users/password-reset/confirm", {
    email: cleanEmail(email),
    code: (code || "").trim(),
    newPassword,
    newPassword2,
  });

  return response.data;
};
