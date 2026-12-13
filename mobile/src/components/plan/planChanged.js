// mobile/src/components/plan/planChanged.js
//
// Plans made on another screen, for the screens they go back to. In
// memory, like outfitsChanged.js; each screen checks its own when it comes
// back into view.
//  - Today: "today itself was planned" - the server wore the outfit
//    straight away, so Today fetches its list again.
//  - the Plan tab: "a day was just planned" (Build your own / Generate / Search) -
//    it reloads its plans and plays the bubbles.

let todayChanged = false;
let plannedDate = null;
// TODAY-EMPTY #5 (new): today was planned from Today's empty card - Today
// plays the bubbles when it's back (as wearing an outfit there does).
let todayCelebrate = false;

// A plan was saved for `date` ("YYYY-MM-DD"); `today`: that's today.
// TODAY-EMPTY #5: `celebrate`: Today plays the bubbles too.
export const markPlanChanged = ({ date = null, today = false, celebrate = false } = {}) => {
  todayChanged = todayChanged || today;
  todayCelebrate = todayCelebrate || (today && celebrate);
  if (date) plannedDate = date;
};

// Whether `screen` ("today") should reload - once.
export const takePlanChanged = (screen) => {
  if (screen !== "today") return false;

  const changed = todayChanged;
  todayChanged = false;

  return changed;
};

// TODAY-EMPTY #5 (new): whether Today should play the bubbles - once.
export const takeTodayCelebrate = () => {
  const celebrate = todayCelebrate;
  todayCelebrate = false;

  return celebrate;
};

// The day just planned, once (the Plan tab), or null.
export const takePlannedDate = () => {
  const date = plannedDate;
  plannedDate = null;

  return date;
};
