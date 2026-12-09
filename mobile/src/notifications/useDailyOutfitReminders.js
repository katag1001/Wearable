// mobile/src/notifications/useDailyOutfitReminders.js
//
// Keeps the 8am reminders (dailyOutfitReminder.js) going for the whole
// app - used once, in app/_layout.jsx:
// - signed in: every time the app comes to the front, the queue is topped
//   up to the next 14 days (only if notifications are allowed - asking is
//   Today's job, at the end of setup);
// - signed out: the reminders are cancelled;
// - tapping one opens Today.

import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";
import { AppState } from "react-native";

import {
  cancelDailyOutfitReminders,
  scheduleDailyOutfitReminders,
} from "./dailyOutfitReminder";

// Today's tab (app/(tabs)/(today,wardrobe,outfits,create,plan)/index.jsx).
const TODAY_HREF = "/(tabs)/(today)";

// signedIn is null while the saved login is still being checked: nothing
// happens until it's known.
export const useDailyOutfitReminders = (signedIn) => {
  useEffect(() => {
    if (signedIn === null) return undefined;

    if (!signedIn) {
      cancelDailyOutfitReminders();
      return undefined;
    }

    scheduleDailyOutfitReminders();

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") scheduleDailyOutfitReminders();
    });

    return () => subscription.remove();
  }, [signedIn]);

  // A tap while the app was already running. (One that starts the app
  // lands on Today anyway - it's the first page.)
  useEffect(() => {
    if (!signedIn) return undefined;

    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        if (response.notification.request.content.data?.opens === "today") {
          router.navigate(TODAY_HREF);
        }
      }
    );

    return () => subscription.remove();
  }, [signedIn]);
};
