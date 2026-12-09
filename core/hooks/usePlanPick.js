import { useState } from "react";

import { getErrorMessage } from "../api/errors.js";
import { planDay } from "../api/plan.js";
import { savePlannedWorn } from "../plan/plannedWorn.js";
import { forgetPlanSuggestions } from "../plan/suggestionsMemory.js";

/*
 * Search, from the Plan tab: planning an outfit picked from the outfits
 * list for `date`, with the shoe shown on its card (the outfit's first
 * shoe - the server's `cardShoe`), or none. `pick(match)` resolves true
 * once planned; taps while one is saving are ignored. The outfit screen's
 * Plan passes the day it picked instead (`pick(match, forDate)`).
 */
export const usePlanPick = ({ date }) => {
  const [planning, setPlanning] = useState(false);
  const [error, setError] = useState(null);

  const pick = async (match, forDate = date) => {
    if (planning || !match?._id) return false;

    setPlanning(true);
    setError(null);

    try {
      const { plannedWorn } = await planDay({
        date: forDate,
        matchId: match._id,
        footwearId: match.cardShoe?._id ?? null,
      });

      // Today's own plan was worn straight away (core/plan/plannedWorn.js).
      if (plannedWorn) savePlannedWorn(plannedWorn);
      // Planned outfits are left out of nearby days: Generate searches again.
      forgetPlanSuggestions();

      return true;
    } catch (err) {
      console.error("Failed to plan the outfit:", err);
      setError(`Couldn't plan this outfit: ${getErrorMessage(err, err.message)}`);
      return false;
    } finally {
      setPlanning(false);
    }
  };

  return { pick, planning, error };
};
