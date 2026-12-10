// The tick on anything picked from a grid - style images, clothes, outfit cards in select mode: a small white bubble in the top
// left corner with a check, over the selection ring (soft/SelectionHalo).
// `checked={false}` is the empty bubble with a soft shadow, for a card that
// can be picked. Place it inside the tile; it positions itself.

import Feather from "@expo/vector-icons/Feather";
import { StyleSheet, View } from "react-native";

import { iconSizes, lines, radii, selection, space, surface } from "../../theme/soft";

const SIZE = 24;

export const SelectedTick = ({ checked = true }) => (
  <View style={[styles.tick, !checked && styles.empty]} pointerEvents="none">
    {/* OVERHAUL #4: the check was ink.main on a white bubble. */}
    {checked ? <Feather name="check" size={iconSizes.tiny} color={selection.tickIcon} /> : null}
  </View>
);

const styles = StyleSheet.create({
  tick: {
    position: "absolute",
    top: space.xs,
    left: space.xs,
    width: SIZE,
    height: SIZE,
    // OVERHAUL #4: an ink square (was radii.pill, surface.white).
    borderRadius: radii.button,
    backgroundColor: selection.tickFill,
    // No shadow when ticked: on a bubble this small the soft drop shadow
    // showed as a stray circle under it.
    alignItems: "center",
    justifyContent: "center",
  },
  // OVERHAUL #4: an empty white square with a hairline (was a white
  // bubble with shadows.tick).
  empty: {
    backgroundColor: surface.white,
    borderWidth: 1,
    borderColor: lines.hairline,
  },
});
