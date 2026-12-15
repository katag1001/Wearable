// Emails are stored and looked up trimmed and in lowercase, so "Kat@x.com"
// and "kat@x.com" are the same account (context/account-and-passwords-plan.md
// Part 4). Anything that isn't a string becomes "".
const normalizeEmail = (email) =>
  typeof email === "string" ? email.trim().toLowerCase() : "";

module.exports = { normalizeEmail };
