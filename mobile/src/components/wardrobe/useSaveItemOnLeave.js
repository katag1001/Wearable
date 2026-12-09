// Saves an existing item's changes when the screen is left (back button,
// back gesture), instead of with a Save button. Leaving waits for the save,
// so the wardrobe list refreshes with it. Nothing changed - it just goes.
// If it can't be saved (a missing field, an error), it asks whether to
// keep editing or leave without the changes.
//
// It returns `saveThenGo(go)`, for leaving by opening another page on top
// (the item panel's View outfits / Create outfit - that isn't "leaving" to
// the navigator): it saves any changes first, then calls `go`, so the new
// page sees the item as it is now. Saved, the changes count as the item's
// starting point, so going back later doesn't save them again.
//
// `form` is useWardrobeItemForm for an existing item. `enabled={false}`
// lets the screen go without saving (e.g. after deleting the item).

import { useState } from "react";
import { usePreventRemove } from "expo-router";

import { showDialog } from "../soft/Dialog";

// The fields as they'd be saved. `styles` is left out: it's worked out
// from the colours, so it can change without the user changing anything.
// So is `imageKey`: a new photo shows as `selectedImage` until it's
// saved, when the form takes on its key.
const savedFields = ({ styles, imageKey, ...fields }) => JSON.stringify(fields);

const askAfterFailedSave = (leaveLabel, leave) =>
  showDialog(
    "Couldn't save",
    "Your changes to this item couldn't be saved.",
    [
      { text: "Keep editing", style: "cancel" },
      { text: leaveLabel, style: "destructive", onPress: leave },
    ]
  );

export const useSaveItemOnLeave = ({ form, enabled = true }) => {
  // The fields as last saved (or as opened).
  const [saved, setSaved] = useState(() => savedFields(form.formData));
  // Set once the screen may go (saved, or the changes are let go).
  const [leaving, setLeaving] = useState(false);

  const changed =
    !!form.selectedImage || savedFields(form.formData) !== saved;

  usePreventRemove(enabled && changed && !leaving, async ({ repeat }) => {
    const leave = () => {
      setLeaving(true);
      repeat();
    };

    if (await form.save()) {
      leave();
      return;
    }

    askAfterFailedSave("Leave without saving", leave);
  });

  const saveThenGo = async (go) => {
    if (!enabled || !changed) {
      go();
      return;
    }

    if (await form.save()) {
      setSaved(savedFields(form.formData));
      go();
      return;
    }

    askAfterFailedSave("Go without saving", go);
  };

  return { saveThenGo };
};
