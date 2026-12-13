// core/api/today.js

import { api } from "./client.js";

// Today's outfits in today's order (ranked and capped on the server), and
// the outfit worn today if there is one - each as { matchId: <match> } -
// and the notice when few outfits fit the weather ({ level, band } or null;
// core/today/weatherNotice.js), and hasOutfits: whether the user has any
// outfits at all (true from a server too old to say).
// `todayStart` is the user's local midnight (ISO). The list is empty
// while the server is still building it.
export const fetchTodayOutfits = async (todayStart) => {
  const response = await api.get("/today/get", {
    params: { today_start: todayStart },
  });

  const data = response.data;

  // A server from before ranking moved there sends just the list.
  if (Array.isArray(data)) {
    return { outfits: data, wornToday: null, notice: null, hasOutfits: true };
  }

  return {
    outfits: Array.isArray(data?.outfits) ? data.outfits : [],
    wornToday: data?.wornToday ?? null,
    notice: data?.notice ?? null,
    hasOutfits: data?.hasOutfits ?? true,
    // TODAY-EMPTY #2: passed on (smallWardrobe was sent by the server but
    // dropped here, so "needs a few more pieces" never showed). Fewer than
    // 20 pieces; and how many clothes, or null from an older server.
    smallWardrobe: Boolean(data?.smallWardrobe),
    clothesCount: typeof data?.clothesCount === "number" ? data.clothesCount : null,
    // The collection today's list is from ({ _id, name }), or null for a
    // tag's (context/collections.md).
    collection: data?.collection ?? null,
  };
};

// Builds today's outfit list on the server from the day's temperature
// range and weekday (for the weekly
// tag) - once per day; a second
// call that day returns { alreadyBuilt: true }. `todayStart` is the
// user's local midnight (ISO), `todayDate` their local "YYYY-MM-DD" -
// planned days up to today are worn first; `plannedWorn` in the response
// is today's plan's undo values (core/plan/plannedWorn.js), or null.
export const createToday = async ({
  minTemp,
  maxTemp,
  todayStart,
  dayOfWeek,
  todayDate,
}) => {
  const response = await api.post("/today/create", {
    min_temp_today: minTemp,
    max_temp_today: maxTemp,
    today_start: todayStart,
    day_of_week: dayOfWeek,
    today_date: todayDate,
  });

  return response.data;
};

// Another tag for today, from the Today tab - today only. The server
// re-orders today's list for it, or builds it again when too few of its
// outfits have the tag (takes the same weather as createToday). Or, with
// `collectionId` in place of the tag, builds it again from that
// collection (context/collections.md). Resolves { rebuilt }; fetch the
// list again afterwards.
export const changeTodayTag = async ({
  tag,
  collectionId,
  minTemp,
  maxTemp,
  todayStart,
}) => {
  const response = await api.post("/today/tag", {
    ...(collectionId ? { collectionId } : { tag }),
    min_temp_today: minTemp,
    max_temp_today: maxTemp,
    today_start: todayStart,
  });

  return response.data;
};
