// core/today/cachedTodayWeather.js
//
// Today's weather from the forecast cache, as the server builds today's
// list from it (createTodayOnce.js todayWeatherParams) - for changes made
// away from the Today tab that Today needs to check (an outfit rebuild,
// an outfit's items edited). Null without a forecast for today.

import { getSeason } from "../utils/dates.js";
import { getTodayWeatherEntry } from "../weather/weatherCache.js";
import { todayWeatherParams } from "./createTodayOnce.js";

export const cachedTodayWeatherParams = () => {
  const entry = getTodayWeatherEntry();

  if (!entry) return null;

  return todayWeatherParams(entry.weather, getSeason(new Date(), entry.location?.latitude));
};
