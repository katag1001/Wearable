// core/wardrobe/saveAnalysedItem.js
//
// Saving an analysed item as it is, without opening its form - "Save all"
// when adding several items at once (core/hooks/useMultiPhotoAnalysis.js).
// It saves what the review form (useWardrobeItemForm, filled in from the
// analysis) would have saved had the user just pressed Save: the same
// starting fields, footwear's style from its colours, and the tights
// answer for clothing on the tights list.
//
// Resolves to { saved } (the saved item), or { missing } (["a type", ...]
// - see formatMissingFields) when the analysis left a required field
// empty, so the user has to fill it in. Throws if the save itself fails.

import { getInitialState } from "../clothes/uploadHelpers.js";
import { asksAboutTights, wearsWithTights } from "../matches/tights.js";
import { validateItem } from "./itemValidation.js";
import { saveWardrobeItem } from "./saveWardrobeItem.js";

// `fields`: the analysis' fields; `imageKey`: the item photo saved with it;
// `gender`: the user's (useUserGender) - it decides the tights question.
export const saveAnalysedItem = async ({ kind, fields, imageKey, gender }) => {
  const formData = { ...getInitialState(), ...fields, imageKey };

  // As useWardrobeItemForm: footwear's style comes from its colours.
  formData.styles = formData.colors.length > 1 ? "Patterned" : "Plain";

  if (kind === "clothing" && asksAboutTights(formData.subtype, gender)) {
    formData.wearWithTights = wearsWithTights(formData);
  }

  const validation = validateItem(formData, false);

  if (!validation.valid) return { missing: validation.missing };

  const saved = await saveWardrobeItem({ kind, item: null, formData, image: null });

  return { saved };
};
