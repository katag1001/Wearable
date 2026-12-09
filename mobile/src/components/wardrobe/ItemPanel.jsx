// What an existing item's pull-up panel holds (ItemPullUpView, on the
// item page - app/.../item/edit.jsx). Two views:
//
// - The buttons, one per row and all alike: View outfits (clothing only -
//   the outfits with this item), Create outfit (Build outfit with it
//   picked), Details, Delete - compact, to fit the panel part way up.
// - Details, in their place, with a back arrow to the buttons: what the
//   item is, read-only (itemSummary.js - "N/A" for what isn't set). The
//   pencil opens the full form (every field, shape too) to change it, and
//   it stays open until the page is left. The name isn't here: it's
//   changed from the page's header.
//
// Nothing is saved here: the page saves on leaving (useSaveItemOnLeave).
// `onViewOutfits` null hides View outfits (footwear). Which view shows is
// the page's (`showDetails` / `onShowDetails`): only Details scrolls.

import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { space } from "../../theme/soft";
import { PageHeader } from "../soft/PageHeader";
import { Button, FieldRow } from "../ui";
import { ItemForm } from "./ItemForm";
import { itemSummaryRows } from "./itemSummary";

const ItemButtons = ({ onViewOutfits, onCreateOutfit, onDetails, onDelete, deleting }) => (
  <View style={styles.buttons}>
    {onViewOutfits ? (
      <Button label="View outfits" variant="secondary" compact onPress={onViewOutfits} />
    ) : null}
    <Button label="Create outfit" variant="secondary" compact onPress={onCreateOutfit} />
    <Button label="Details" variant="secondary" compact onPress={onDetails} />
    <Button label="Delete" variant="secondary" compact onPress={onDelete} loading={deleting} />
  </View>
);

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
  onViewOutfits,
  onCreateOutfit,
  onDelete,
  deleting,
}) => {
  // The full form, once the pencil's pressed - open until the page is left.
  const [editing, setEditing] = useState(false);

  if (!showDetails) {
    return (
      <ItemButtons
        onViewOutfits={onViewOutfits}
        onCreateOutfit={onCreateOutfit}
        onDetails={() => onShowDetails(true)}
        onDelete={onDelete}
        deleting={deleting}
      />
    );
  }

  return (
    <>
      <PageHeader
        title="Details"
        onBack={() => onShowDetails(false)}
        icon={editing ? undefined : "edit-2"}
        iconLabel="Edit details"
        onIconPress={() => setEditing(true)}
        small
      />

      {editing ? (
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
    </>
  );
};

const styles = StyleSheet.create({
  buttons: {
    gap: space.xs,
  },
});
