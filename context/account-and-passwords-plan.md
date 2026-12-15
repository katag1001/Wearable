# Account settings, passwords and email

Planned and **BUILT 2026-12-15 (uncommitted, not deployed)**. Everything that
can be done without a domain is done. What's left: the release steps below,
then the **switch-on checklist** once a domain is bought (also listed in
`context/before-launch.md`).

Search for `ACCOUNT` comments to find the changes in existing files.

---

## What was built

### 1. Account settings screen (mobile)
- Profile has a new row **Account settings** ->
  `mobile/src/app/(tabs)/(today,wardrobe,outfits,create,plan)/account/account.jsx`:
  "Logged in as <email>", **Change password**, and **Log out** / **Delete
  account** along the foot (moved off Profile's foot; Log out still
  confirms, Delete account still opens `account/delete.jsx`).
- Profile's old **Settings** row (AI photo analysis only) is now **AI
  settings**, and its page title too (`account/settings.jsx`).
- New tint `menuTints.account` in `theme/soft.js` (the dots are hidden for
  now, OVERHAUL #29).
- Routes registered in the tabs `_layout.jsx` (`account/account`,
  `account/password`).

### 2. Change password
- Server: `PUT /users/password` (`server/controllers/accountControllers.js`
  `changePassword`), logged in, rate-limited (10 failed tries / 15 min).
  Checks the current password, the new-password rules, and new != current.
  Raises `tokenVersion` and returns a fresh token.
- App: `account/password.jsx` + `core/hooks/useChangePassword.js` (saves
  the fresh token with `saveSessionToken`, so this phone stays logged in).
- **New-password rule: at least 8 characters**, in ONE place:
  `shared/passwordRules.json` (read by `server/services/passwordService.js`
  and `core/constants/passwords.js`). Checked on register, change and
  reset - **never at login**, so existing short passwords still work.
  Register shows "At least 8 characters" as the password placeholder.

### 3. Old logins stop working after a password change
- `User.tokenVersion` (default 0). Login tokens carry it as `tv`
  (`passwordService.signLoginToken`).
- `server/services/sessionService.js` `checkLoginToken`: used by
  `authMiddleware` and `verify_token`. A token whose `tv` isn't the user's
  current `tokenVersion` (or whose user is gone) gets **401 with
  `code: "SESSION_ENDED"`**. Tokens with no `tv` count as 0, so **everyone
  logged in today stays logged in** after the deploy.
- A database error while checking is a 500, never a logout.
- Note: every logged-in request now does one small user lookup
  (`findById().select("tokenVersion")`). Fine at this size; if it ever
  matters, cache it briefly.
- App: `core/api/client.js` has a response interceptor - on
  SESSION_ENDED it calls the handler `useAuthSession` registers
  (`core/auth/sessionEnded.js`), which logs out. The login screen shows
  the reason (`sessionMessage`: "Your password was changed. Please log in
  again.").

### 4. Emails ignore capitals
- `User.email` has `lowercase: true, trim: true`; register and login
  lowercase via `server/utils/normalizeEmail.js`; `core/api/auth.js`
  lowercases what the app sends; `evaluateItemAnalysis.js` lowercases its
  argument (`setAdmin.js` already did).
- Existing accounts checked 2026-12-15 with a one-off script (dry run):
  **4 accounts, none with capitals** - nothing to change, script deleted.

### 5. Forgot password (built, hidden until there's a domain)
- Login -> "Forgot password?" -> `mobile/src/app/(auth)/forgot-password.jsx`
  (logic `core/hooks/useForgotPassword.js`): email -> 6-digit code by email
  -> code + new password -> logged straight in.
- Server (`accountControllers.js`):
  - `POST /users/password-reset/request { email }` - always answers "If
    that email has an account, we've sent it a code" (never says which
    emails exist). 5 requests / hour per IP.
  - `POST /users/password-reset/confirm { email, code, newPassword,
    newPassword2 }` - 10 failed tries / 15 min per IP.
  - The code is stored hashed on the user (`User.passwordReset`), lasts
    **15 minutes**, dies after **5 wrong tries**, a new request replaces
    the old code, and it's cleared once used. A successful reset raises
    `tokenVersion` (every other login ends).
- **Email: `server/services/emailService.js` is the only file that knows
  about Resend** (`resend` npm package, in the root package.json).
  - `RESEND_API_KEY` not set -> nothing is sent; the email (with the code)
    is printed in the server console. Lets the whole flow be tested
    locally with no Resend account.
  - `EMAIL_FROM` not set -> Resend's test sender
    `LovedWornSeen <onboarding@resend.dev>`, which **only delivers to the
    email the Resend account was made with**.
  - A failed send is logged and never breaks the request.
- The "Forgot password?" button shows only while `SHOW_FORGOT_PASSWORD` is
  true (`mobile/src/auth/forgotPassword.js`), which is **`__DEV__` for
  now**: visible in Expo Go / dev builds, hidden in the APK and eas
  updates, so testers never ask for a code that can't arrive.

### Tests
- `server/specs/passwordService.spec.js` (new-password rules, tokenVersion,
  old tokens without `tv`, reset codes, email lowercasing). All 552 server
  tests pass; the Android bundle builds.

---

## Release steps (now - no domain needed)

1. **Commit** (user).
2. **Deploy the server first** (push -> Vercel). The app calls routes that
   only the new server has. Old app versions keep working with the new
   server.
3. **eas update** for the app (`--platform android`, see
   `context/releasing-mobile.md`). No new APK - no native changes.
4. **Phone test:**
   - Profile shows Account settings and AI settings; Log out and Delete
     account are inside Account settings.
   - Change password with a wrong current password -> "Your current
     password isn't right".
   - A new password under 8 characters -> refused.
   - Change it properly -> "Password changed", still logged in.
   - On another device (or the web) logged into the same account -> the
     next request logs it out (the mobile app shows "Your password was
     changed. Please log in again.").
   - Log in with capitals in the email -> works.
5. Optional, to try Forgot password now: in Expo Go (dev) the button shows.
   - With no `RESEND_API_KEY` in `server/.env` and the server running
     locally, the code is printed in the server terminal.
   - Or make a free Resend account with your own email, create an API key,
     put `RESEND_API_KEY=...` in `server/.env` - codes for **your** account
     arrive by email (other addresses are refused by Resend, only logged).

Nothing here touches outfits, matching or scores. No rematch.

---

## Switch-on checklist (once the domain is bought)

The domain is already needed for Cloudflare image serving
(`context/before-launch.md`); do this at the same time.

1. **Resend account** (if not made yet): resend.com, sign up, **API Keys ->
   Create** (sending access is enough). Keep the key secret - server only,
   never in the app.
2. **Add the domain in Resend**: Domains -> Add domain. Resend recommends a
   subdomain for sending (e.g. `mail.yourdomain.com`) so it doesn't affect
   other email on the domain - either works.
3. **DNS records**: Resend shows the records to add (SPF/DKIM, and
   optionally DMARC). If the domain is on Cloudflare, Resend can add them
   automatically; otherwise copy them into the DNS settings. Wait until
   Resend says **Verified** (minutes to a few hours).
4. **Server settings** - in Vercel (Production and Preview) and in
   `server/.env`:
   - `RESEND_API_KEY=re_...`
   - `EMAIL_FROM=LovedWornSeen <hello@yourdomain.com>` (any name at the
     verified domain; e.g. `no-reply@` or `hello@`).
   Then redeploy the server.
5. **Test with an address that is NOT the Resend account's email** (e.g. a
   tester's): request a code from the dev app, check it arrives, and isn't
   in spam. Check the Resend dashboard's Logs if not.
6. **Show the button**: in `mobile/src/auth/forgotPassword.js` set
   `SHOW_FORGOT_PASSWORD = true`, then commit and **eas update** (no new
   APK).
7. **Same day**: change MET Norway's `MET_CONTACT` to an address on the
   domain (`context/before-launch.md`, Must change).
8. Optional later: a reply-to / support address on the domain, and
   checking Resend's free limits (3,000 emails a month, 100 a day at the
   time of writing - check their pricing page) against the number of users.

## Not done / ideas for later
- No email check when signing up (anyone can register any address). Could
  reuse the same code emails once Resend is live.
- No "change email" screen.
- The web version was not changed (mobile only, as agreed). It shares the
  server and `core/`, so it gets the lowercase emails, the 8-character rule
  on register (shown as the server's message) and the auto-logout on
  SESSION_ENDED, but has no Account settings / Change password / Forgot
  password screens.
