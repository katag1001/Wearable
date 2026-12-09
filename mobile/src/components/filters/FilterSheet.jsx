// The filter panel as a bottom sheet. The logic is useFilterPanel (shared
// with the web's filter.jsx): edits are a draft until Apply. Each list
// turns on the sections it uses. `collections` ([{ _id, name }], outfits
// only - context/collections.md) adds a Collections section when there
// are any.

import { FILTER_TEMPERATURE_RANGE } from "@core/filters/filterDefaults.js";
import { useFilterPanel } from "@core/hooks/useFilterPanel.js";

import {
  Button,
  Chip,
  ChipRow,
  RangeSlider,
  SectionTitle,
  Sheet,
} from "../ui";
import { ItemFilterView } from "./ItemFilterView";

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export const FilterSheet = ({
  visible,
  onClose,
  filters,
  setFilters,
  availableColors,
  availablePatterns,
  availableTags,
  clothesByCategory,
  // Outfits only - items have no seasons.
  showSeasons = false,
  showColors = true,
  showPatterns = true,
  showTags = true,
  showTemperature = false,
  showFavourites = false,
  showItemFilter = false,
  collections = [],
}) => {
  const panel = useFilterPanel({
    isOpen: visible,
    filters,
    setFilters,
    onClose,
    availableColors,
    availablePatterns,
    availableTags,
    clothesByCategory,
  });

  const { draft } = panel;
  const byItem = showItemFilter && panel.view === "items";

  return (
    <Sheet
      visible={visible}
      title={byItem ? "Filter by item" : "Filter"}
      onClose={onClose}
      footer={
        <>
          <Button
            label="Reset"
            variant="secondary"
            onPress={panel.reset}
            style={{ flex: 1 }}
          />
          <Button label="Apply" onPress={panel.apply} style={{ flex: 1 }} />
        </>
      }
    >
      {showItemFilter && (
        <Button
          label={byItem ? "Other filters" : "Filter by item"}
          icon={byItem ? "chevron-left" : "chevron-right"}
          iconPosition={byItem ? "start" : "end"}
          variant="secondary"
          onPress={() => panel.setView(byItem ? "main" : "items")}
        />
      )}

      {byItem ? (
        <ItemFilterView panel={panel} />
      ) : (
        <>
          {showFavourites && (
            <ChipRow>
              <Chip
                label="Favourites only"
                selected={!!draft.favourite}
                onPress={panel.toggleFavourite}
              />
            </ChipRow>
          )}

          {showSeasons && (
            <>
              <SectionTitle title="Season" field />
              <ChipRow>
                {panel.seasons.map((season) => (
                  <Chip
                    key={season}
                    label={capitalise(season)}
                    selected={draft.seasons.includes(season)}
                    onPress={() => panel.toggleInList("seasons", season)}
                  />
                ))}
              </ChipRow>
            </>
          )}

          {showTemperature && (
            <>
              <SectionTitle title="Temperature" field />
              <RangeSlider
                min={FILTER_TEMPERATURE_RANGE.min}
                max={FILTER_TEMPERATURE_RANGE.max}
                valueMin={draft.minTemp ?? FILTER_TEMPERATURE_RANGE.min}
                valueMax={draft.maxTemp ?? FILTER_TEMPERATURE_RANGE.max}
                onChange={panel.setTemperature}
              />
            </>
          )}

          {showColors && (
            <>
              <SectionTitle title="Colours" field />
              <ChipRow>
                {panel.colors.map((color) => (
                  <Chip
                    key={color.name}
                    label={color.name}
                    swatch={color.value}
                    selected={draft.colors.includes(color.name)}
                    onPress={() => panel.toggleInList("colors", color.name)}
                  />
                ))}
              </ChipRow>
            </>
          )}

          {showPatterns && (
            <>
              <SectionTitle title="Pattern" field />
              <ChipRow>
                {panel.patterns.map((pattern) => (
                  <Chip
                    key={pattern}
                    label={pattern}
                    selected={draft.patterns.includes(pattern)}
                    onPress={() => panel.toggleInList("patterns", pattern)}
                  />
                ))}
              </ChipRow>
            </>
          )}

          {showTags && (
            <>
              <SectionTitle title="Tags" field />
              <ChipRow>
                {panel.tags.map((tag) => (
                  <Chip
                    key={tag.name}
                    label={tag.name}
                    selected={draft.tags.includes(tag.name)}
                    onPress={() => panel.toggleInList("tags", tag.name)}
                  />
                ))}
              </ChipRow>
            </>
          )}

          {collections.length > 0 && (
            <>
              <SectionTitle title="Collections" field />
              <ChipRow>
                {collections.map((collection) => (
                  <Chip
                    key={collection._id}
                    label={collection.name}
                    selected={(draft.collections ?? []).includes(collection._id)}
                    onPress={() => panel.toggleInList("collections", collection._id)}
                  />
                ))}
              </ChipRow>
            </>
          )}
        </>
      )}
    </Sheet>
  );
};
