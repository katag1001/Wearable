// A collection's name and a button to save it - making one ("Make") or
// renaming it ("Save"). `onSave(name)` resolves useCollections' { ok,
// error }; the error ("You already have a collection with that name.")
// shows under the field, and the field clears after a new one is made.
// (context/collections.md)

import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { COLLECTION_NAME_MAX } from "@core/collections/collectionRules.js";

import { space } from "../../theme/soft";
import { Button, Message, TextField } from "../ui";

export const CollectionNameForm = ({
  initialName = "",
  label = "New collection",
  placeholder = "e.g. Cycling to work",
  saveLabel = "Make",
  clearOnSave = true,
  onSave,
}) => {
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    if (saving) return;

    setSaving(true);
    setError(null);

    const result = await onSave(name);

    setSaving(false);

    if (!result?.ok) {
      setError(result?.error ?? "Couldn't save that.");
      return;
    }

    if (clearOnSave) setName("");
  };

  return (
    <View style={styles.form}>
      <View style={styles.row}>
        <TextField
          label={label}
          value={name}
          onChangeText={(text) => {
            setName(text);
            setError(null);
          }}
          placeholder={placeholder}
          maxLength={COLLECTION_NAME_MAX}
          autoCapitalize="sentences"
          returnKeyType="done"
          onSubmitEditing={save}
          style={styles.field}
        />
        <Button
          label={saveLabel}
          onPress={save}
          loading={saving}
          disabled={!name.trim()}
          compact
        />
      </View>
      <Message text={error} />
    </View>
  );
};

const styles = StyleSheet.create({
  form: {
    gap: space.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: space.sm,
  },
  field: {
    flex: 1,
  },
});
