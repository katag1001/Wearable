// The wardrobe's group buttons as one sideways-scrolling chip row: the
// clothing groups (core/wardrobe/clothingGroups.js - Shirts, Tops,
// Jumpers & cardigans, ...) then Footwear. Every group always shows; tap
// one to see only it, tap it again for everything. No subtype row.

import { clothingGroupsFor } from "@core/wardrobe/clothingGroups.js";
import { FOOTWEAR, WARDROBE_TYPE_TITLES } from "@core/wardrobe/wardrobeTypes.js";

import { Chip, ChipRow } from "../ui";

export const TypeFilter = ({ wardrobe }) => {
  const buttons = [
    ...clothingGroupsFor(wardrobe.gender),
    { key: FOOTWEAR, label: WARDROBE_TYPE_TITLES[FOOTWEAR] },
  ];

  return (
    <ChipRow scroll>
      {buttons.map((button) => (
        <Chip
          key={button.key}
          label={button.label}
          selected={wardrobe.selectedGroup === button.key}
          onPress={() => wardrobe.toggleGroup(button.key)}
        />
      ))}
    </ChipRow>
  );
};
