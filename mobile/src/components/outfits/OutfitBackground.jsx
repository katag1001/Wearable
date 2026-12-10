// An arranged outfit's background (decorations.js): fills the space it's
// put in (the whole space the outfit has - drawn before the outfit, so
// it's behind every piece), with rounded corners. `background`: { colour } or
// { source }, or null for nothing.

import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

import { gridCard } from "../../theme/soft";

export const OutfitBackground = ({ background }) => {
  if (!background) return null;

  return (
    <View style={styles.fill} pointerEvents="none">
      {background.colour ? (
        <View style={[styles.image, { backgroundColor: background.colour }]} />
      ) : null}
      {background.source ? (
        <Image source={background.source} style={styles.image} contentFit="cover" />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  // Spelled out: this React Native has no StyleSheet.absoluteFillObject
  // (spreading it adds nothing), only StyleSheet.absoluteFill.
  fill: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: gridCard.radius, // OVERHAUL #11: was radii.tile (20)
    borderCurve: "continuous",
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
  },
});
