# Releasing the mobile app

How changes get from the code to the app on the phone. The app is an
Android **preview** build (an APK installed straight from Expo, not the
Play Store), made with EAS Build and updated over the air with EAS Update.
Updated 2026-12-07.

## The four ways code goes out

| What you do | What it changes |
| --- | --- |
| Save a file while `npx expo start` runs | **Expo Go** on your phone, straight away (your laptop's code). Nothing else. |
| `git push` | GitHub, and Vercel redeploys the live **server** (and website) from `main`. The phone app doesn't change. |
| `eas update` | The installed **real app**, over the air (JavaScript-only changes). |
| `eas build` | A whole new **APK** to install (native changes). |

Over-the-air updates are only for the installed real app. Expo Go never
uses them: it always runs your laptop's code, so it already has every
change you've saved.

## Testing in Expo Go (local)

1. Project root: `npm start` (the local server, port 4444).
2. `mobile/`: `npx expo start`, then scan the QR code with Expo Go.

In development the app talks to the local server, not Vercel. Item
photos go to the deployed API instead while
`EXPO_PUBLIC_DEV_PHOTO_API_URL` is set in `mobile/.env` (this laptop
can't reach Cloudflare R2; see the comment in `mobile/.env.example`). That
needs the local server to share the deployed database and `JWT_SECRET`.

Expo Go only has Expo's own native code, so the **phone cut-out** (our
`garment-cutout` module) doesn't run there: item photos fall back to
Cloudflare's cut-out, and your own stickers are added as the whole photo.
Everything else works the same as the real app.

## Everyday changes: send an update (no rebuild)

Screens, styles, logic, text, fonts, images used in screens - anything in
JavaScript.

1. Commit the changes.
2. If the change needs the server too (a new field, a new rule), **push
   first and wait for Vercel to show Ready** - otherwise the updated app
   can send things the live server still refuses.
3. From `mobile/` run:

   ```
   npx eas-cli@latest update --channel preview --environment preview --platform android --message "What changed" --non-interactive
   ```

   Always include `--platform android`: without it, it also tries to build
   for web and fails (react-native-web isn't installed).
4. On the phone: open the app, close it fully, open it again. The first
   open downloads the update in the background; the second runs it.

Updates only reach builds with the same runtime version, which is the
app's `version` in `mobile/app.json` (currently **`1.3.0`**). An update
sent before the 1.3.0 APK is installed doesn't reach the older app.

## When a new build is needed

Only when something native changes:

- adding or upgrading a package with native code (`npx expo install`
  packages often are - e.g. gesture handler, Reanimated, expo-file-system),
  our own `mobile/modules/garment-cutout`, or an Expo SDK upgrade
- changing `app.json`: icon, splash screen, permissions, plugins, name,
  `version`

When you build, also raise `version` in `app.json` (e.g. 1.3.0 -> 1.4.0),
so updates for the new build don't reach older ones that lack its native
code.

From `mobile/`, after committing:

```
npx eas-cli@latest build -p android --profile preview --non-interactive --no-wait
```

It queues on Expo's servers (can take a while on the free plan). When
it's finished, open the build's page on the phone (or scan its QR code),
tap **Install**, and allow installs from the browser if Android asks.
It installs over the existing app (same signing key, kept on Expo).

Keep code shrinking off (`expo-build-properties` in `app.json`:
`enableMinifyInReleaseBuilds` / `enableShrinkResourcesInReleaseBuilds`
false) - with it on, the phone cut-out (ML Kit) crashes.

## Environment variables

- **Expo (EAS, `preview` environment)**: nothing is required. The app uses
  the live API (`https://wearable-psi.vercel.app/api`) unless
  `EXPO_PUBLIC_API_URL` is set. Item photos need no settings here: the app
  gets short-lived upload links from the API.
- **Vercel**: all the secrets - `MONGO`, `JWT_SECRET`, Gemini
  (`GEMINI_API_KEY`, `GEMINI_MODEL`), Cloudflare R2 (`R2_ACCOUNT_ID`,
  `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`), the cut-out
  Worker (`CUTOUT_WORKER_URL`, `CUTOUT_WORKER_KEY`) and `MET_CONTACT`
  (weather). Never put these in Expo; the app talks to the Vercel API,
  which uses them. Changing one needs a redeploy to take effect, and
  changing `JWT_SECRET` logs everyone out.
- **Local (`server/.env`, `mobile/.env`)**: the same server secrets for
  the local server; `EXPO_PUBLIC_DEV_PHOTO_API_URL` (development only)
  for the phone app.

## Links

- Project on Expo: https://expo.dev/accounts/kahg1001s-team/projects/loved-worn-seen
- Builds: the project's **Builds** tab, or `npx eas-cli@latest build:list --platform android --limit 3` from `mobile/`.
- Current build (1.3.0, finished 2026-12-07, commit 6d12aff): https://expo.dev/artifacts/eas/gv0r5DMQLfQ46bk--TLVOgDbMyq11twmk3GIXFtse44.apk

## Gotchas we've hit

- **"Unmatched route" on a fresh install**: the app opens at `/` (Today),
  which is hidden while logged out. Fixed by `redirectTo` on the
  `Stack.Protected` in `mobile/src/app/_layout.jsx` (logged out -> Log in).
  In Expo Go you're usually logged in, so test logged-out launches on a
  real build too.
- **Duplicate permissions in `app.json`**: `expo update:configure` added
  them a second time; check `app.json` after running it.
- **`StyleSheet.absoluteFillObject` doesn't exist** in this React Native
  (0.88) - spreading it silently does nothing. Use `StyleSheet.absoluteFill`.
- **The phone cut-out history** (it was once parked on a `phone-cutout`
  branch; it's on `main` now): `context/phone-cutout-plan.md`.
