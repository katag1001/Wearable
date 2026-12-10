// A bottom-tab icon in the soft look. The active tab sits on a small
// lavender bubble-pill (wash fill, faint iridescent edge, a light top
// edge); the tab bar fades between the two, so it eases in.
// `icon`: a Feather name, or a MaterialCommunityIcons one with iconSet "mci"
// (Feather has no clothing). Pass as tabBarIcon: tabIcon("sun") or
// tabIcon("hanger", "mci").

import Feather from "@expo/vector-icons/Feather";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { StyleSheet, View } from "react-native";

import { tabDot } from "../../theme/soft";

const SETS = { feather: Feather, mci: MaterialCommunityIcons };

// LOOK-LOG #3: the active tab has a tiny coloured dot under its icon in
// place of the lavender pill. Was:
//   <View style={[styles.pill, focused && styles.active]}>
//     <Icon name={icon} size={21} color={color} />
//   </View>
export const TabIcon = ({ icon, iconSet = "feather", focused, color }) => {
  const Icon = SETS[iconSet];
  return (
    <View style={styles.slot}>
      <Icon name={icon} size={20} color={color} />
      {/* OVERHAUL #2: the lavender dot under the active icon is out (colour
          comes back later, piece by piece). Was:
          <View style={[styles.dot, focused && styles.dotOn]} /> */}
    </View>
  );
};

export const tabIcon =
  (icon, iconSet) =>
  ({ focused, color }) => (
    <TabIcon icon={icon} iconSet={iconSet} focused={focused} color={color} />
  );

const styles = StyleSheet.create({
  // LOOK-LOG #3: was `pill` (52 x 28, radii.pill) and `active`
  // (accent.wash fill, shadows.tabBubble).
  // As tall as the tab bar's icon slot (28) so the label keeps its place.
  slot: {
    width: 52,
    height: 28,
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 3,
  },
  dot: {
    width: tabDot.size,
    height: tabDot.size,
    borderRadius: tabDot.size / 2,
  },
  dotOn: {
    backgroundColor: tabDot.colour,
  },
});
