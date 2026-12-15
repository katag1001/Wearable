// The lower half of the item form: fabric (clothing only), tights (skirts,
// dresses and shorts only), colours, pattern (clothing only), tags
// (pre-filled for a new item from its name and type) and, collapsed under
// "Shape", the questions the proportion rules use (length, rise, off the
// shoulder, sleeves - only the ones that apply to the type). `shapeOpen`
// shows them with the rest, not behind "Show" (the item page's edit).
//
// Each field is also exported on its own, for the review after a photo
// is analysed (AnalysedItemReview), which opens one at a time under its
// own row - `titled={false}` leaves out the field's heading there.

import { useState } from "react";

import {
  colorOptions,
  fabricOptions,
  lengthOptions,
  patternOptions,
  riseOptions,
  sleeveOptions,
} from "@core/constants/optionsBank.js";
import { visibleTagGroups } from "@core/utils/tagOptions.js";

import { StyleSheet, View } from "react-native";

import { space } from "../../theme/soft";

import { Chip, ChipRow, SectionTitle, SegmentedControl, TextAction } from "../ui";

const TIGHTS_ANSWERS = [
  { key: "yes", label: "Yes" },
  { key: "no", label: "No" },
];

const YES_NO = TIGHTS_ANSWERS;

// null = not known.
const LENGTH_CHOICES = [{ value: null, label: "Not sure" }, ...lengthOptions.map((name) => ({ value: name, label: name }))];
const RISE_CHOICES = [{ value: null, label: "Not sure" }, ...riseOptions.map((name) => ({ value: name, label: name }))];
const SLEEVE_CHOICES = [{ value: null, label: "Not sure" }, ...sleeveOptions.map((name) => ({ value: name, label: name }))];

// One chip per choice; the current value is selected.
const ChoiceChips = ({ choices, value, onChoose }) => (
  <ChipRow>
    {choices.map((choice) => (
      <Chip
        key={choice.label}
        label={choice.label}
        selected={(value ?? null) === choice.value}
        onPress={() => onChoose(choice.value)}
      />
    ))}
  </ChipRow>
);

export const LengthField = ({ form, titled = true }) => (
  <>
    {titled ? <SectionTitle title="Where it ends" field /> : null}
    <ChoiceChips choices={LENGTH_CHOICES} value={form.formData.length} onChoose={form.setLength} />
  </>
);

export const RiseField = ({ form, titled = true }) => (
  <>
    {titled ? <SectionTitle title="Where it sits on the waist" field /> : null}
    <ChoiceChips choices={RISE_CHOICES} value={form.formData.rise} onChoose={form.setRise} />
  </>
);

export const OffShoulderField = ({ form, titled = true }) => (
  <>
    {titled ? <SectionTitle title="Does it sit off the shoulder?" field /> : null}
    <SegmentedControl
      options={YES_NO}
      value={form.formData.offShoulder ? "yes" : "no"}
      onChange={(key) => form.setOffShoulder(key === "yes")}
    />
  </>
);

export const SleevesField = ({ form, titled = true }) => (
  <>
    {titled ? <SectionTitle title="Sleeves" field /> : null}
    <ChoiceChips choices={SLEEVE_CHOICES} value={form.formData.sleeves} onChoose={form.setSleeves} />
  </>
);

// The shape questions, hidden until "Show" is pressed - unless
// `alwaysOpen`.
const ShapeFields = ({ form, alwaysOpen = false }) => {
  const [shown, setShown] = useState(false);
  const open = alwaysOpen || shown;

  return (
    <>
      <SectionTitle
        title="Shape"
        field
        right={
          alwaysOpen ? null : (
            <TextAction label={open ? "Hide" : "Show"} onPress={() => setShown(!shown)} />
          )
        }
      />
      {open ? (
        <>
          {form.asksLength ? <LengthField form={form} /> : null}
          {form.asksRise ? <RiseField form={form} /> : null}
          {form.asksShoulderAndSleeves ? <OffShoulderField form={form} /> : null}
          {form.asksShoulderAndSleeves ? <SleevesField form={form} /> : null}
        </>
      ) : null}
    </>
  );
};

