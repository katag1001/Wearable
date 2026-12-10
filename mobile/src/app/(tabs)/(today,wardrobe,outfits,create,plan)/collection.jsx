// One collection (?id=<collection id>), opened from the Outfits tab's
// Collections view: the Outfits list (OutfitsList) with only its outfits,
// under a back arrow and its name. The pencil renames it; Delete
// collection (under the outfits) asks first, then goes back - the outfits
// stay. Selecting outfits offers "Remove from collection".
// (context/collections.md)

import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useCollections } from "@core/hooks/useCollections.js";

import { colors } from "../../../theme/tokens";
import { space } from "../../../theme/soft";
import { CollectionNameSheet } from "../../../components/collections/CollectionNameSheet";
import { OutfitsList } from "../../../components/outfits/OutfitsList";
import { markOutfitsChanged } from "../../../components/outfits/outfitsChanged";
import { Atmosphere } from "../../../components/soft";
import { showDialog } from "../../../components/soft/Dialog";
import { Button } from "../../../components/ui";

export default function CollectionScreen() {
  const { id } = useLocalSearchParams();
  const collections = useCollections();
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const collectionId = typeof id === "string" ? id : null;
  const name = collections.nameOf(collectionId);

  const deleteIt = async () => {
    setDeleting(true);

    const result = await collections.remove(collectionId);

    if (!result.ok) {
      setDeleting(false);
      showDialog("Couldn't delete it", result.error, [{ text: "OK" }]);
      return;
    }

    markOutfitsChanged();
    router.back();
  };

  const confirmDelete = () =>
    showDialog(
      "Delete collection",
      `Delete ${name}? Its outfits stay in your outfits.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: deleteIt },
      ]
    );

  return (
    <SafeAreaView style={styles.screen} edges={[]}> {/* OVERHAUL #33: was edges={["top"]} - the list's top panel runs up under the status bar itself */}
      <Atmosphere />

      <OutfitsList
        key={collectionId ?? "none"}
        title={name ?? "Collection"}
        onBack={() => router.back()}
        collection={collectionId ? { _id: collectionId, name: name ?? "this collection" } : null}
        headerIcon={{ icon: "edit-2", label: "Rename collection", onPress: () => setRenaming(true) }}
        footer={
          <Button
            label="Delete collection"
            variant="text"
            onPress={confirmDelete}
            loading={deleting}
            style={styles.delete}
          />
        }
      />

      <CollectionNameSheet
        visible={renaming}
        title="Rename collection"
        initialName={name ?? ""}
        saveLabel="Save"
        onSave={(newName) => collections.rename(collectionId, newName)}
        onClose={() => setRenaming(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.pageBackground,
  },
  delete: {
    marginTop: space.lg,
  },
});
