import { useState } from "react";

import { getErrorMessage } from "../api/errors.js";
import { removePlan } from "../api/plan.js";
import { forgetPlanSuggestions } from "../plan/suggestionsMemory.js";

/*
 * One day's plan on the Plan tab: removing it. `plan` ({ date, outfit:
 * { matchId }, footwear } or null) comes from usePlanDates, so picking a
 * day needs no loading; `onChange(plan|null)` hands back the day's plan
 * once a change is saved. Changing the outfit (and its shoes) is a new
 * plan, from Build your own or Generate.
 */
export const usePlanDay = ({ date, plan, onChange }) => {
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  // Resolves true once removed.
  const remove = async () => {
    setSaving(true);
    setError(null);

    try {
      await removePlan(date);
      // The outfit can be suggested for nearby days again.
      forgetPlanSuggestions();
      onChange(null);
      return true;
    } catch (err) {
      console.error("Couldn't remove the plan.", err);
      setError(`Couldn't remove the plan. ${getErrorMessage(err, err.message)}`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  return { plan, error, saving, remove };
};
