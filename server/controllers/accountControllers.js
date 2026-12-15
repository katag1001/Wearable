// server/controllers/accountControllers.js
//
// Changing a password while logged in, and "Forgot password" with a
// 6-digit emailed code (context/account-and-passwords-plan.md, Parts 2 and
// 5). Both end every other login (tokenVersion) and send back a fresh
// token, so the device that made the change is logged in. The rules:
// services/passwordService.js; the email: services/emailService.js.

const { User } = require("../models/AllModels.js");
const {
  checkResetCode,
  makeResetCode,
  newPasswordProblem,
  newPasswordReset,
  passwordMatches,
  setNewPassword,
  signLoginToken,
} = require("../services/passwordService.js");
const { sendPasswordResetCode } = require("../services/emailService.js");
const { normalizeEmail } = require("../utils/normalizeEmail.js");

const fail = (res, status, message) => res.status(status).json({ ok: false, message });

// What the apps save after a password change or reset (same shape as login).
const loggedIn = (res, user, message) =>
  res.json({
    ok: true,
    message,
    token: signLoginToken(user),
    email: user.email,
    firstName: user.firstName || "",
  });

/* -------------------- CHANGE PASSWORD -------------------- */

// PUT /users/password { currentPassword, newPassword, newPassword2 }
exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword, newPassword2 } = req.body;

  if (!currentPassword) {
    return fail(res, 400, "Please enter your current password");
  }

  const problem = newPasswordProblem(newPassword, newPassword2);

  if (problem) {
    return fail(res, 400, problem);
  }

  if (newPassword === currentPassword) {
    return fail(res, 400, "The new password must be different from the current one");
  }

  try {
    const user = await User.findById(req.user.userId);

    if (!user) {
      return fail(res, 404, "User not found");
    }

    if (!(await passwordMatches(currentPassword, user.password))) {
      return fail(res, 401, "Your current password isn't right");
    }

    await setNewPassword(user, newPassword);
    await user.save();

    return loggedIn(res, user, "Password changed");
  } catch (error) {
    console.error("❌ Change password error:", error);
    return fail(res, 500, "Couldn't change your password. Please try again.");
  }
};

/* -------------------- FORGOT PASSWORD -------------------- */

// The same answer whether or not the email has an account, so nobody can
// find out which emails are registered.
const CODE_SENT = "If that email has an account, we've sent it a code.";
const BAD_CODE = "That code isn't right or has run out. Check it, or ask for a new one.";

// POST /users/password-reset/request { email }
exports.requestPasswordReset = async (req, res) => {
  const email = normalizeEmail(req.body.email);

  if (!email) {
    return fail(res, 400, "Please enter your email");
  }

  try {
    const user = await User.findOne({ email });

    if (user) {
      const code = makeResetCode();

      user.passwordReset = newPasswordReset(code);
      await user.save();

      // Never fails the request: a failed send is only logged.
      await sendPasswordResetCode(user.email, code);
    }

    return res.json({ ok: true, message: CODE_SENT });
  } catch (error) {
    console.error("❌ Password reset request error:", error);
    return fail(res, 500, "Couldn't send a code. Please try again.");
  }
};

// POST /users/password-reset/confirm { email, code, newPassword, newPassword2 }
exports.confirmPasswordReset = async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const { code, newPassword, newPassword2 } = req.body;

  if (!email || !code) {
    return fail(res, 400, "Please enter your email and the code");
  }

  const problem = newPasswordProblem(newPassword, newPassword2);

  if (problem) {
    return fail(res, 400, problem);
  }

  try {
    const user = await User.findOne({ email });
    const result = checkResetCode(user?.passwordReset, code);

    if (result === "wrong") {
      await User.updateOne({ _id: user._id }, { $inc: { "passwordReset.attempts": 1 } });
    }

    if (result !== "ok") {
      return fail(res, 400, BAD_CODE);
    }

    await setNewPassword(user, newPassword);
    await user.save();

    return loggedIn(res, user, "Password reset");
  } catch (error) {
    console.error("❌ Password reset confirm error:", error);
    return fail(res, 500, "Couldn't reset your password. Please try again.");
  }
};
