// LOOK-LOG #3 (new file): the row of dots under Today's outfit (mock-up C),
// in place of the swipe deck's side arrows - one dot per outfit, the one on
// show a short dark bar, so it's clear there are more to swipe through.
// Past MAX_DOTS outfits the dots stand for stretches of the list, so the
// row never gets crowded. `index` past the end (a tag's or collection's
// "no more" card) lights no dot.
//
// For screen readers it's one adjustable control: swiping up or down on it
// goes to the next or previous outfit, as the arrows did.

import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { outfitDots } from "../../theme/soft";

const MAX_DOTS = 8;

export const OutfitDots = ({ count, index, onNext, onPrev }) => {
  if (count < 2) return null;

  const dots = Math.min(count, MAX_DOTS);
  const current =
    index >= count ? -1 : count <= MAX_DOTS ? index : Math.round((index * (dots - 1)) / (count - 1));

  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Outfits"
      accessibilityValue={{ text: index < count ? `${index + 1} of ${count}` : "No more" }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === "increment") onNext();
        if (nativeEvent.actionName === "decrement") onPrev();
      }}
    >
      {/* LOOK-LOG #6: the current one is the rainbow bar (RainbowBar). Was
          <View style={[styles.dot, styles.current]} /> - a dark bar. */}
      {/* LOOK-LOG #15: back to the plain dark bar - RainbowBar (#6) unused. */}
      {Array.from({ length: dots }, (_, i) => (
        <View key={i} style={[styles.dot, i === current && styles.current]} />
      ))}
    </View>
  );
};

// LOOK-LOG #6 (new): a short rounded bar filled with the bubble rainbow.
const RainbowBar = () => (
  <Svg width={outfitDots.currentWidth} height={outfitDots.size}>
    <Defs>
      <LinearGradient id="outfitDotsRainbow" x1="0" y1="0" x2="1" y2="0">
        {outfitDots.currentRun.map((colour, i, run) => (
          <Stop key={colour} offset={i / (run.length - 1)} stopColor={colour} />
        ))}
      </LinearGradient>
    </Defs>
    <Rect
      width={outfitDots.currentWidth}
      height={outfitDots.size}
      rx={outfitDots.size / 2}
      fill="url(#outfitDotsRainbow)"
    />
  </Svg>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: outfitDots.gap,
  },
  dot: {
    width: outfitDots.size,
    height: outfitDots.size,
    borderRadius: outfitDots.size / 2,
    backgroundColor: outfitDots.colour,
  },
  current: {
    width: outfitDots.currentWidth,
    backgroundColor: outfitDots.current,
  },
});
