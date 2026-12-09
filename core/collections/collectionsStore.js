// core/collections/collectionsStore.js
//
// The user's collections, kept once in memory for every screen that shows
// them (Today's sheet, the outfit screen, the Outfits tab, Plan's
// Generate, the weekly preferences) - read through useCollections. Each
// change is saved on the server, then the list is fetched again (counts
// and covers change with it). Tied to the logged-in user, so another
// user's list is never shown.

import { getStorage } from "../config.js";
import { STORAGE_KEYS } from "../storageKeys.js";
import {
  changeCollectionOutfits,
  createCollection,
  deleteCollection,
  fetchCollections,
  renameCollection,
} from "../api/collections.js";

// collections: [{ _id, name, count, cover }] or null until loaded.
let state = { user: null, collections: null, loading: false, failed: false };
let request = null;
const listeners = new Set();

const currentUser = () => getStorage().getItem(STORAGE_KEYS.user);

const setState = (changes) => {
  state = { ...state, ...changes };
  listeners.forEach((listener) => listener());
};

export const subscribeToCollections = (listener) => {
  listeners.add(listener);

  return () => listeners.delete(listener);
};

// Another user's list, never shown. One object, so useSyncExternalStore
// sees the same snapshot each time.
const NOT_LOADED = { user: null, collections: null, loading: false, failed: false };

// The list for the logged-in user (collections null until it's theirs).
export const getCollectionsState = () => (state.user === currentUser() ? state : NOT_LOADED);

// Fetches the list (once at a time). `force`: even if it's already here.
export const loadCollections = ({ force = false } = {}) => {
  const user = currentUser();

  if (!user) return Promise.resolve([]);
  if (!force && state.user === user && state.collections) return Promise.resolve(state.collections);
  if (request && !force) return request;

  setState({ loading: true, failed: false, ...(state.user !== user ? { user, collections: null } : {}) });

  const thisRequest = fetchCollections()
    .then((collections) => {
      if (request === thisRequest) setState({ user, collections, loading: false });
      return collections;
    })
    .catch((err) => {
      if (request === thisRequest) setState({ loading: false, failed: true });
      throw err;
    })
    .finally(() => {
      if (request === thisRequest) request = null;
    });

  request = thisRequest;
  return thisRequest;
};

const reloadAfter = async (saving) => {
  const result = await saving;

  loadCollections({ force: true }).catch((err) =>
    console.error("Failed to reload collections:", err)
  );

  return result;
};

// Each resolves once saved; the list reloads behind it.
export const addCollection = (name) => reloadAfter(createCollection(name));
export const renameUserCollection = (id, name) => reloadAfter(renameCollection(id, name));
export const removeCollection = (id) => reloadAfter(deleteCollection(id));
export const changeOutfitsIn = (id, changes) => reloadAfter(changeCollectionOutfits(id, changes));
