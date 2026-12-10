// The selected state for a tile: a plain ring just inside its rounded
// edge, in the selection colour. Fills its parent, which should clip
// (overflow hidden) and pass its corner `radius`.

import { StyleSheet, View } from "react-native";

import { selection } from "../../theme/soft";

// OVERHAUL #4: was a fixed 3.
const WIDTH = selection.ringWidth;

export const SelectionHalo = ({ radius }) => (
  <View
    style={[styles.ring, { borderRadius: radius }]}
    pointerEvents="none"
  />
);

const styles = StyleSheet.create({
  ring: {
    ...StyleSheet.absoluteFill,
    borderWidth: WIDTH,
    borderColor: selection.ring,
  },
});
