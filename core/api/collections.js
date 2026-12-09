// core/api/collections.js
//
// The user's outfit collections (server/controllers/collectionControllers.js,
// context/collections.md).

import { api } from "./client.js";

// [{ _id, name, count, cover }] alphabetical - `cover` an outfit (clothes
// populated) or null.
export const fetchCollections = async () => {
  const response = await api.get("/collections");

  return Array.isArray(response.data?.collections) ? response.data.collections : [];
};

// Resolves { _id, name }. 409 if the name is taken.
export const createCollection = async (name) => {
  const response = await api.post("/collections", { name });

  return response.data.collection;
};

// Resolves { _id, name }. 409 if the name is taken.
export const renameCollection = async (id, name) => {
  const response = await api.put(`/collections/${id}`, { name });

  return response.data.collection;
};

// The outfits stay; weekdays defaulting to it go back to no tag.
export const deleteCollection = async (id) => {
  const response = await api.delete(`/collections/${id}`);

  return response.data;
};

// Puts outfits in (`add`) and takes them out (`remove`). Resolves
// { count }.
export const changeCollectionOutfits = async (id, { add = [], remove = [] }) => {
  const response = await api.put(`/collections/${id}/outfits`, { add, remove });

  return response.data;
};
