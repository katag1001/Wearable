// The seven days down the side, each with a box showing its tag - house
// boxes with light names, like Profile's menu boxes; a day with no tag
// shows "Choose a tag" muted. Tapping
// a tag box opens a sheet with every tag, grouped; picking one sets it
// for that day and closes the sheet. The day's tag can be cleared there.
// A switch above the days sets Mon-Fri the same (useSameWeekdays).
// Once the user has collections, the sheet has "Tags | Collections": a day
// can default to a collection instead ("collection:<id>" -
// context/collections.md), its box showing the collection's name.

import Feather from "@expo/vector-icons/Feather";
import { useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";

import { tagGroups } from "@core/constants/optionsBank.js";
import {
  collectionDayValue,
  collectionIdOfDay,
  dayChoiceName,
} from "@core/collections/collectionRules.js";
import { useCollections } from "@core/hooks/useCollections.js";
import { weekDays } from "@core/constants/weekDays.js";
import { useSameWeekdays } from "@core/hooks/useSameWeekdays.js";

import { colors } from "../../theme/tokens";
import { houseBox, iconSizes, ink, space, type } from "../../theme/soft";
import { PressableScale } from "../soft/PressableScale";
import { Button, Chip, ChipRow, SectionTitle, SegmentedControl, Sheet } from "../ui";

const KINDS = [
  { key: "tags", label: "Tags" },
  { key: "collections", label: "Collections" },
];

export const WeekTagList = ({ weeklyTags, onTagChange }) => {
  const [openDay, setOpenDay] = useState(null);
  const collections = useCollections();
  const hasCollections = collections.collections.length > 0;
  // The sheet's "Tags | Collections".
  const [kind, setKind] = useState("tags");

  const openSheet = (dayKey) => {
    setKind(collectionIdOfDay(weeklyTags[dayKey]) ? "collections" : "tags");
    setOpenDay(dayKey);
  };
  const { sameWeekdays, toggleSameWeekdays, setDayTag } = useSameWeekdays(
    weeklyTags,
    onTagChange
  );

  const openDayLabel = weekDays.find((day) => day.key === openDay)?.label;
  const close = () => setOpenDay(null);

  const pick = (tagName) => {
    setDayTag(openDay, tagName);
    close();
  };

  return (
    <View style={styles.list}>
      <View style={styles.sameRow}>
        <Text style={styles.sameLabel}>Set all weekdays the same </Text>
        <Switch
          value={sameWeekdays}
          onValueChange={toggleSameWeekdays}
          // OVERHAUL #27: on = ink (was accent.mid, lavender).
          trackColor={{ false: colors.imageBackground, true: ink.main }}
          thumbColor={colors.inverse}
          ios_backgroundColor={colors.imageBackground}
          accessibilityLabel="Set Monday to Friday the same"
        />
      </View>

      {weekDays.map((day) => {
        // The tag, or the collection's name.
        const tagName = dayChoiceName(weeklyTags[day.key], collections.collections);

        return (
          <View key={day.key} style={styles.row}>
            <View style={[styles.box, styles.dayBox]}>
              <Text style={styles.dayName}>{day.label}</Text>
            </View>

            <PressableScale
              onPress={() => openSheet(day.key)}
              accessibilityRole="button"
              accessibilityLabel={`${day.label}: ${tagName || "no tag"}`}
              style={[styles.box, styles.tagBox]}
            >
              <Text
                style={[styles.tagName, !tagName && styles.placeholder]}
                numberOfLines={1}
              >
                {tagName || "Choose a tag"}
              </Text>
              <Feather name="chevron-down" size={iconSizes.small} color={colors.muted} />
            </PressableScale>
          </View>
        );
      })}

      <Sheet
        visible={Boolean(openDay)}
        title={openDayLabel}
        onClose={close}
        footer={
          openDay && weeklyTags[openDay] ? (
            <Button
              label="Clear this day"
              variant="text"
              onPress={() => pick(null)}
            />
          ) : null
        }
      >
        {hasCollections ? (
          <SegmentedControl options={KINDS} value={kind} onChange={setKind} />
        ) : null}

        {hasCollections && kind === "collections" ? (
          <ChipRow>
            {collections.collections.map((collection) => {
              const value = collectionDayValue(collection._id);

              return (
                <Chip
                  key={collection._id}
                  label={collection.name}
                  selected={openDay ? weeklyTags[openDay] === value : false}
                  onPress={() => pick(value)}
                />
              );
            })}
          </ChipRow>
        ) : null}

        {hasCollections && kind === "collections" ? null : tagGroups.map(({ group, tags }) => (
          <View key={group} style={styles.group}>
            <SectionTitle description={group} />
            <ChipRow>
              {tags.map((name) => (
                <Chip
                  key={name}
                  label={name}
                  selected={openDay ? weeklyTags[openDay] === name : false}
                  onPress={() => pick(name)}
                />
              ))}
            </ChipRow>
          </View>
        ))}
      </Sheet>
    </View>
  );
};

const styles = StyleSheet.create({
  list: {
    gap: space.xs,
  },
  row: {
    flexDirection: "row",
    gap: space.xs,
  },
  box: {
    minHeight: 50,
    paddingHorizontal: space.sm,
    justifyContent: "center",
    ...houseBox,
  },
  dayBox: {
    width: 116,
  },
  tagBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.xs,
  },
  dayName: type.menuLabel,
  tagName: {
    ...type.menuLabel,
    flex: 1,
  },
  placeholder: {
    color: colors.muted,
  },
  sameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: space.xxs,
  },
  sameLabel: type.menuLabel,
  group: {
    gap: space.xs,
  },
});
