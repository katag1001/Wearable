// Whether the login screen offers "Forgot password?"
// (context/account-and-passwords-plan.md Part 5).
//
// The reset emails need a domain verified in Resend. Until then the server
// can only email the Resend account's own address, so testers would ask
// for a code that never arrives. So for now it shows only in development
// (Expo Go / dev builds), never in the APK or an eas update.
//
// BEFORE LAUNCH (context/before-launch.md): once the domain is verified
// and the server's EMAIL_FROM uses it, set this to `true` and send an eas
// update.
export const SHOW_FORGOT_PASSWORD = __DEV__;
