// An outfit's editable details: temperature range, tights (when its items
// allow them) and tags. Its seasons come from its items. `card` is
// useMatchCard, already editing (its draft). `top` sits above them, on
// the right (the outfit screen's Wear today).

import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { visibleTagGroups } from "@core/utils/tagOptions.js";
import { TEMPERATURE_RANGE } from "@core/matches/matchFields.js";

import { Chip, ChipRow, RangeSlider, SectionTitle, TextAction } from "../ui";

export const OutfitDetails = ({ card, top }) => {
  const { draft } = card;
  // Only the outfit's own tags until "Show all" is pressed.
  const [showAllTags, setShowAllTags] = useState(false);

  if (!draft) return null;

  return (
    <>
      {top ? <View style={styles.top}>{top}</View> : null}

      <SectionTitle title="Temperature range" field />
      <RangeSlider
        min={TEMPERATURE_RANGE.min}
        max={TEMPERATURE_RANGE.max}
        valueMin={Number(draft.min_temp)}
        valueMax={Number(draft.max_temp)}
        onChange={card.setTemperature}
      />

      {card.offersTights ? (
        <>
          <SectionTitle title="Tights" field />
          <ChipRow>
            <Chip
              label="Can wear with tights"
              selected={!!draft.wearWithTights}
              onPress={card.toggleWearWithTights}
            />
          </ChipRow>
        </>
      ) : null}

      <SectionTitle
        title="Tags"
        field
        right={
          <TextAction
            label={showAllTags ? "Show fewer" : "Show all"}
            onPress={() => setShowAllTags(!showAllTags)}
          />
        }
      />
      {visibleTagGroups(draft.tags, showAllTags).map(({ group, tags }) => (
        <View key={group}>
          {showAllTags ? <SectionTitle description={group} /> : null}
          <ChipRow>
            {tags.map((tag) => (
              <Chip
                key={tag}
                label={tag}
                selected={draft.tags.includes(tag)}
                onPress={() => card.toggleTag(tag)}
              />
            ))}
          </ChipRow>
        </View>
      ))}
    </>
  );
};

const styles = StyleSheet.create({
  top: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
});
