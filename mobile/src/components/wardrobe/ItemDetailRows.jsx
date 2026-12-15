// ITEM-FIELD-EDIT (new file): the item page's Details tab (ItemPanel) -
// the item's details as rows (itemSummary.js - "N/A" for what isn't
// set), each with its own down arrow. The arrow opens just that field's
// picker under its row (the same pickers as the photo review,
// AnalysedItemReview) and turns up to close it; one open at a time - opening another
// closes the first. (Replaces one pencil for the whole full form.)
//
// Changes go straight into the form; the page saves them on leaving
// (useSaveItemOnLeave). Changing the type can change which rows there are
// (useWardrobeItemForm's asks*).

import { useState } from "react";

import { FieldRow } from "../ui";
import {
  ColoursField,
  FabricField,
  LengthField,
  OffShoulderField,
  PatternField,
  RiseField,
  SleevesField,
  TagsField,
  TightsField,
} from "./ItemDetailsPage";
import { itemSummaryRows } from "./itemSummary";
import { TypeChooser } from "./TypeChooser";

// Each row's picker, by its itemSummary key.
const PICKERS = {
  type: TypeChooser,
  fabric: FabricField,
  tights: TightsField,
  colours: ColoursField,
  pattern: PatternField,
  tags: TagsField,
  length: LengthField,
  rise: RiseField,
  offShoulder: OffShoulderField,
  sleeves: SleevesField,
};

export const ItemDetailRows = ({ form }) => {
  const [openField, setOpenField] = useState(null);

  return itemSummaryRows(form).map(({ key, label, value, swatches, chips }) => {
    const open = openField === key;
    const Picker = PICKERS[key];

    return (
      <FieldRow
        key={key}
        label={label}
        value={value}
        swatches={swatches}
        // ITEM-TAG-CHIPS: the tags as chips (was "Casual, Summer").
        chips={chips}
        // ITEM-FIELD-EDIT: a down arrow to open, up to close (was a pencil
        // and a tick).
        actionIcon={open ? "chevron-up" : "chevron-down"}
        actionLabel={open ? "Done with" : "Edit"}
        onAction={() => setOpenField(open ? null : key)}
        open={open}
      >
        {/* TYPE-SUGGEST: the type's picker without "Suggested from the
            name" (other pickers ignore `suggest`). */}
        {/* ITEM-TAG-CHIPS: `showAll` - every tag at once, no Show all
            (only TagsField reads it). */}
        {Picker ? <Picker form={form} titled={false} suggest={false} showAll /> : null}
      </FieldRow>
    );
  });
};
