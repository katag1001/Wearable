import { useEffect, useState } from "react";

import { fetchPlans } from "../api/plan.js";
import { lastPlannableDate, plannableDays } from "../plan/calendar.js";
import { getTodayDate } from "../utils/dates.js";

/*
 * The Plan tab's days: every plannable day (core/plan/calendar.js) with a
 * mark on the planned ones, every plan in that time (loaded once, so
 * picking a day shows its plan straight away), and the day picked - today
 * to start with. `reload` after a plan changes; `setPlan(date, plan|null)`
 * changes one day's plan in place (after saving it); `planOn(date)` is
 * any day's plan (or null).
 */
export const usePlanDates = () => {
  const today = getTodayDate();
  const lastDate = lastPlannableDate(today);

  const [selected, setSelected] = useState(today);
  const [plans, setPlans] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    try {
      setPlans(await fetchPlans(today, lastDate));
      setError(null);
    } catch (err) {
      console.error("Failed to load plans:", err);
      setError("Couldn't load your plans.");
    } finally {
      setLoaded(true);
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

  const planOn = (date) => plans.find((entry) => entry.date === date) ?? null;

  const setPlan = (date, plan) =>
    setPlans((prev) => [
      ...prev.filter((entry) => entry.date !== date),
      ...(plan ? [plan] : []),
    ]);

  return {
    today,
    days,
    selected,
    select: setSelected,
    isToday: selected === today,
    // The picked day's plan ({ date, outfit: { matchId }, footwear }) or null.
    plan: planOn(selected),
    planOn,
    setPlan,
    loaded,
    error,
    reload: load,
  };
};
