const test = require("node:test");
const assert = require("node:assert/strict");

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";

const jwt = require("jsonwebtoken");

const {
  MAX_RESET_ATTEMPTS,
  checkResetCode,
  makeResetCode,
  newPasswordProblem,
  newPasswordReset,
  passwordMatches,
  setNewPassword,
  signLoginToken,
  tokenIsCurrent,
} = require("../services/passwordService.js");
const { normalizeEmail } = require("../utils/normalizeEmail.js");

/* -------------------- New passwords -------------------- */

test("a new password needs 8+ characters and both fields matching", () => {
  assert.match(newPasswordProblem("short", "short"), /at least 8/);
  assert.match(newPasswordProblem("longenough", "longenougx"), /must match/);
  assert.match(newPasswordProblem("", ""), /fill in/);
  assert.equal(newPasswordProblem("longenough", "longenough"), null);
});

test("setting a new password hashes it, ends older logins and clears a reset", async () => {
  const user = { _id: "u1", email: "a@b.com", tokenVersion: 2, passwordReset: { codeHash: "x" } };

  await setNewPassword(user, "newpassword");

  assert.equal(user.tokenVersion, 3);
  assert.equal(user.passwordReset, undefined);
  assert.equal(await passwordMatches("newpassword", user.password), true);
  assert.equal(await passwordMatches("wrong", user.password), false);
});

/* -------------------- Login tokens -------------------- */

test("a token is current only while the user's tokenVersion matches", () => {
  const user = { _id: "u1", email: "a@b.com", tokenVersion: 1 };
  const decoded = jwt.verify(signLoginToken(user), process.env.JWT_SECRET);

  assert.equal(decoded.tv, 1);
  assert.equal(tokenIsCurrent(decoded, user), true);
  assert.equal(tokenIsCurrent(decoded, { ...user, tokenVersion: 2 }), false);
  assert.equal(tokenIsCurrent(decoded, null), false);
});

test("tokens from before tokenVersion still work for accounts that never changed password", () => {
  const oldToken = { userId: "u1", email: "a@b.com" };

  assert.equal(tokenIsCurrent(oldToken, { _id: "u1" }), true);
  assert.equal(tokenIsCurrent(oldToken, { _id: "u1", tokenVersion: 0 }), true);
  assert.equal(tokenIsCurrent(oldToken, { _id: "u1", tokenVersion: 1 }), false);
});

/* -------------------- Reset codes -------------------- */

test("reset codes are 6 digits", () => {
  for (let i = 0; i < 50; i += 1) {
    assert.match(makeResetCode(), /^\d{6}$/);
  }
});

test("a reset code works once checked right, in time, within the tries", () => {
  const now = new Date("2026-12-15T10:00:00Z");
  const reset = newPasswordReset("123456", now);
  const later = (minutes) => new Date(now.getTime() + minutes * 60 * 1000);

  assert.equal(checkResetCode(reset, "123456", later(1)), "ok");
  assert.equal(checkResetCode(reset, " 123456 ", later(1)), "ok");
  assert.equal(checkResetCode(reset, "654321", later(1)), "wrong");
  assert.equal(checkResetCode(reset, "123456", later(16)), "expired");
  assert.equal(checkResetCode({ ...reset, attempts: MAX_RESET_ATTEMPTS }, "123456", later(1)), "used-up");
  assert.equal(checkResetCode(undefined, "123456", later(1)), "none");
});

/* -------------------- Emails -------------------- */

test("emails are trimmed and lowercased", () => {
  assert.equal(normalizeEmail("  Kat@Example.COM "), "kat@example.com");
  assert.equal(normalizeEmail(undefined), "");
  assert.equal(normalizeEmail(42), "");
});
