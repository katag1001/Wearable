// Add or edit a clothing item / pair of footwear (?kind=clothing|footwear).
// The item being edited is handed over by the wardrobe (itemHandoff); with
// none, it's a new item added by hand (adding from a photo is
// item/add.jsx). An existing item shows its photo filling the page with
// its buttons and details on a pull-up panel (ItemPullUpView + ItemPanel,
// like an outfit): ITEM-TABS: Outfits | Details tabs - Outfits is
// ITEM-STRIP's sideways row of Create outfit (Build outfit with it
// picked), its best outfits and View more (clothing only -
// item/outfits.jsx); Details its fields (then the panel can be pulled up
// fully). Delete under both. ITEM-TOP: no
// header bar, just a back arrow on the photo; its name tops the panel -
// tap it to rename the item (it was the page title). Its changes save on going back,
// or before an outfit, View more or Create outfit opens (useSaveItemOnLeave); a new
// item is a plain scrolling form with Save. The form logic is useWardrobeItemForm, shared
// with the web.

import { useEffect, useState } from "react";
import { router, Stack, useLocalSearchParams } from "expo-router";

import { getErrorMessage } from "@core/api/errors.js";
import { useWardrobeItemForm } from "@core/hooks/useWardrobeItemForm.js";
import {
  WARDROBE_KINDS,
  deleteWardrobeItem,
} from "@core/wardrobe/itemKinds.js";

import { Screen } from "../../../../components/ui";
import {
  markWardrobeChanged,
  takeItem,
} from "../../../../components/wardrobe/itemHandoff";
import { ItemForm } from "../../../../components/wardrobe/ItemForm";
import { ItemPanel } from "../../../../components/wardrobe/ItemPanel";
import { ItemPullUpView } from "../../../../components/wardrobe/ItemPullUpView";
import { handOverOutfit } from "../../../../components/outfits/outfitHandoff";
import { ItemSaved } from "../../../../components/wardrobe/ItemSaved";
import { useSaveItemOnLeave } from "../../../../components/wardrobe/useSaveItemOnLeave";
import { showDialog } from "../../../../components/soft/Dialog";

export default function EditItemScreen() {
  const params = useLocalSearchParams();
  const kind = WARDROBE_KINDS[params.kind] ? params.kind : "clothing";

  const [item] = useState(() => takeItem());
  const [deleting, setDeleting] = useState(false);
  // The panel's Details tab (else its Outfits tab, which doesn't scroll).
  const [showDetails, setShowDetails] = useState(false);

  const form = useWardrobeItemForm({
    kind,
    item,
    onSaved: markWardrobeChanged,
    // One scrolling page, not the web's two.
    singlePage: true,
  });

  // An existing item saves on going back - not once it's being deleted.
  const { saveThenGo } = useSaveItemOnLeave({ form, enabled: form.isUpdate && !deleting });

  // An edit opened without its item (e.g. after a reload) can't work.
  useEffect(() => {
    if (params.edit && !item) {
      router.back();
    }
  }, [params.edit, item]);

  const deleteItem = async () => {
    setDeleting(true);

    try {
      await deleteWardrobeItem(kind, item._id);
      markWardrobeChanged();
      router.back();
    } catch (err) {
      setDeleting(false);
      showDialog("Delete", getErrorMessage(err, "Failed to delete item"));
    }
  };

  // Tapping the title: a new name (saved with the rest on leaving). An
  // empty one keeps the old.
  const rename = () =>
    showDialog(
      "Rename item",
      null,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "OK",
          onPress: (text) => {
            if (text.trim()) form.updateField("name", text.trim());
          },
        },
      ],
      { input: { value: form.formData.name, placeholder: "e.g. Navy linen shirt" } }
    );

  // Opened on top of this page, once any changes are saved.
  const viewOutfits = () =>
    saveThenGo(() =>
      router.push({
        pathname: "/item/outfits",
        params: { id: item._id, name: form.formData.name },
      })
    );

  // ITEM-STRIP: one of its outfits in the panel's strip.
  const openOutfit = (match) =>
    saveThenGo(() => {
      handOverOutfit(match);
      router.push("/outfit");
    });

  const createOutfit = () =>
    saveThenGo(() =>
      router.push({
        pathname: "/build-outfit",
        params: { start: item._id, startKind: kind },
      })
    );

  const confirmDelete = () =>
    showDialog("Delete", "Are you sure you want to delete this item?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: deleteItem },
    ]);

  /* -------------------- Saved -------------------- */

  // A new item only: an existing one saves as the screen goes.
  if (form.savedItem && !form.isUpdate) {
    return (
      <>
        {/* A panel page with its own back arrow and title. */}
        <Stack.Screen options={{ headerShown: false }} />
        <Screen pageTitle={form.title} onBack={() => router.back()} scroll={false}>
          <ItemSaved
            message={form.savedItem.message}
            itemId={form.savedItem.id}
            hasMatches={form.hasMatches}
            onAddAnother={form.addAnother}
          />
        </Screen>
      </>
    );
  }

  /* -------------------- Existing item -------------------- */

  // Its photo filling the page, its buttons on a pull-up panel (like an
  // outfit), its name as the title.
  if (form.isUpdate) {
    return (
      <>
        {/* ITEM-TOP: no header bar - ItemPullUpView draws its own back
            arrow, and the name (tap to rename) is on the panel. Was
            headerShown with the name as the title (onTitlePress: rename). */}
        <Stack.Screen options={{ headerShown: false }} />
        <ItemPullUpView form={form} scroll={showDetails} expanded={showDetails}>
          <ItemPanel
            form={form}
            showDetails={showDetails}
            onShowDetails={setShowDetails}
            name={form.formData.name.trim() || form.title}
            onRename={rename}
            // Outfits are found by their clothes, not their shoes.
            itemId={kind === "clothing" ? item._id : null}
            onViewOutfits={viewOutfits}
            onCreateOutfit={createOutfit}
            onOpenOutfit={openOutfit}
            onDelete={confirmDelete}
            deleting={deleting}
          />
        </ItemPullUpView>
      </>
    );
  }

  /* -------------------- New item -------------------- */

  return (
    <>
      {/* A panel page with its own back arrow and title. */}
      <Stack.Screen options={{ headerShown: false }} />
      <Screen pageTitle={form.title} onBack={() => router.back()}>
        <ItemForm form={form} onCancel={() => router.back()} />
      </Screen>
    </>
  );
}
