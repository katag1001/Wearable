// The top milk panel of the Plan tab's Build your own and Generate
// screens: the back arrow, the title and the + (plan this outfit - faded
// while `canAdd` is false, the bubble while `adding`) on one line, then
// the day's date and weather (PlanDayHeader).

import { StyleSheet, Text, View } from "react-native";

import { BackButton } from "../soft/BackButton";
import { BubbleLoader } from "../soft/BubbleLoader";
import { IconButton } from "../soft/IconButton";
import { TopPanel } from "../soft/Panels";
import { iconSizes, space, type } from "../../theme/soft";
import { PlanDayHeader } from "./PlanDayHeader";

export const PlanScreenTop = ({ title, date, dayWeather, canAdd, adding, onAdd }) => (
  <TopPanel>
    <View style={styles.bar}>
      <BackButton />
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {adding ? (
        <BubbleLoader size={iconSizes.regular} fill={false} />
      ) : (
        <IconButton icon="plus" label="Add to this day" onPress={onAdd} disabled={!canAdd} />
      )}
    </View>

    <PlanDayHeader date={date} dayWeather={dayWeather} />
  </TopPanel>
);

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  title: {
    ...type.menuTitle,
    flex: 1,
  },
});
