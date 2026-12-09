// The app's boot sequence and top-level navigation.
//
// 1. The splash screen stays up while saved data loads from the device
//    (useStorageReady), the fonts load and the saved login is checked
//    (useAuthSession).
// 2. Then one of three areas opens, decided by Stack.Protected:
//    logged out -> (auth); logged in but quiz not done -> style-quiz;
//    otherwise -> (tabs). When the login changes, the router moves to
//    the area that's now allowed.

import { useEffect } from "react";
import {
  Inter_300Light,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  useFonts,
} from "@expo-google-fonts/inter";
import { InstrumentSerif_400Regular_Italic } from "@expo-google-fonts/instrument-serif";
import { SplashScreen, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { configureCore } from "@core/config.js";
import { PagedCacheProvider } from "@core/cache/PagedCacheProvider.jsx";

import { SessionProvider, useSession } from "../auth/SessionProvider";
import { DialogHost } from "../components/soft/Dialog";
import { WORD_FONT_FILES } from "../components/outfits/words";
import { Button, EmptyState, Screen } from "../components/ui";
import { useDailyOutfitReminders } from "../notifications/useDailyOutfitReminders";
import { API_URL, DEV_PHOTO_API_URL } from "../platform/config";
import { prepareGarmentCutout, registerCutoutNotice } from "../platform/garmentCutout";
import { storage } from "../platform/storage";
import { useStorageReady } from "../platform/useStorageReady";

SplashScreen.preventAutoHideAsync();

// Before any screen uses core/. Storage is read only once it's loaded.
configureCore({
  apiUrl: API_URL,
  // Development only, when set (platform/config.js).
  photoApiUrl: DEV_PHOTO_API_URL,
  storage,
});

// TESTING ONLY: tell the user when Cloudflare removed a background
// (context/before-launch.md, "Must take out").
registerCutoutNotice();

// Shown instead of a blank screen if any screen crashes.
export function ErrorBoundary({ error, retry }) {
  console.error("Screen crashed:", error);

  return (
    <Screen scroll={false} edges={["top", "bottom"]}>
      <EmptyState
        title="Something went wrong"
        text="Sorry - that screen hit a problem."
      >
        <Button label="Try again" onPress={retry} />
      </EmptyState>
    </Screen>
  );
}

export default function RootLayout() {
  const storageReady = useStorageReady();
  // The soft look's fonts (theme/soft.js). If they fail to load, the app
  // carries on with the system font.
  const [fontsLoaded, fontError] = useFonts({
    Inter_300Light,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    InstrumentSerif_400Regular_Italic,
    // Words added to outfits (components/outfits/words.js).
    ...WORD_FONT_FILES,
  });

  if (!storageReady || (!fontsLoaded && !fontError)) {
    return null;
  }

  // Gesture handler's root, round everything (the outfit builder's canvas
  // - components/outfits/ArrangeCanvas).
  return (
    <GestureHandlerRootView style={styles.root}>
      <SessionProvider>
        <RootNavigator />
      </SessionProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { isCheckingToken, loggedIn, needsStyleQuiz } = useSession();

  useEffect(() => {
    if (!isCheckingToken) {
      SplashScreen.hide();
    }
  }, [isCheckingToken]);

  // Signed in: get the phone ready to cut out item photos (Android
  // downloads ML Kit's model the first time), so the first photo added
  // doesn't wait for it.
  useEffect(() => {
    if (loggedIn) {
      prepareGarmentCutout();
    }
  }, [loggedIn]);

  // The 8am "your outfit is ready" notifications: kept topped up while
  // signed in, cancelled on sign out, a tap opens Today
  // (src/notifications).
  useDailyOutfitReminders(isCheckingToken ? null : loggedIn);

  if (isCheckingToken) {
    return null;
  }

  return (
    <PagedCacheProvider loggedIn={loggedIn}>
      <Stack screenOptions={{ headerShown: false }}>
        {/* Opening the app at a page that isn't allowed (e.g. Today, at "/",
            while logged out) goes to the page that is - otherwise the
            router finds no page there and shows Unmatched route. */}
        <Stack.Protected
          guard={loggedIn && !needsStyleQuiz}
          redirectTo={loggedIn ? "/style-quiz" : "/login"}
        >
          {/* Every signed-in page is inside the tabs, so the tab bar is
              always there (app/(tabs)/(today,wardrobe,outfits,create,plan)). */}
          <Stack.Screen name="(tabs)" />
        </Stack.Protected>

        <Stack.Protected guard={loggedIn && needsStyleQuiz}>
          <Stack.Screen name="style-quiz" />
        </Stack.Protected>

        <Stack.Protected guard={!loggedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
      {/* The app's pop-ups (soft/Dialog's showDialog), over every page. */}
      <DialogHost />
      <StatusBar style="dark" />
    </PagedCacheProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
