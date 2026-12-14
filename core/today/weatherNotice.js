// core/today/weatherNotice.js
//
// The message Today shows when not all of today's outfits fit the
// weather. The server decides the notice ({ level: "noneFit" | "someFit",
// band: "cold" | "mild" | "hot" } - server/services/todaySelectionService.js);
// the words are in shared/todayMessages.json, so they can be edited
// without touching code. WEATHER-NOTES: was "few" | "shopping".

import messages from "../../shared/todayMessages.json";

// The same message all day (no reshuffle on every reload): the day picks
// one of the band's messages.
// TODAY-EMPTY #11: exported (Today's empty card picks its words the same way).
export const dayNumber = (date) =>
  Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);

// The text for today's notice, or null. WEATHER-NOTES: only "noneFit" and
// "someFit" have words now - a list saved before with "few" / "shopping"
// shows nothing.
export const weatherNoticeText = (notice, date = new Date()) => {
  const options = messages[notice?.level]?.[notice?.band];

  if (!options?.length) return null;

  return options[dayNumber(date) % options.length];
};

// WEATHER-NOTES (new): a Today outfit's key (its Today entry, else its
// outfit) - to tell which outfit the notice sits on.
export const todayOutfitKey = (outfit) =>
  outfit ? String(outfit._id ?? outfit.matchId?._id ?? "") || null : null;

// WEATHER-NOTES (new): the key of the outfit today's notice sits on, or
// null: "noneFit" - the first outfit; "someFit" - the first one that
// doesn't fit today (the server puts those after the ones that do).
// Lists saved before fitsToday existed read as all fitting.
export const noticeOutfitKey = (notice, outfits) => {
  if (!notice || !outfits?.length) return null;

  if (notice.level === "noneFit") return todayOutfitKey(outfits[0]);

  if (notice.level === "someFit") {
    return todayOutfitKey(outfits.find((outfit) => outfit?.fitsToday === false));
  }

  return null;
};
