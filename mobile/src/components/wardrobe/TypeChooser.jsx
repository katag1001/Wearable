// Picking the item's type on page one: suggestions from the name, then
// (clothing) a category and the types in it, or (footwear) every type.
// `titled={false}` leaves out the heading (the photo review has its own).
// TYPE-SUGGEST: `suggest={false}` leaves out "Suggested from the name" -
// only the hand-filled form (ItemForm, no AI) keeps it; the AI photo
// review and the item page's Details don't.

import { useState } from "react";

import {
  getCategories,
  getCategoryOf,
  getOptionsInCategory,
} from "@core/wardrobe/typeChoices.js";

import { Chip, ChipRow, SectionTitle, TextAction } from "../ui";

export const TypeChooser = ({ form, titled = true, suggest = true }) => {
  const { typeOptions, formData, chooseSubtype } = form;

  const [category, setCategory] = useState(() =>
    getCategoryOf(typeOptions, formData.subtype)
  );

  const typeChips = (options) => (
    <ChipRow>
      {options.map((option) => (
        <Chip
          key={option.name}
          label={option.name}
          selected={formData.subtype === option.name}
          onPress={() => {
            if (option.category) setCategory(option.category);
            chooseSubtype(option.name);
          }}
        />
      ))}
    </ChipRow>
  );

  return (
    <>
      {titled ? <SectionTitle title="Type" field /> : null}

      {suggest && form.subtypeSuggestions.length > 0 && (
        <>
          <SectionTitle description="Suggested from the name" />
          {typeChips(form.subtypeSuggestions)}
        </>
      )}

      {!form.hasCategories ? (
        <>
          <SectionTitle description="All footwear" />
          {typeChips(typeOptions)}
        </>
      ) : category ? (
        <>
          <SectionTitle
            description={category}
            right={
              <TextAction label="All categories" onPress={() => setCategory(null)} />
            }
          />
          {typeChips(getOptionsInCategory(typeOptions, category))}
        </>
      ) : (
        <>
          <SectionTitle description="Category" />
          <ChipRow>
            {getCategories(typeOptions).map((name) => (
              <Chip key={name} label={name} onPress={() => setCategory(name)} />
            ))}
          </ChipRow>
        </>
      )}
    </>
  );
};
