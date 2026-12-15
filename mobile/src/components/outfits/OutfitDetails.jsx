// An outfit's editable details - the outfit screen's Details tab
// (outfit.jsx): temperature range, tights (when its items allow them) and
// tags. Its seasons come from its items. `card` is useMatchCard, already
// editing (its draft).
//
// OUTFIT-PANEL: laid out like an item's Details (wardrobe/ItemDetailRows):
// - Temperature range stays as it was - its heading and slider, always
//   showing.
// - Tights and Tags are rows (ui/FieldRow) with a down arrow on the
//   heading's line that opens just that one, one at a time: Tights a Yes /
//   No switch, Tags every tag by group with the outfit's lit (TagGroups,
//   shared with the item form). Closed, Tags shows the outfit's own as
//   black chips.
// (Was: Plan on top (`top`), a "Can wear with tights" chip, and the tags
// with Show all / Show fewer.)

import { useState } from "react";

import { TEMPERATURE_RANGE } from "@core/matches/matchFields.js";

import { FieldRow, RangeSlider, SectionTitle, SegmentedControl } from "../ui";
import { TagGroups } from "../wardrobe/ItemDetailsPage";
import { NOT_SET } from "../wardrobe/itemSummary";

const YES_NO = [
  { key: "yes", label: "Yes" },
  { key: "no", label: "No" },
];

export const OutfitDetails = ({ card }) => {
  const { draft } = card;
  // The row that's open (its picker under it), or none.
  const [openField, setOpenField] = useState(null);

  if (!draft) return null;

  // A row with the item page's down arrow.
  const row = (key, label, props, picker) => {
    const open = openField === key;

    return (
      <FieldRow
        label={label}
        {...props}
        actionIcon={open ? "chevron-up" : "chevron-down"}
        actionLabel={open ? "Done with" : "Edit"}
        onAction={() => setOpenField(open ? null : key)}
        open={open}
      >
        {picker}
      </FieldRow>
    );
  };

  const tights = !!draft.wearWithTights;

  return (
    <>
      <SectionTitle title="Temperature range" field />
      <RangeSlider
        min={TEMPERATURE_RANGE.min}
        max={TEMPERATURE_RANGE.max}
        valueMin={Number(draft.min_temp)}
        valueMax={Number(draft.max_temp)}
        onChange={card.setTemperature}
      />

      {card.offersTights
        ? row(
            "tights",
            "Worn with tights",
            { value: tights ? "Yes" : "No" },
            <SegmentedControl
              options={YES_NO}
              value={tights ? "yes" : "no"}
              // The card only toggles, so only when it's a change.
              onChange={(key) => {
                if ((key === "yes") !== tights) card.toggleWearWithTights();
              }}
            />
          )
        : null}

      {row(
        "tags",
        "Tags",
        {
          value: draft.tags.length ? draft.tags.join(", ") : NOT_SET,
          chips: draft.tags,
        },
        <TagGroups selected={draft.tags} onToggle={card.toggleTag} showAll />
      )}
    </>
  );
};
