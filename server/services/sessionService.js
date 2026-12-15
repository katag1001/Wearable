// Checking a login token (authMiddleware, verify_token): the signature and
// expiry, then whether it is still the user's current login - a password
// change or reset raises the user's tokenVersion and ends older logins
// (services/passwordService.js, context/account-and-passwords-plan.md
// Part 3).

const jwt = require("jsonwebtoken");

const { User } = require("../models/AllModels.js");
const { tokenIsCurrent } = require("./passwordService.js");

// The app logs out when it sees this code on a 401 (core/api/client.js).
const SESSION_ENDED = "SESSION_ENDED";

// The token from an Authorization header ("Bearer x", or a bare token as
// verify_token has always accepted), or null.
const tokenFromHeader = (authHeader) => {
  if (!authHeader || typeof authHeader !== "string") return null;
  return authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader;
};

// { ok: true, decoded, user } or { ok: false, status, body }.
// `fields` - extra user fields to load with the version check.
const checkLoginToken = async (token, fields = "") => {
  if (!token) {
    return { ok: false, status: 401, body: { ok: false, message: "No token provided" } };
  }

  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return { ok: false, status: 401, body: { ok: false, message: "Invalid or expired token" } };
  }

  const user = await User.findById(decoded.userId)
    .select(`tokenVersion ${fields}`.trim())
    .lean();

  if (!tokenIsCurrent(decoded, user)) {
    return {
      ok: false,
      status: 401,
      body: {
        ok: false,
        code: SESSION_ENDED,
        message: user
          ? "Your password was changed. Please log in again."
          : "This account no longer exists.",
      },
    };
  }

  return { ok: true, decoded, user };
};

module.exports = { SESSION_ENDED, tokenFromHeader, checkLoginToken };
