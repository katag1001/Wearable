// A menu item as the house box (context/visual-language.md, like Today's
// note banner): translucent white, a light top rim, no border. A small dot
// in `tint`, then a light name over a small-caps line (`text`), and
// a muted arrow (`arrow={false}` hides it). Squeezes when pressed.

import Feather from "@expo/vector-icons/Feather";
import { StyleSheet, Text, View } from "react-native";

import { houseBox, iconSizes, ink, space, type } from "../../theme/soft";
import { PressableScale } from "../soft/PressableScale";

const DOT = 7;

export const ListRow = ({ label, text, tint, onPress, arrow = true }) => (
  <PressableScale
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityHint={text}
    style={styles.box}
  >
    {/* OVERHAUL #29: no coloured dot for now (colour comes back later).
        Was: {tint ? <View style={[styles.dot, { backgroundColor: tint }]} /> : null} */}

    <View style={styles.words}>
      <Text style={styles.label}>{label}</Text>
      {text ? <Text style={styles.text}>{text}</Text> : null}
    </View>

    {arrow ? <Feather name="arrow-right" size={iconSizes.small} color={ink.muted} /> : null}
  </PressableScale>
);

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingVertical: space.md,
    paddingHorizontal: space.md,
    ...houseBox,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
  },
  words: {
    flex: 1,
    gap: space.xxs,
  },
  label: type.menuLabel,
  text: type.menuText,
});
