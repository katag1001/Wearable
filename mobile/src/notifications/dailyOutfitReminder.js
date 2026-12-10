// mobile/src/notifications/dailyOutfitReminder.js
//
// The 8am "your outfit is ready" notification. These are local
// notifications: the phone schedules and shows them itself (no server,
// no push), even with the app closed, at 8am on the phone's own clock -
// so they follow the user's timezone and travel with them.
//
// A repeating notification always has the same text, so instead the next
// DAYS_AHEAD days are scheduled one by one, each with a different message
// (messages.js). Opening the app tops the queue up again
// (useDailyOutfitReminders.js); someone who stops opening it stops getting
// them after DAYS_AHEAD days. iPhone allows at most 64 waiting.
//
// Permission is asked once, at the end of setup, straight after the
// location question (Today, app/(tabs)/.../index.jsx). Turning them off
// is left to the phone's own settings.

import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { DAILY_OUTFIT_MESSAGES } from "./messages";

const HOUR = 8;
const DAYS_AHEAD = 14;

// Android's notification category - shown by name in the phone's settings.
// HIGH importance makes it pop up over the screen, not only sit in the tray.
const CHANNEL_ID = "daily-outfit";

// Every scheduled reminder's id starts with this, so they can be replaced
// without touching any other notification.
const ID_PREFIX = "daily-outfit-";

// True inside Expo Go, where creating a channel always fails (Expo Go's own
// notification code, not ours) - it's skipped there to keep the log clean.
const inExpoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

// Android 13+ only shows the permission question once a channel exists.
// A failure here is logged but never stops the permission question or the
// scheduling after it - without a channel Android falls back to its default.
const ensureChannel = async () => {
  if (Platform.OS !== "android" || inExpoGo) return;

  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Daily outfit",
      importance: Notifications.AndroidImportance.HIGH,
    });
  } catch (err) {
    console.error("Creating the notification channel failed:", err);
  }
};

// The messages in a random order, so the days in a row never repeat one.
const shuffled = (list) => {
  const copy = [...list];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const swap = copy[i];
    copy[i] = copy[j];
    copy[j] = swap;
  }

  return copy;
};

// 8am on each of the next DAYS_AHEAD days, starting today if 8am hasn't
// passed yet.
const upcomingTimes = () => {
  const now = new Date();
  const first = new Date(now);
  first.setHours(HOUR, 0, 0, 0);
  if (first <= now) first.setDate(first.getDate() + 1);

  return Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const time = new Date(first);
    time.setDate(first.getDate() + i);
    return time;
  });
};

export const cancelDailyOutfitReminders = async () => {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();

    await Promise.all(
      scheduled
        .filter((n) => n.identifier.startsWith(ID_PREFIX))
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
    );
  } catch (err) {
    console.error("Cancelling outfit reminders failed:", err);
  }
};

// Replaces the queue with a fresh DAYS_AHEAD days. Does nothing without
// permission.
export const scheduleDailyOutfitReminders = async () => {
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return;

    await ensureChannel();
    await cancelDailyOutfitReminders();

    const messages = shuffled(DAILY_OUTFIT_MESSAGES);

    await Promise.all(
      upcomingTimes().map((date, i) =>
        Notifications.scheduleNotificationAsync({
          identifier: `${ID_PREFIX}${i}`,
          content: {
            ...messages[i % messages.length],
            data: { opens: "today" },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date,
            channelId: CHANNEL_ID,
          },
        })
      )
    );
  } catch (err) {
    console.error("Scheduling outfit reminders failed:", err);
  }
};

// The permission question, only if it has never been answered (a "no"
// isn't asked again), then the reminders if allowed.
export const askForDailyOutfitReminders = async () => {
  try {
    await ensureChannel();

    const current = await Notifications.getPermissionsAsync();

    if (!current.granted && current.status === "undetermined") {
      await Notifications.requestPermissionsAsync();
    }

    await scheduleDailyOutfitReminders();
  } catch (err) {
    console.error("Asking for notifications failed:", err);
  }
};
