// mobile/src/components/outfits/outfitHandoff.js
//
// Passing an outfit to the outfit screen (route params only carry
// strings), and the changes made there - edits, and outfits a mismatch
// deleted - back to the Today tab. Also the outfit whose items the pencil
// edits, to Build outfit, and what that edit became, back to the outfit
// screen (which switches to it) and to Today (which swaps it in). And the
// outfit the outfit screen's Plan plans (plan-outfit.jsx). In
// memory only - an outfit screen opened with nothing handed over just
// goes back.

let outfitToShow = null;
// matchId -> the fields changed on it.
let editedOutfits = {};
// Ids of outfits deleted there (a dislike or mismatch).
let removedOutfitIds = [];
// The outfit Build outfit edits, and what the edit became.
let outfitToEdit = null;
let outfitEditResult = null;
// [{ fromId, match, onList }] - an edit's outfit taking another's place
// on Today (onList false: off today's list).
let replacedOutfits = [];
// The outfit plan-outfit.jsx plans: { match, moveFrom }.
let outfitToPlan = null;

// PLAN-CHANGE: `moveFrom` - a day it's planned for, to move to the day
// picked (the outfit screen's Change). Null plans it for another day.
export const handOverOutfitToPlan = (match, moveFrom = null) => {
  outfitToPlan = { match, moveFrom };
};

// The outfit to plan (once) - { match, moveFrom } - or null.
// (PLAN-CHANGE: was just the match.)
export const takeOutfitToPlan = () => {
  const handed = outfitToPlan;

  outfitToPlan = null;

  return handed;
};

export const handOverOutfitToEdit = (match) => {
  outfitToEdit = match;
};

// The outfit to edit (once), or null.
export const takeOutfitToEdit = () => {
  const match = outfitToEdit;

  outfitToEdit = null;

  return match;
};

// `match`: the outfit the edit became; `shoe`: the pair picked, to show.
export const markOutfitEditResult = (match, shoe = null) => {
  outfitEditResult = { match, shoe };
};

// { match, shoe } (once), or null.
export const takeOutfitEditResult = () => {
  const result = outfitEditResult;

  outfitEditResult = null;

  return result;
};

export const markOutfitReplaced = (fromId, match, onList) => {
  replacedOutfits = [...replacedOutfits, { fromId: String(fromId), match, onList }];
};

// Every replacement since the last check, in order (once).
export const takeReplacedOutfits = () => {
  const replaced = replacedOutfits;

  replacedOutfits = [];

  return replaced;
};

// `footwear`: a shoe to show with the outfit (Today's pick), or none.
export const handOverOutfit = (match, footwear = null) => {
  outfitToShow = { match, footwear };
};

// { match, footwear } handed over (once), or null.
export const takeOutfit = () => {
  const outfit = outfitToShow;

  outfitToShow = null;

  return outfit;
};

export const markOutfitEdited = (matchId, fields) => {
  editedOutfits = {
    ...editedOutfits,
    [matchId]: { ...editedOutfits[matchId], ...fields },
  };
};

// { matchId: fields } changed since the last check (once).
export const takeEditedOutfits = () => {
  const edited = editedOutfits;

  editedOutfits = {};

  return edited;
};

export const markOutfitsRemoved = (matchIds) => {
  removedOutfitIds = [...new Set([...removedOutfitIds, ...matchIds.map(String)])];
};

// Ids deleted since the last check (once).
export const takeRemovedOutfits = () => {
  const removed = removedOutfitIds;

  removedOutfitIds = [];

  return removed;
};
