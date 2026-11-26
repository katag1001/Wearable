// mobile/src/components/plan/planChanged.js
//
// "Today itself was planned" for the Today tab: the server wore the
// outfit straight away, so Today fetches its list again when it comes
// back into view. In memory, like outfitsChanged.js. (The Plan tab
// reloads its own plans.)

let todayChanged = false;

// `today`: today itself was planned.
export const markPlanChanged = ({ today = false } = {}) => {
  todayChanged = todayChanged || today;
};

// Whether `screen` ("today") should reload - once.
export const takePlanChanged = (screen) => {
  if (screen !== "today") return false;

  const changed = todayChanged;
  todayChanged = false;

  return changed;
};
