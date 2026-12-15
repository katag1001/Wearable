// The outfit screen's "Collections" section (under Tags): a chip per
// collection, lit when the outfit is in it - tapping puts it in or takes
// it out, saved straight away - and "New collection", which makes one with
// the outfit in it. `match` is the outfit; `onChange(collections)` gets
// its new list of collection ids once saved. (context/collections.md)

import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { space } from "../../theme/soft";

import { useCollections } from "@core/hooks/useCollections.js";

import { Chip, ChipRow, Message, SectionTitle } from "../ui";
import { CollectionNameSheet } from "./CollectionNameSheet";

export const OutfitCollections = ({ match, onChange }) => {
  const collections = useCollections();
  const [naming, setNaming] = useState(false);
  const [error, setError] = useState(null);
  // A chip being saved, so a double tap can't send it twice.
  const [saving, setSaving] = useState(null);

  const inThem = (match.collections ?? []).map(String);

  const toggle = async (collection) => {
    if (saving) return;

    const isIn = inThem.includes(collection._id);

    setSaving(collection._id);
    setError(null);

    const result = await collections.changeOutfits(
      collection._id,
      isIn ? { remove: [match._id] } : { add: [match._id] }
    );

    setSaving(null);

    if (!result.ok) {
      setError(result.error);
      return result;
    }

    onChange(isIn ? inThem.filter((id) => id !== collection._id) : [...inThem, collection._id]);
    return result;
  };

  const makeWithOutfit = async (name) => {
    const made = await collections.create(name);

    return made.ok ? toggle(made.collection) : made;
  };

  return (
    // PLAN-SPACING: a little room under the title (was none).
    <View style={styles.section}>
      <SectionTitle title="Collections" field />
      <ChipRow>
        {collections.collections.map((collection) => (
          <Chip
            key={collection._id}
            label={collection.name}
            selected={inThem.includes(collection._id)}
            onPress={() => toggle(collection)}
          />
        ))}
        <Chip label="New collection" icon="plus" onPress={() => setNaming(true)} />
      </ChipRow>

      <Message text={error} />

      <CollectionNameSheet
        visible={naming}
        title="New collection"
        saveLabel="Make"
        onSave={makeWithOutfit}
        onClose={() => setNaming(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  // PLAN-SPACING (new).
  section: {
    gap: space.xs,
  },
});
