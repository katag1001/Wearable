// The style quiz's colour and pattern grid: pattern across (plain to lots),
// colour down (neutrals to bold). One tap picks both levels (1-5 each). The
// message above says what the picked square means; its box keeps the same
// height whatever it says, so the grid never moves.

import { StyleSheet, Text, View } from "react-native";

import {
  styleGridLevels,
  styleGridMessage,
  styleGridQuestion,
} from "@core/constants/styleQuizOptions.js";

import { colors } from "../../theme/tokens";
import { houseBox, radii, space, type } from "../../theme/soft";
import { PressableScale } from "../soft/PressableScale";

// Room for three lines of the message, so it never pushes the grid.
const MESSAGE_LINES = 3;

const { colour: colourAxis, pattern: patternAxis } = styleGridQuestion;

export const StyleGrid = ({ colour, pattern, onChoose }) => (
  <View style={styles.wrap}>
    <View style={styles.message}>
      <Text style={styles.messageText} numberOfLines={MESSAGE_LINES} accessibilityLiveRegion="polite">
        {styleGridMessage(colour, pattern)}
      </Text>
    </View>

    <View style={styles.axisRow}>
      <View style={styles.sideColumn} />
      <View style={styles.axisLabels}>
        <Text style={styles.axisEnd}>{patternAxis.low}</Text>
        <Text style={styles.axisName}>{patternAxis.label}</Text>
        <Text style={styles.axisEnd}>{patternAxis.high}</Text>
      </View>
    </View>

    <View style={styles.body}>
      <View style={[styles.sideColumn, styles.sideLabels]}>
        <Text style={styles.axisEnd}>{colourAxis.low}</Text>
        <Text style={styles.axisName}>{colourAxis.label}</Text>
        <Text style={styles.axisEnd}>{colourAxis.high}</Text>
      </View>

      <View style={styles.grid}>
        {styleGridLevels.map((rowColour) => (
          <View key={rowColour} style={styles.row}>
            {styleGridLevels.map((cellPattern) => {
              const selected = rowColour === colour && cellPattern === pattern;

              return (
                <PressableScale
                  key={cellPattern}
                  onPress={() => onChoose(rowColour, cellPattern)}
                  accessibilityRole="button"
                  accessibilityLabel={`Colour ${rowColour} of 5, pattern ${cellPattern} of 5`}
                  accessibilityState={{ selected }}
                  style={[styles.cell, selected && styles.selected]}
                />
              );
            })}
          </View>
        ))}
      </View>
    </View>
  </View>
);

const SIDE = 64;

const styles = StyleSheet.create({
  wrap: {
    gap: space.sm,
  },
  message: {
    height: type.body.lineHeight * MESSAGE_LINES,
    justifyContent: "center",
  },
  messageText: {
    ...type.body,
    textAlign: "center",
  },
  axisRow: {
    flexDirection: "row",
  },
  axisLabels: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  body: {
    flexDirection: "row",
  },
  sideColumn: {
    width: SIDE,
  },
  sideLabels: {
    justifyContent: "space-between",
    paddingVertical: space.xxs,
    paddingRight: space.xs,
  },
  axisName: type.eyebrow,
  axisEnd: type.caption,
  grid: {
    flex: 1,
    gap: space.xs,
  },
  row: {
    flexDirection: "row",
    gap: space.xs,
  },
  cell: {
    flex: 1,
    aspectRatio: 1,
    ...houseBox,
    borderRadius: radii.input,
  },
  selected: {
    backgroundColor: colors.selected,
  },
});
