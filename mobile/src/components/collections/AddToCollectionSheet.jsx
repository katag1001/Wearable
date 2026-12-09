// "Add to collection" for the outfits picked on the Outfits list: a chip
// per collection - tapping one puts them all in it and closes the sheet -
// and a field to make a new collection with them in it.
// `onAdded(collection)` once they're in. (context/collections.md)

import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { useCollections } from "@core/hooks/useCollections.js";

import { space } from "../../theme/soft";
import { Chip, ChipRow, Message, SectionTitle, Sheet } from "../ui";
import { CollectionNameForm } from "./CollectionNameForm";

export const AddToCollectionSheet = ({ visible, matchIds, onAdded, onClose }) => {
  const collections = useCollections();
  const [error, setError] = useState(null);

  const addTo = async (collection) => {
    setError(null);

    const result = await collections.changeOutfits(collection._id, { add: matchIds });

    if (!result.ok) {
      setError(result.error);
      return result;
    }

    onClose();
    onAdded?.(collection);
    return result;
  };

  const makeAndAdd = async (name) => {
    const made = await collections.create(name);

    return made.ok ? addTo(made.collection) : made;
  };

  const count = matchIds.length;

  return (
    <Sheet
      visible={visible}
      title={count > 1 ? `Add ${count} outfits to` : "Add outfit to"}
      onClose={onClose}
    >
      <View style={styles.body}>
        {collections.collections.length ? (
          <ChipRow>
            {collections.collections.map((collection) => (
              <Chip key={collection._id} label={collection.name} onPress={() => addTo(collection)} />
            ))}
          </ChipRow>
        ) : (
          <SectionTitle description="No collections yet - name one below." />
        )}

        <Message text={error} />

        <CollectionNameForm saveLabel="Make & add" onSave={makeAndAdd} />
      </View>
    </Sheet>
  );
};

const styles = StyleSheet.create({
  body: {
    gap: space.md,
  },
});
