// core/plan/planOccasions.js
//
// What a planned day's recommendations are for: a plan ("Workday"), a
// single tag, or one of the user's collections (context/collections.md). The plans and the tags behind them are in
// shared/planOccasions.json - the user only ever sees the plan's name.
// Recommendations are only outfits with one of the tags
// (server/controllers/planControllers.js suggestForDay).

import planOccasions from "../../shared/planOccasions.json";
import { tagGroups } from "../constants/optionsBank.js";
import { getPreferences } from "../api/preferences.js";
import { todayTagFor } from "../today/todayInfo.js";
import { collectionIdOfDay } from "../collections/collectionRules.js";
import { dayOfWeekOf } from "../utils/dates.js";

export const PLAN_OCCASIONS = planOccasions;

// Every tag, in the tag pickers' order.
export const ALL_TAGS = tagGroups.flatMap(({ tags }) => tags);

// "plan", "tag" or "collection" - how the day's outfits are picked.
export const CHOOSE_BY = [
  { key: "plan", label: "By plan" },
  { key: "tag", label: "By tag" },
  { key: "collection", label: "By collection" },
];

// The tags a choice stands for: a plan's tags, or the tag itself (none
// for a collection - its id is the choice).
export const tagsFor = (chooseBy, choice) => {
  if (!choice || chooseBy === "collection") return [];
  if (chooseBy === "tag") return [choice];

  return PLAN_OCCASIONS.find((plan) => plan.name === choice)?.tags ?? [];
};

// The day's choice from the weekly preferences - what a planned day's
// recommendations start on: { tag (the default tag if none), collectionId
// (when the weekday defaults to a collection, else null) }.
export const fetchChoiceForDay = async (planDate) => {
  try {
    const { data: preferences } = await getPreferences();
    const value = preferences?.[dayOfWeekOf(planDate)];
    const collectionId = collectionIdOfDay(value);
    const known = (preferences?.collections || []).some((collection) => collection._id === collectionId);

    return { tag: todayTagFor(value), collectionId: known ? collectionId : null };
  } catch (err) {
    console.error("Failed to fetch the weekly preferences:", err);

    return { tag: todayTagFor(null), collectionId: null };
  }
};
