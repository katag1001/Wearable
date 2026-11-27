// A planned day's line, laid out like Today's header: the weekday over
// the date on the left, the weather icon and temperature over the season
// on the right ("Estimate · " in front past the forecast). For the Plan
// tab's top panel and the Build your own / Generate screens'.
// `dayWeather` is useDayWeather; it keeps the last reading while the next
// loads, so switching days doesn't flash.

import { StyleSheet, Text, View } from "react-native";

import { dayAndMonth, weekdayName } from "@core/plan/calendar.js";
import { temperatureText } from "@core/plan/dayWeather.js";
import { fromPlanDate, getSeason } from "@core/utils/dates.js";

import { WeatherIcon } from "../soft/WeatherIcon";
import { space, type } from "../../theme/soft";

export const PlanDayHeader = ({ date, dayWeather }) => (
  <View style={styles.header}>
    <View style={styles.column}>
      <Text style={styles.headline}>{weekdayName(date)}</Text>
      <Text style={styles.subline}>{dayAndMonth(date)}</Text>
    </View>

    {dayWeather.weather ? (
      <View style={[styles.column, styles.right]}>
        <View style={styles.temperature}>
          <WeatherIcon code={dayWeather.weather.code} />
          <Text style={styles.headline}>{temperatureText(dayWeather.weather)}</Text>
        </View>
        <Text style={styles.subline}>
          {dayWeather.weather.kind === "estimate" ? "Estimate · " : ""}
          {getSeason(fromPlanDate(date), dayWeather.latitude)}
        </Text>
      </View>
    ) : dayWeather.loading ? (
      <View style={[styles.column, styles.right, styles.waiting]}>
        <Text style={styles.subline}>Finding the weather</Text>
      </View>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: space.sm,
  },
  column: {
    gap: space.xxs,
    flexShrink: 1,
  },
  right: {
    alignItems: "flex-end",
  },
  // Level with the season line when there's no temperature yet.
  waiting: {
    justifyContent: "flex-end",
  },
  headline: type.todayHeadline,
  subline: type.todaySubline,
  temperature: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
});
