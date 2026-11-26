import { useEffect, useState } from "react";

import { fetchPlans } from "../api/plan.js";
import { lastPlannableDate, plannableDays } from "../plan/calendar.js";
import { getTodayDate } from "../utils/dates.js";

/*
 * The Plan tab's date strip: every plannable day (core/plan/calendar.js),
 * a mark on the planned ones, and the day picked - today to start with.
 * `reload` after a plan changes.
 */
export const usePlanDates = () => {
  const today = getTodayDate();
  const lastDate = lastPlannableDate(today);

  const [selected, setSelected] = useState(today);
  const [plans, setPlans] = useState([]);
  const [error, setError] = useState(null);

  const load = async () => {
    try {
      setPlans(await fetchPlans(today, lastDate));
      setError(null);
    } catch (err) {
      console.error("Failed to load plans:", err);
      setError("Couldn't load your plans.");
    }
  };

  useEffect(() => {
    load();
    // Once; reload() after changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const days = plannableDays(today, {
    plannedDates: new Set(plans.map((plan) => plan.date)),
  });

  return {
    today,
    days,
    selected,
    select: setSelected,
    isToday: selected === today,
    error,
    reload: load,
  };
};
