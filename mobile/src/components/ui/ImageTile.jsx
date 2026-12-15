// A picture on pearl (the item background, a hue-free warm white),
// optionally tappable and selectable (just the selected tick,
// ui/SelectedTick - no ring). Squeezes when pressed. Without a source it shows
// `placeholder` text instead. `onLongPress`: holding it down (e.g. to delete).

// expo-image, as everywhere else photos show: React Native's own Image
// didn't load our photos (sent with the login token) in Expo Go.
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";

import { colors } from "../../theme/tokens";
import { cardCorner, space, type } from "../../theme/soft";
import { PressableScale } from "../soft/PressableScale";
import { SelectedTick } from "./SelectedTick";

export const ImageTile = ({
  source,
  label,
  placeholder,
  selected = false,
  onPress,
  onLongPress,
  aspectRatio = 1,
  resizeMode = "cover",
  style,
}) => {
  const content = (
    <>
      {source ? (
        <Image source={source} style={styles.image} contentFit={resizeMode} />
      ) : (
        <Text style={styles.placeholder}>{placeholder}</Text>
      )}

      {selected ? <SelectedTick /> : null}
    </>
  );

  const tileStyle = [styles.tile, { aspectRatio }, style];

  if (!onPress) {
    return <View style={tileStyle}>{content}</View>;
  }

  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={tileStyle}
    >
      {content}
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  tile: {
    borderRadius: cardCorner /* CARD-CORNER: was radii.tile */,
    borderCurve: "continuous",
    backgroundColor: colors.itemBackground,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  placeholder: {
    ...type.caption,
    textAlign: "center",
    padding: space.xs,
  },
});
