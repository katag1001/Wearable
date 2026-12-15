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
//   - Details: what the item is, read-only (itemSummary.js - "N/A" for
//     what isn't set). The pencil beside the name (Details only) opens the
//     full form (every field, shape too) to change it, and it stays open
//     until the page is left.
// - Delete at the bottom, under either.
//
// Nothing is saved here: the page saves on leaving (useSaveItemOnLeave).
// `itemId` null shows no outfits (footwear). Which tab shows is the
// page's (`showDetails` / `onShowDetails`): only Details scrolls, and
// only with Details can the panel be pulled up fully (ItemPullUpView).

import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { space } from "../../theme/soft";
import { PageHeader } from "../soft/PageHeader";
import { PageTabs } from "../soft/PageTabs";
import { Button, FieldRow } from "../ui";
import { ItemForm } from "./ItemForm";
import { itemSummaryRows } from "./itemSummary";
import { ItemOutfitsStrip } from "./ItemOutfitsStrip";

// ITEM-TABS (new).
const TABS = [
  { key: "outfits", label: "Outfits" },
  { key: "details", label: "Details" },
];

const ItemSummary = ({ form }) => (
  <View>
    {itemSummaryRows(form).map(({ key, label, value, swatches }) => (
      <FieldRow key={key} label={label} value={value} swatches={swatches} />
    ))}
  </View>
);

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
  // The full form, once the pencil's pressed - open until the page is left.
  const [editing, setEditing] = useState(false);
  const showPencil = showDetails && !editing;

  return (
    <View style={styles.panel}>
      {/* ITEM-TOP: the name (tap to rename); ITEM-TABS: the pencil beside
          it on Details (was in the Details view's own header). */}
      <PageHeader
        title={name}
        onTitlePress={onRename}
        titleLabel="Rename item"
        icon={showPencil ? "edit-2" : undefined}
        iconLabel="Edit details"
        onIconPress={() => setEditing(true)}
        small
      />

      <PageTabs
        options={TABS}
        value={showDetails ? "details" : "outfits"}
        onChange={(key) => onShowDetails(key === "details")}
      />

      {!showDetails ? (
        <ItemOutfitsStrip
          itemId={itemId}
          onCreateOutfit={onCreateOutfit}
          onOpenOutfit={onOpenOutfit}
          onViewMore={onViewOutfits}
        />
      ) : editing ? (
        <ItemForm
          form={form}
          showPhoto={false}
          showActions={false}
          showName={false}
          shapeOpen
        />
      ) : (
        <ItemSummary form={form} />
      )}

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
  },
});