// "" = not known.
const FABRIC_CHOICES = [{ value: "", label: "Not sure" }, ...fabricOptions.map((name) => ({ value: name, label: name }))];

export const FabricField = ({ form, titled = true }) => (
  <>
    {titled ? <SectionTitle title="Fabric" field /> : null}
    <ChipRow>
      {FABRIC_CHOICES.map(({ value, label }) => (
        <Chip
          key={label}
          label={label}
          selected={(form.formData.fabric || "") === value}
          onPress={() => form.setFabric(value)}
        />
      ))}
    </ChipRow>
  </>
);

export const TightsField = ({ form, titled = true }) => (
  <>
    {titled ? <SectionTitle title="Would you wear this with tights?" field /> : null}
    <SegmentedControl
      options={TIGHTS_ANSWERS}
      value={form.wearWithTights ? "yes" : "no"}
      onChange={(key) => form.setWearWithTights(key === "yes")}
    />
  </>
);

export const ColoursField = ({ form, titled = true }) => (
  <>
    {titled ? <SectionTitle title="Colours" field /> : null}
    <ChipRow>
      {colorOptions.map((color) => (
        <Chip
          key={color.name}
          label={color.name}
          swatch={color.value}
          selected={form.formData.colors.includes(color.name)}
          onPress={() => form.toggleColor(color.name)}
        />
      ))}
    </ChipRow>
  </>
);

export const PatternField = ({ form, titled = true }) => (
  <>
    {titled ? <SectionTitle title="Pattern" field /> : null}
    <ChipRow>
      {patternOptions.map((pattern) => (
        <Chip
          key={pattern}
          label={pattern}
          selected={(form.formData.pattern || "Plain") === pattern}
          onPress={() => form.setPattern(pattern)}
        />
      ))}
    </ChipRow>
  </>
);

// ITEM-TAG-CHIPS: `showAll` - every tag straight away, with no Show all /
// Show fewer (the item page's Details, opened by its arrow).
export const TagsField = ({ form, titled = true, showAll = false }) => {
  const { formData } = form;
  // Only the item's own tags until "Show all" is pressed.
  const [showAllPressed, setShowAllTags] = useState(false);
  const showAllTags = showAll || showAllPressed;

  const toggle = showAll ? null : (
    <TextAction
      label={showAllTags ? "Show fewer" : "Show all"}
      onPress={() => setShowAllTags(!showAllTags)}
    />
  );

  return (
    <>
      {titled ? (
        <SectionTitle title="Tags" field right={toggle} />
      ) : toggle ? (
        <SectionTitle right={toggle} />
      ) : null}
      <TagGroups selected={formData.tags} onToggle={form.toggleTag} showAll={showAllTags} />
    </>
  );
};

// OUTFIT-PANEL: the tag chips by group (TagsField's - pulled out so the
// outfit screen's Tags row uses the same): `selected` lit, tapping one
// calls `onToggle(tag)`. Without `showAll`, only the selected ones and no
// group names.
export const TagGroups = ({ selected, onToggle, showAll }) =>
  visibleTagGroups(selected, showAll).map(({ group, tags }) => (
    // TAG-GROUP-SPACE: room between a group's name (Everyday...) and
    // its chips (was none).
    <View key={group} style={styles.tagGroup}>
      {showAll ? <SectionTitle description={group} /> : null}
      <ChipRow>
        {tags.map((tag) => (
          <Chip
            key={tag}
            label={tag}
            selected={selected.includes(tag)}
            onPress={() => onToggle(tag)}
          />
        ))}
      </ChipRow>
    </View>
  ));

export const ItemDetailsPage = ({ form, shapeOpen = false }) => (
  <>
    {form.asksFabric ? <FabricField form={form} /> : null}
    {form.asksTights ? <TightsField form={form} /> : null}
    <ColoursField form={form} />
    {form.asksPattern ? <PatternField form={form} /> : null}
    <TagsField form={form} />
    {form.asksShape ? <ShapeFields form={form} alwaysOpen={shapeOpen} /> : null}
  </>
);

const styles = StyleSheet.create({
  // TAG-GROUP-SPACE (new).
  tagGroup: {
    gap: space.xs,
  },
});
