import { useEffect, useRef, useState } from "react";

import { fetchPlans } from "../api/plan.js";
import { lastPlannableDate, shortDayTitle } from "../plan/calendar.js";
import { getTodayDate } from "../utils/dates.js";

/*
 * The days one outfit is planned for, from today on (the outfit screen's
 * Plan button): `dates` ("YYYY-MM-DD", soonest first) and `label` -
 * "Plan", "Planned for Fri 12 Dec", or "Planned for Fri 12 Dec +2" when
 * it's planned for more days. `reload` after coming back from planning.
 */
export const useOutfitPlans = (matchId) => {
  const [dates, setDates] = useState([]);
  const unmounted = useRef(false);

  const load = async () => {
    if (!matchId) return;

    const today = getTodayDate();

    try {
      const plans = await fetchPlans(today, lastPlannableDate(today));
      if (unmounted.current) return;

      setDates(
        plans
          .filter((plan) => String(plan.outfit?.matchId?._id) === String(matchId))
          .map((plan) => plan.date)
          .sort()
      );
    } catch (err) {
      // Just the plain "Plan" label.
      console.error("Failed to load the outfit's plans:", err);
    }
  };

  useEffect(() => {
    unmounted.current = false;
    load();

    return () => {
      unmounted.current = true;
    };
    // Once per outfit; reload() after changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId]);

  const label =
    dates.length === 0
      ? "Plan"
      : `Planned for ${shortDayTitle(dates[0])}${dates.length > 1 ? ` +${dates.length - 1}` : ""}`;

  return { dates, label, reload: load };
};
