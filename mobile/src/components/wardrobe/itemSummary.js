// An item's details as read-only rows for the item page's Details view
// (ItemPanel): only what the item IS - "Floaty trousers", "Linen" - not
// every option with one picked. The same fields the edit form asks for
// that kind and type (useWardrobeItemForm's asks*), in the form's order;
// one that isn't set shows "N/A".
//
// Each row is { key, label, value }, plus `swatches` (each colour's hex)
// for the colours.

import { colorOptions } from "@core/constants/optionsBank.js";

export const NOT_SET = "N/A";

const orNotSet = (value) => value || NOT_SET;
const listOf = (values = []) => (values.length ? values.join(", ") : NOT_SET);
const yesNo = (value) => (value ? "Yes" : "No");
// A colour name's hex (also wardrobe/MultiAddRow).
export const swatchOf = (name) => colorOptions.find((color) => color.name === name)?.value;

export const itemSummaryRows = (form) => {
  const { formData } = form;

  return [
    { key: "type", label: "Type", value: orNotSet(formData.subtype) },
    form.asksFabric && { key: "fabric", label: "Fabric", value: orNotSet(formData.fabric) },
    form.asksTights && {
      key: "tights",
      label: "Worn with tights",
      value: yesNo(form.wearWithTights),
    },
    {
      key: "colours",
      label: "Colours",
      value: listOf(formData.colors),
      swatches: (formData.colors || []).map(swatchOf).filter(Boolean),
    },
    // No pattern picked counts as Plain, as the form shows it.
    form.asksPattern && { key: "pattern", label: "Pattern", value: formData.pattern || "Plain" },
    // ITEM-TAG-CHIPS: `chips` - the item page shows its tags as chips.
    { key: "tags", label: "Tags", value: listOf(formData.tags), chips: formData.tags },
    form.asksLength && { key: "length", label: "Where it ends", value: orNotSet(formData.length) },
    form.asksRise && {
      key: "rise",
      label: "Where it sits on the waist",
      value: orNotSet(formData.rise),
    },
    form.asksShoulderAndSleeves && {
      key: "offShoulder",
      label: "Off the shoulder",
      value: yesNo(formData.offShoulder),
    },
    form.asksShoulderAndSleeves && {
      key: "sleeves",
      label: "Sleeves",
      value: orNotSet(formData.sleeves),
    },
  ].filter(Boolean);
};
