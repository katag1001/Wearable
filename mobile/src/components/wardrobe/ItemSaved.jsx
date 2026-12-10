// After an item is saved: View new matches (clothing), Add another item
// (new items) and Done. `onAddAnother` is left out for an edit.

import { router } from "expo-router";

import { Button, EmptyState } from "../ui";

export const ItemSaved = ({ message, itemId, hasMatches, onAddAnother }) => (
  <>
    <EmptyState title={message} />
    {hasMatches && (
      <Button
        label="View new matches"
        variant="secondary"
        onPress={() =>
          // Over to the Wardrobe tab's Outfits, waiting for the outfits
          // being made with this item. The group names the tab: plain
          // /wardrobe would open it inside this tab's stack.
          // WARDROBE-MERGE #13: was pathname "/(tabs)/(outfits)/outfits"
          // with params { item, processing }.
          router.navigate({
            pathname: "/(tabs)/(wardrobe)/wardrobe",
            params: { view: "outfits", item: itemId, processing: "1" },
          })
        }
      />
    )}
    {onAddAnother && (
      <Button label="Add another item" variant="secondary" onPress={onAddAnother} />
    )}
    <Button label="Done" onPress={() => router.back()} />
  </>
);
