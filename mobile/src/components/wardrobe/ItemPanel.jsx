// What an existing item's pull-up panel holds (ItemPullUpView, on the
// item page - app/.../item/edit.jsx):
//
// - ITEM-TOP: the item's name (tap to rename it - `onRename`; it was the
//   page's header).
// - ITEM-TABS: then Outfits | Details tabs, as the Wardrobe page's
//   Clothes | Outfits (soft/PageTabs). (Was a quiet Details link beside
//   the name, opening a Details view with a back arrow.)
//   - Outfits - ITEM-STRIP: a row of tiles that scrolls sideways
//     (ItemOutfitsStrip): Create outfit, the item's best outfits (up to
//     5), View more.
//   - Details - ITEM-FIELD-EDIT: what the item is (ItemDetailRows), each
//     row with its own pencil that opens just that field's picker. (Was
//     read-only rows, with one pencil beside the name opening the full
//     form.)
// - Delete at the bottom, under either.
//
// Nothing is saved here: the page saves on leaving (useSaveItemOnLeave).
// `itemId` null shows no outfits (footwear). Which tab shows is the
// page's (`showDetails` / `onShowDetails`): only Details scrolls, and
// only with Details can the panel be pulled up fully (ItemPullUpView).

import { StyleSheet, View } from "react-native";

import { space } from "../../theme/soft";
import { PageHeader } from "../soft/PageHeader";
import { PageTabs } from "../soft/PageTabs";
import { Button } from "../ui";
import { ItemDetailRows } from "./ItemDetailRows";
import { ItemOutfitsStrip } from "./ItemOutfitsStrip";

// ITEM-TABS (new).
const TABS = [
  { key: "outfits", label: "Outfits" },
  { key: "details", label: "Details" },
];

export const ItemPanel = ({
  form,
  showDetails,
  onShowDetails,
  name,
  onRename,
  itemId,
  onViewOutfits,
  onCreateOutfit,
  onOpenOutfit,
  onDelete,
  deleting,
}) => {
  return (
    <View style={styles.panel}>
      {/* ITEM-TOP: the name (tap to rename). ITEM-FIELD-EDIT: no pencil
          beside it any more - each detail has its own. */}
      <PageHeader title={name} onTitlePress={onRename} titleLabel="Rename item" small />

      <PageTabs
        options={TABS}
        value={showDetails ? "details" : "outfits"}
        onChange={(key) => onShowDetails(key === "details")}
      />

      {/* ITEM-CENTRE: the tab's content takes the room between the tabs
          and Delete - the outfits centred in it, the same space above and
          below. */}
      <View style={[styles.middle, !showDetails && styles.centred]}>
        {!showDetails ? (
          <ItemOutfitsStrip
            itemId={itemId}
            onCreateOutfit={onCreateOutfit}
            onOpenOutfit={onOpenOutfit}
            onViewMore={onViewOutfits}
          />
        ) : (
          <ItemDetailRows form={form} />
        )}
      </View>

      {/* DANGER-BUTTON: see-through red with a trash icon (was variant secondary). */}
      <Button
        label="Delete"
        variant="danger"
        icon="trash-2"
        iconPosition="start"
        compact
        onPress={onDelete}
        loading={deleting}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  // ITEM-SPACING: room between the name, the tabs, what's under them and
  // Delete, and under the panel's handle (was gap space.xs, no paddingTop).
  panel: {
    gap: space.md,
    paddingTop: space.xs,
    // ITEM-BOTTOM: fills the panel's showing part, so Delete can sit at
    // its bottom.
    flexGrow: 1,
  },
  // ITEM-CENTRE (new): the room between the tabs and Delete, which it
  // pushes to the panel's bottom (ITEM-BOTTOM did that with marginTop
  // "auto" on Delete).
  middle: {
    flexGrow: 1,
  },
  // ITEM-CENTRE: the Outfits tab's strip, in the middle of that room.
  centred: {
    justifyContent: "center",
  },
});
