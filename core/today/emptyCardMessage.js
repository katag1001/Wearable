// core/today/emptyCardMessage.js
//
// TODAY-EMPTY #11 (new file): the words on Today's empty card (no outfit
// on show - mobile OutfitPicker). They live in shared/todayMessages.json
// ("emptyCard"), so they can be edited without touching code. One of each
// list a day, the same all day (as the weather notice - weatherNotice.js).

import messages from "../../shared/todayMessages.json";
import { dayNumber } from "./weatherNotice.js";

// As the server's bands (todaySelectionService weatherBandOf): the day's
// average, cold below 10C, hot above 20C.
const COLD_BELOW = 10;
const HOT_ABOVE = 20;

const forDay = (list, date) => (list?.length ? list[dayNumber(date) % list.length] : null);

// "cold" | "mild" | "hot" for a day's { min, max }, or null without one.
export const weatherBandOf = (weather) => {
  if (typeof weather?.min !== "number" || typeof weather?.max !== "number") return null;

  const average = (weather.min + weather.max) / 2;

  if (average < COLD_BELOW) return "cold";
  if (average > HOT_ABOVE) return "hot";
  return "mild";
};

// { title, text } for the card. `kind`: "firstPiece" (no clothes yet),
// "fewPieces" (some, not enough) or "weather" (nothing fits today's
// weather - `band` picks the title; none known, a plain one).
export const emptyCardMessage = ({ kind, band = null, date = new Date() }) => {
  const card = messages.emptyCard;

  if (kind === "weather") {
    return {
      title: forDay(card.weather[band] ?? card.weather.any, date),
      text: forDay(card.weatherText, date),
    };
  }

  return forDay(card[kind], date) ?? { title: "", text: "" };
};
