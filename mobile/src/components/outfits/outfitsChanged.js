// mobile/src/components/outfits/outfitsChanged.js
//
// Tells the Outfits list to refresh when it's shown again after an outfit
// was built on another screen. In memory only.

import { forgetPlanSuggestions } from "@core/plan/suggestionsMemory.js";

let outfitsChanged = false;

// Also forgets the Plan tab's remembered Generate searches, which may
// now be out of date.
export const markOutfitsChanged = () => {
  outfitsChanged = true;
  forgetPlanSuggestions();
};

// true (once) if an outfit was added since the last check.
export const takeOutfitsChanged = () => {
  const changed = outfitsChanged;

  outfitsChanged = false;

  return changed;
};
