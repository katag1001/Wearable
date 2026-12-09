import { useCallback, useEffect, useSyncExternalStore } from "react";

import { getErrorMessage } from "../api/errors.js";
import {
  addCollection,
  changeOutfitsIn,
  getCollectionsState,
  loadCollections,
  removeCollection,
  renameUserCollection,
  subscribeToCollections,
} from "../collections/collectionsStore.js";
import { cleanCollectionName, COLLECTION_NAME_MAX } from "../collections/collectionRules.js";

const NAME_NEEDED = `Give it a name of up to ${COLLECTION_NAME_MAX} characters.`;

/*
 * The user's outfit collections (context/collections.md), shared by every
 * screen through core/collections/collectionsStore.js - loaded on first
 * use. The changes resolve { ok, collection?, count?, error } so a screen
 * can show the server's message ("You already have a collection with that
 * name.").
 */
export const useCollections = () => {
  const state = useSyncExternalStore(subscribeToCollections, getCollectionsState);

  useEffect(() => {
    loadCollections().catch((err) => console.error("Failed to load collections:", err));
  }, []);

  const run = useCallback(async (saving, fallback) => {
    try {
      return { ok: true, ...(await saving()) };
    } catch (err) {
      console.error(fallback, err);
      return { ok: false, error: getErrorMessage(err, fallback) };
    }
  }, []);

  const create = (name) => {
    const clean = cleanCollectionName(name);

    if (!clean) return Promise.resolve({ ok: false, error: NAME_NEEDED });

    return run(async () => ({ collection: await addCollection(clean) }), "Couldn't make the collection.");
  };

  const rename = (id, name) => {
    const clean = cleanCollectionName(name);

    if (!clean) return Promise.resolve({ ok: false, error: NAME_NEEDED });

    return run(
      async () => ({ collection: await renameUserCollection(id, clean) }),
      "Couldn't rename the collection."
    );
  };

  const remove = (id) => run(() => removeCollection(id), "Couldn't delete the collection.");

  // { add: [matchIds], remove: [matchIds] }
  const changeOutfits = (id, changes) =>
    run(() => changeOutfitsIn(id, changes), "Couldn't change the collection.");

  return {
    // [{ _id, name, count, cover }] alphabetical, or [] until loaded.
    collections: state.collections ?? [],
    loaded: Boolean(state.collections),
    loading: state.loading,
    failed: state.failed,
    reload: () => loadCollections({ force: true }).catch(() => {}),
    nameOf: (id) => state.collections?.find((collection) => collection._id === id)?.name ?? null,

    create,
    rename,
    remove,
    changeOutfits,
  };
};
