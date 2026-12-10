// The Plan tab's date strip, in the top panel: every plannable day from
// today, side by side, scrolling sideways. Each day is a white pill with
// its weekday ("Today" for today) and number, and a dot under the number
// when it's planned; the picked day is filled lavender. The month's short
// name sits above today and each month's 1st. `days` from usePlanDates
// (core/plan/calendar.js); `onSelect(date)` picks a day.

import { FlatList, StyleSheet, Text, View } from "react-native";

import { dayTitle } from "@core/plan/calendar.js";

import { calendarTints, radii, space, type } from "../../theme/soft";
import { PressableScale } from "../soft/PressableScale";

const DAY_WIDTH = 52;
const DAY_GAP = space.xs;

const Day = ({ day, selected, onPress }) => (
  <View style={styles.cell}>
    <Text style={styles.month}>{day.month ?? " "}</Text>
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${dayTitle(day.date)}${day.planned ? ", planned" : ""}`}
      accessibilityState={{ selected }}
      style={[styles.day, selected && styles.selected]}
    >
      {/* OVERHAUL #21: white words and dot on the picked (ink) day. */}
      <Text style={[styles.weekday, selected && styles.selectedText]} numberOfLines={1}>
        {day.weekday}
      </Text>
      <Text style={[styles.number, selected && styles.selectedText]}>{day.day}</Text>
      <View
        style={[styles.dot, day.planned && styles.plannedDot, day.planned && selected && styles.selectedDot]}
      />
    </PressableScale>
  </View>
);

export const DateStrip = ({ days, selected, onSelect }) => (
  <FlatList
    horizontal
    data={days}
    keyExtractor={(day) => day.date}
    renderItem={({ item }) => (
      <Day day={item} selected={item.date === selected} onPress={() => onSelect(item.date)} />
    )}
    getItemLayout={(_, index) => ({
      length: DAY_WIDTH + DAY_GAP,
      offset: (DAY_WIDTH + DAY_GAP) * index,
      index,
    })}
    extraData={selected}
    initialNumToRender={10}
    showsHorizontalScrollIndicator={false}
    // Runs to the panel's edges, the first day still on the gutter.
    style={styles.strip}
    contentContainerStyle={styles.content}
  />
);

const styles = StyleSheet.create({
  strip: {
    flexGrow: 0,
    marginHorizontal: -space.gutter,
  },
  content: {
    paddingHorizontal: space.gutter,
    paddingVertical: space.xxs,
  },
  cell: {
    width: DAY_WIDTH,
    marginRight: DAY_GAP,
    alignItems: "center",
    gap: space.xxs,
  },
  month: type.chipLabel,
  day: {
    width: DAY_WIDTH,
    alignItems: "center",
    paddingTop: space.xs,
    paddingBottom: space.xxs + 2,
    borderRadius: radii.tile,
    backgroundColor: calendarTints.day,
    borderWidth: StyleSheet.hairlineWidth, // OVERHAUL #21: new edge
    borderColor: calendarTints.edge,
  },
  selected: {
    backgroundColor: calendarTints.selected,
    borderColor: calendarTints.selected,
  },
  // OVERHAUL #21 (new).
  selectedText: {
    color: calendarTints.selectedText,
  },
  selectedDot: {
    backgroundColor: calendarTints.selectedText,
  },
  weekday: type.chipLabel,
  number: type.calendarDay,
  // Always there (empty when not planned), so every number sits level.
  dot: {
    width: 5,
    height: 5,
    marginTop: 3,
    borderRadius: radii.pill,
  },
  plannedDot: {
    backgroundColor: calendarTints.plannedDot,
  },
});
