// A sheet with just a collection's name to fill in: a new, empty
// collection (the Collections view's +) or renaming one (the collection
// screen's pencil). `onSave(name)` resolves { ok, error }; it closes once
// saved. (context/collections.md)

import { Sheet } from "../ui";
import { CollectionNameForm } from "./CollectionNameForm";

export const CollectionNameSheet = ({ visible, title, initialName = "", saveLabel, onSave, onClose }) => (
  <Sheet visible={visible} title={title} onClose={onClose}>
    {/* Keyed so each opening starts from the name it's given. */}
    {visible ? (
      <CollectionNameForm
        key={initialName}
        initialName={initialName}
        label="Name"
        saveLabel={saveLabel}
        clearOnSave={false}
        onSave={async (name) => {
          const result = await onSave(name);
          if (result?.ok) onClose();
          return result;
        }}
      />
    ) : null}
  </Sheet>
);
