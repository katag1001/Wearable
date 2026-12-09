import { useState } from "react";

import { alwaysMismatchLabel, MISMATCH_ITEM_COUNT } from "../today/outfitFeedback.js";

/*
 * Picking the two clothing items of an outfit that don't go together (shoes
 * aren't part of an outfit, so they're never offered). A two-item outfit
 * starts with both picked; a third pick replaces the oldest. Used by the
 * Today broken heart (useOutfitFeedback) and the outfit screen's
 * (useOutfitMismatch).
 *
 * Once two items of different subtypes are picked, `alwaysLabel` is the
 * "Always mismatch crop tops with waistcoats" tick box's text (null
 * otherwise), and `alwaysForSubtypes` whether it's ticked - only ever true
 * while the box is showing.
 *
 * `clothes`: the outfit's clothing items, fixed when the picker opens.
 */
export const useMismatchPicker = (clothes) => {
  const [selectedIds, setSelectedIds] = useState(() =>
    clothes.length === MISMATCH_ITEM_COUNT ? clothes.map((item) => item._id) : []
  );
  const [alwaysTicked, setAlwaysTicked] = useState(false);

  // A new pick unticks the box, so it never carries over to other items.
  const toggleItem = (itemId) => {
    setAlwaysTicked(false);
    setSelectedIds((prev) => {
      if (prev.includes(itemId)) {
        return prev.filter((id) => id !== itemId);
      }

      return [...prev, itemId].slice(-MISMATCH_ITEM_COUNT);
    });
  };

  const isComplete = selectedIds.length === MISMATCH_ITEM_COUNT;
  const picked = selectedIds.map((id) => clothes.find((item) => item._id === id));
  const alwaysLabel = isComplete ? alwaysMismatchLabel(picked[0], picked[1]) : null;

  return {
    selectedIds,
    isSelected: (itemId) => selectedIds.includes(itemId),
    toggleItem,
    isComplete,
    alwaysLabel,
    alwaysForSubtypes: Boolean(alwaysLabel) && alwaysTicked,
    toggleAlways: () => setAlwaysTicked((ticked) => !ticked),
  };
};
