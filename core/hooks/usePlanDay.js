import { useMemo, useState } from "react";

import { getErrorMessage } from "../api/errors.js";
import { changePlanShoe, removePlan } from "../api/plan.js";
import { forgetPlanSuggestions } from "../plan/suggestionsMemory.js";
import { usePlanFootwear } from "./usePlanFootwear.js";

/*
 * One day's plan on the Plan tab: changing its shoe or removing it.
 * `plan` ({ date, outfit: { matchId }, footwear } or null) comes from
 * usePlanDates, so picking a day needs no loading; `onChange(plan|null)`
 * hands back the day's plan once a change is saved. Changing the outfit
 * is a new plan (usePlanSuggestions / PlanBuilder). `weather`: the day's
 * (useDayWeather), for ranking the shoes in Change shoes.
 */
export const usePlanDay = ({ date, plan, weather, onChange }) => {
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const outfits = useMemo(() => (plan ? [plan.outfit] : []), [plan]);
  const footwear = usePlanFootwear({ outfits, weather, tags: [] });

  // Resolves true once saved.
  const run = async (action, failure) => {
    setSaving(true);
    setError(null);

    try {
      await action();
      return true;
    } catch (err) {
      console.error(failure, err);
      setError(`${failure} ${getErrorMessage(err, err.message)}`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const changeShoe = (shoe) =>
    run(async () => {
      await changePlanShoe(date, shoe?._id ?? null);
      onChange(plan && { ...plan, footwear: shoe ?? null });
    }, "Couldn't change the shoes.");

  const remove = () =>
    run(async () => {
      await removePlan(date);
      // The outfit can be suggested for nearby days again.
      forgetPlanSuggestions();
      onChange(null);
    }, "Couldn't remove the plan.");

  return {
    plan,
    error,
    saving,
    footwear,
    changeShoe,
    remove,
  };
};
