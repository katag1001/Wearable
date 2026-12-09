import { useState } from "react";

import { dislikeMatch, sendMismatch } from "../api/matches.js";
import { getErrorMessage } from "../api/errors.js";
import { useMismatchPicker } from "./useMismatchPicker.js";

/*
 * The broken heart on the outfit screen (mobile): first a choice, as on
 * Today -
 *  - "Dislike this outfit": it's deleted, whatever it is
 *    (server/services/dislikeService.js);
 *  - "Mismatch": goes on to picking the two items that don't go together.
 *    Confirming does what Mismatch on Today does - the items are never
 *    matched again, and every outfit with both is deleted apart from
 *    favourites and user-built ones (server/services/mismatchService.js).
 *
 * `onRemoved(deletedMatchIds)` runs once either is saved; a failed save
 * stays open and calls `onError(message)`.
 */
export const useOutfitMismatch = ({ match, onRemoved, onError }) => {
  const [clothes] = useState(() => match?.clothes ?? []);
  const picker = useMismatchPicker(clothes);
  // "choose" (Dislike / Mismatch) or "mismatch" (picking the two items).
  const [step, setStep] = useState("choose");
  // Which is saving ("dislike" or "mismatch"), or null.
  const [saving, setSaving] = useState(null);

  const run = async (action, save) => {
    if (saving || !match?._id) return;

    setSaving(action);

    try {
      const deletedMatchIds = await save();
      setSaving(null);
      onRemoved?.(deletedMatchIds);
    } catch (err) {
      setSaving(null);
      onError?.(`Couldn't save that: ${getErrorMessage(err, err.message)}`);
    }
  };

  const dislike = () =>
    run("dislike", async () => {
      await dislikeMatch(match._id);
      return [match._id];
    });

  const confirm = () => {
    if (!picker.isComplete) return;

    run("mismatch", async () => {
      const { deletedMatchIds = [] } = await sendMismatch(
        match._id,
        picker.selectedIds,
        picker.alwaysForSubtypes
      );
      return deletedMatchIds;
    });
  };

  return {
    clothes,
    step,
    saving,
    dislike,
    startMismatch: () => setStep("mismatch"),
    backToChoices: () => setStep("choose"),
    isSelected: picker.isSelected,
    toggleItem: picker.toggleItem,
    canConfirm: picker.isComplete,
    alwaysLabel: picker.alwaysLabel,
    alwaysForSubtypes: picker.alwaysForSubtypes,
    toggleAlways: picker.toggleAlways,
    confirm,
  };
};
