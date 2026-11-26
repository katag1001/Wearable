// core/plan/suggestionsMemory.js
//
// The Plan tab's Generate, remembered for as long as the app is open (in
// memory only - never saved): each search's outfits and where the user had
// swiped to, by day + weather + plan/tag; each day's own tag; and the last
// "By plan | By tag" pick. So going back to a search already done - another
// day, or Build your own and back - shows it straight away.
//
// Forgotten (forgetPlanSuggestions) when an outfit is planned (planned
// outfits are left out of nearby days) or outfits change elsewhere.

// requestKey -> { outfits, index }
const results = new Map();
// date -> the day's tag (or null)
const dayTags = new Map();
// { chooseBy, choice } last picked, or null
let lastPick = null;

export const rememberedResult = (key) => results.get(key) ?? null;

export const rememberResult = (key, outfits, index = 0) => {
  results.set(key, { outfits, index });
};

// Where the user has swiped to in a remembered search.
export const rememberIndex = (key, index) => {
  const entry = results.get(key);

  if (entry) entry.index = index;
};

export const hasDayTag = (date) => dayTags.has(date);
export const rememberedDayTag = (date) => dayTags.get(date) ?? null;
export const rememberDayTag = (date, tag) => dayTags.set(date, tag ?? null);

export const rememberedPick = () => lastPick;
export const rememberPick = (chooseBy, choice) => {
  lastPick = { chooseBy, choice };
};

// The searches go; the tags and the last pick stay (they don't change).
export const forgetPlanSuggestions = () => {
  results.clear();
};
