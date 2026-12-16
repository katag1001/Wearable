// The bottom tabs: Today / Wardrobe / Outfits (the web header's Home /
// Clothes / Matches), Plan (a calendar to plan outfits for days ahead -
// mobile only) and + (add an item or build an outfit - a pop-up menu over
// the bar, soft/AddMenu, not a page). Profile is
// the person button on Today. Each tab is its own stack
// ((today,wardrobe,outfits,create,plan)/_layout.jsx), so the bar stays on every
// page. Outfit rebuilds after a preference change run in the background
// for all of them (OutfitRebuildProvider). In the soft look: a milk bar
// with no border, a faint shadow above, and the active tab on a lavender
// bubble. The app tour (src/tour) runs over all of it, tab bar included.

import { Tabs } from "expo-router";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AddMenu, TabButton, tabIcon } from "../../components/soft";
import { OutfitRebuildProvider } from "../../outfitRebuild/OutfitRebuildProvider";
import { ink, shadows, surface, type } from "../../theme/soft"; // LOOK-LOG #3: shadows -> lines; TAB-SHADOW: lines -> shadows
import { TourOverlay } from "../../tour/TourOverlay";
import { TourProvider } from "../../tour/TourProvider";

// Taller than the default bar (49), so the icon pill and the Inter labels
// have room. The phone's bottom inset is added on top.
const BAR_HEIGHT = 62;

// The app opens on Today. Every tab group has its own index page (shared
// routes), so "/" fits all five and, without this, the router picked
// Plan. `anchor` is Expo Router's name for the old initialRouteName.
export const unstable_settings = {
  anchor: "(today)",
};

// A tab's button, registered for the tour step that points at it.
const tourButton = (tourName) => (props) => <TabButton {...props} tourName={tourName} />;

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  // The + tab opens its pop-up menu instead of its page.
  const [addOpen, setAddOpen] = useState(false);
  const closeAdd = useCallback(() => setAddOpen(false), []);

  return (
    <OutfitRebuildProvider>
      <TourProvider>
        <View style={styles.page}>
          <Tabs
            // Android back goes to the anchor tab (Today) - same as before,
            // as Today is first, and Expo Router warns without it.
            backBehavior="initialRoute"
            screenOptions={{
              headerShown: false,
              // No dark ripple circle on tap.
              tabBarButton: (props) => <TabButton {...props} />,
              tabBarActiveTintColor: ink.main,
              tabBarInactiveTintColor: ink.soft, // LOOK-LOG #3: was ink.muted
              tabBarStyle: {
                height: BAR_HEIGHT + insets.bottom,
                paddingTop: 8,
                backgroundColor: surface.white, // LOOK-LOG #3: was surface.milk
                // TAB-SHADOW: the top milk panel's shadow, cast upwards, and
                // no line (LOOK-LOG #3's thin line on top: borderTopWidth
                // StyleSheet.hairlineWidth, borderTopColor lines.hairline).
                borderTopWidth: 0,
                boxShadow: shadows.tabBar,
                elevation: 0,
              },
              tabBarLabelStyle: {
                ...type.tabLabel,
                // A little space below lifts it clear of the bar's edge.
                marginBottom: 3,
              },
            }}
          >
            <Tabs.Screen
              name="(today)"
              options={{ title: "Today", tabBarIcon: tabIcon("sun") }}
            />
            <Tabs.Screen
              name="(wardrobe)"
              options={{
                title: "Wardrobe",
                tabBarIcon: tabIcon("hanger", "mci"),
                tabBarButton: tourButton("tab-wardrobe"),
              }}
            />
            {/* WARDROBE-MERGE #13: Outfits is now inside the Wardrobe tab, so
                its own tab is hidden (href: null). Was:
                options={{ title: "Outfits",
                  tabBarIcon: tabIcon("tshirt-crew-outline", "mci"),
                  tabBarButton: tourButton("tab-outfits") }} */}
            <Tabs.Screen
              name="(outfits)"
              options={{ title: "Outfits", href: null }}
            />
            <Tabs.Screen
              name="(plan)"
              options={{
                title: "Plan",
                tabBarIcon: tabIcon("calendar"),
                tabBarButton: tourButton("tab-plan"),
              }}
            />
            <Tabs.Screen
              name="(create)"
              options={{
                title: "Add",
                tabBarIcon: tabIcon("plus"),
                tabBarButton: tourButton("tab-create"),
              }}
              listeners={{
                tabPress: (event) => {
                  event.preventDefault();
                  setAddOpen(true);
                },
              }}
            />
          </Tabs>
          <AddMenu open={addOpen} onClose={closeAdd} bottom={BAR_HEIGHT + insets.bottom} />
          <TourOverlay />
        </View>
      </TourProvider>
    </OutfitRebuildProvider>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },
});
