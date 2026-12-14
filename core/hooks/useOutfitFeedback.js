import { useState } from "react";

import { tightsItemOf } from "../matches/tights.js";
import {
  DISLIKE,
  NO_TIGHTS_ITEM,
  NO_TIGHTS_OUTFIT,
  NOT_FOR_TAG,
  TOO_COLD,
  TOO_HOT,
} from "../today/outfitFeedback.js";
import { useMismatchPicker } from "./useMismatchPicker.js";

/*
 * The broken heart's screen on the Today page, for the outfit on screen
 * when it opened: "dislike" - which deletes it, whatever it is - "too
 * hot", "too cold", "mismatch" - which goes on to
 * picking the two clothing items that don't go together (shoes aren't
 * part of an outfit, so they're never offered) - and, for an outfit on
 * today's list thanks to tights, "can't wear this with tights" - which
 * goes on to choosing this outfit or its skirt, dress or shorts - and, for
 * an outfit with today's tag, "not appropriate for [tag]", which takes the
 * tag off it. Shared by the web popup and the mobile screen.
 *
 * Each action closes the screen (`onClose`) once saved, and today's list
 * moves on to the next outfit. A failed save stays open, with useToday's
 * error notice.
 *
 * `today`: useToday (or useTodayLook).
 */
// FEEDBACK-BUBBLE: `startStep` (new) - the step it opens on ("mismatch"
// when the phone's bubble hands over to the Mismatch page).
export const useOutfitFeedback = ({ today, onClose, startStep = "choose" }) => {
  // Fixed when the screen opens.
  const [outfit] = useState(today.selectedOutfit);
  const matchId = outfit?.matchId?._id;
  const clothes = outfit?.matchId?.clothes ?? [];

  // "Can't wear this with tights" - only offered when the card says "Wear
  // with tights".
  const offersTights = Boolean(outfit?.withTights);
  const tightsItem = tightsItemOf(clothes) ?? null;

  // "Not appropriate for [tag]" - only offered when today has a tag and
  // the outfit has it.
  // Never while a collection is in use (context/collections.md).
  const todayTag = today.todayCollection ? null : today.todayTag ?? null;
  const offersTag = Boolean(todayTag && outfit?.matchId?.tags?.includes(todayTag));

  // WEATHER-FEEDBACK-FIT (new): "too hot" / "too cold" - only offered for
  // an outfit that fits today's weather (fitsToday; lists from before it
  // read as fitting). One shown although it doesn't fit was already known
  // to be wrong for today, and the server wouldn't move its range.
  const offersTemperature = outfit?.fitsToday !== false;

  // "choose" (the options), "mismatch" (picking the two items) or
  // "tights" (this outfit, or its skirt / dress / shorts).
  const [step, setStep] = useState(startStep);

  // Which action is saving (DISLIKE, TOO_HOT, TOO_COLD, "mismatch",
  // NO_TIGHTS_OUTFIT, NO_TIGHTS_ITEM or NOT_FOR_TAG), or null.
  const [saving, setSaving] = useState(null);

  const picker = useMismatchPicker(clothes);

  const run = async (action, save) => {
    if (saving || !matchId) return;

    setSaving(action);
    const saved = await save();
    setSaving(null);

    if (saved) onClose();
  };

  return {
    outfit,
    clothes,
    step,
    saving,

    dislike: () => run(DISLIKE, () => today.dislike(matchId)),

    offersTemperature, // WEATHER-FEEDBACK-FIT
    tooHot: () => run(TOO_HOT, () => today.giveTemperatureFeedback(matchId, TOO_HOT)),
    tooCold: () => run(TOO_COLD, () => today.giveTemperatureFeedback(matchId, TOO_COLD)),

    offersTights,
    tightsItem,
    startTights: () => setStep("tights"),
    noTightsForOutfit: () =>
      run(NO_TIGHTS_OUTFIT, () => today.giveTightsFeedback(matchId, NO_TIGHTS_OUTFIT)),
    noTightsForItem: () =>
      run(NO_TIGHTS_ITEM, () => today.giveTightsFeedback(matchId, NO_TIGHTS_ITEM)),

    offersTag,
    todayTag,
    notForTag: () => run(NOT_FOR_TAG, () => today.giveTagFeedback(matchId)),

    startMismatch: () => setStep("mismatch"),
    backToChoices: () => setStep("choose"),

    selectedIds: picker.selectedIds,
    isSelected: picker.isSelected,
    toggleItem: picker.toggleItem,
    canConfirmMismatch: picker.isComplete,
    alwaysLabel: picker.alwaysLabel,
    alwaysForSubtypes: picker.alwaysForSubtypes,
    toggleAlways: picker.toggleAlways,
    confirmMismatch: () => {
      if (!picker.isComplete) return;

      run("mismatch", () =>
        today.markMismatch(matchId, picker.selectedIds, picker.alwaysForSubtypes)
      );
    },
  };
};
