// Passwords and logins (context/account-and-passwords-plan.md):
// - the rules for a NEW password (register, change, reset). Only checked
//   when a password is set, never at login, so older short passwords
//   still work;
// - the login token, which carries the user's tokenVersion (`tv`). Raising
//   tokenVersion (bumpTokenVersion) ends every login made before it;
// - the 6-digit codes for "Forgot password".

const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const { minLength: MIN_PASSWORD_LENGTH } = require("../../shared/passwordRules.json");

const TOKEN_LIFETIME = "365d";

const RESET_CODE_DIGITS = 6;
const RESET_CODE_MINUTES = 15;
// Wrong codes allowed before the code stops working (a new one can be
// asked for).
const MAX_RESET_ATTEMPTS = 5;

/* -------------------- NEW PASSWORDS -------------------- */

// The problem with a new password, or null if it's fine.
const newPasswordProblem = (password, password2) => {
  if (typeof password !== "string" || typeof password2 !== "string" || !password || !password2) {
    return "Please fill in both password fields";
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Passwords must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }

  if (password !== password2) {
    return "Passwords must match";
  }

  return null;
};

const hashPassword = async (password) => bcrypt.hash(password, await bcrypt.genSalt(10));

const passwordMatches = (password, hash) =>
  typeof password === "string" && typeof hash === "string"
    ? bcrypt.compare(password, hash)
    : Promise.resolve(false);

/* -------------------- LOGIN TOKENS -------------------- */

const tokenVersionOfUser = (user) => user?.tokenVersion || 0;

// Tokens made before tokenVersion existed have no `tv`: they count as 0,
// so everyone logged in then stays logged in.
const tokenVersionOfToken = (decoded) => decoded?.tv || 0;

const signLoginToken = (user) =>
  jwt.sign(
    { userId: user._id, email: user.email, tv: tokenVersionOfUser(user) },
    process.env.JWT_SECRET,
    { expiresIn: TOKEN_LIFETIME }
  );

// Whether a decoded token still belongs to the user's current login
// version (false for a deleted user).
const tokenIsCurrent = (decoded, user) =>
  Boolean(user) && tokenVersionOfToken(decoded) === tokenVersionOfUser(user);

// Saves a new password on the user document, ends every other login and
// clears any half-done reset. The caller saves the document, then sends
// signLoginToken(user) so the device that made the change stays logged in.
const setNewPassword = async (user, password) => {
  user.password = await hashPassword(password);
  user.tokenVersion = tokenVersionOfUser(user) + 1;
  user.passwordReset = undefined;
};

/* -------------------- RESET CODES -------------------- */

const makeResetCode = () =>
  String(crypto.randomInt(0, 10 ** RESET_CODE_DIGITS)).padStart(RESET_CODE_DIGITS, "0");

const hashResetCode = (code) => crypto.createHash("sha256").update(String(code)).digest("hex");

// What to store on the user for a new code (replaces any older one).
const newPasswordReset = (code, now = new Date()) => ({
  codeHash: hashResetCode(code),
  expiresAt: new Date(now.getTime() + RESET_CODE_MINUTES * 60 * 1000),
  attempts: 0,
});

// "ok", "none" (no code asked for), "expired", "used-up" (too many wrong
// tries) or "wrong".
const checkResetCode = (reset, code, now = new Date()) => {
  if (!reset?.codeHash || !reset.expiresAt) return "none";
  if (now > reset.expiresAt) return "expired";
  if ((reset.attempts || 0) >= MAX_RESET_ATTEMPTS) return "used-up";

  const given = Buffer.from(hashResetCode(String(code ?? "").trim()));
  const stored = Buffer.from(reset.codeHash);

  return given.length === stored.length && crypto.timingSafeEqual(given, stored)
    ? "ok"
    : "wrong";
};

module.exports = {
  MIN_PASSWORD_LENGTH,
  RESET_CODE_MINUTES,
  MAX_RESET_ATTEMPTS,
  newPasswordProblem,
  hashPassword,
  passwordMatches,
  signLoginToken,
  tokenIsCurrent,
  setNewPassword,
  makeResetCode,
  newPasswordReset,
  checkResetCode,
};
