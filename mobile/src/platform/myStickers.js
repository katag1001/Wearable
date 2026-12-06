// mobile/src/platform/myStickers.js
//
// The user's own stickers (the outfit builder's Stickers > Mine): photos
// they add, cut out on the phone (garmentCutout.js - the same cut-out as
// clothes) and kept ONLY on this phone, in the app's own files
// (<documents>/stickers/<id>.png). Nothing is uploaded: an outfit saves
// just the sticker's id and place, like the built-in ones
// (components/outfits/decorations.js).
//
// So on another phone, after a reinstall, or anywhere else the outfit is
// seen, the sticker isn't there and simply isn't drawn (the outfit's
// still fine).
//
// The folder is the list: no separate record to keep in step. Ids are
// "my-" + when it was added (base 36), so they sort oldest first and fit
// the server's id rule (shared/outfitLayout.json decorationId).

import { useSyncExternalStore } from "react";
import { Directory, File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import { cutOutPhoto } from "./garmentCutout";
import { pickImage } from "./imagePicker";

const ID_PREFIX = "my-";
const LABEL = "My sticker";
// The longest side kept - as big as a sticker is ever shown.
const MAX_SIDE = 800;

const listeners = new Set();
// The stickers, oldest first - null until first read. A new array whenever
// they change (so screens using useMyStickers redraw), the same otherwise.
let stickers = null;

const folder = () => {
  const dir = new Directory(Paths.document, "stickers");

  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });

  return dir;
};

const stickerOf = (file) => {
  const id = file.name.replace(/\.[^.]+$/, "");

  return { id, label: LABEL, name: LABEL, source: { uri: file.uri }, mine: true };
};

// Reads the folder. Never throws: if the phone's files can't be read,
// there are just no stickers of your own.
const load = () => {
  try {
    stickers = folder()
      .list()
      .filter((entry) => entry instanceof File && entry.name.startsWith(ID_PREFIX))
      .map(stickerOf)
      .sort((a, b) => a.id.localeCompare(b.id));
  } catch (error) {
    console.warn("Couldn't read your stickers:", error?.message || error);
    stickers = [];
  }

  listeners.forEach((listener) => listener());
};

const current = () => {
  if (stickers === null) load();
  return stickers;
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// The user's stickers, oldest first; redraws when one's added or deleted.
export const useMyStickers = () => useSyncExternalStore(subscribe, current, current);

// One of them by id, or null.
export const myStickerById = (id) =>
  id?.startsWith(ID_PREFIX) ? current().find((sticker) => sticker.id === id) ?? null : null;

// `uri` at most MAX_SIDE a side, as a PNG (keeps the cut-out see-through).
const shrinkToPng = async (uri) => {
  const first = await ImageManipulator.manipulate(uri).renderAsync();
  const { width, height } = first;
  let image = first;

  if (Math.max(width, height) > MAX_SIDE) {
    image = await ImageManipulator.manipulate(uri)
      .resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE })
      .renderAsync();
  }

  return (await image.saveAsync({ format: SaveFormat.PNG })).uri;
};

// Picks a photo (source: "camera" | "library"), cuts it out and keeps it.
// Resolves { sticker, cutOut } - cutOut false if the phone couldn't cut it
// out, so it's kept as it is - or null if the user cancelled. Throws
// imagePicker's PermissionDeniedError, or if it can't be saved.
export const addMySticker = async (source) => {
  const photo = await pickImage(source);

  if (!photo) return null;

  const cut = await cutOutPhoto(photo);
  const png = await shrinkToPng(cut.image?.uri ?? photo.uri);
  const id = `${ID_PREFIX}${Date.now().toString(36)}`;
  const saved = new File(folder(), `${id}.png`);

  new File(png).moveSync(saved);
  load();

  return { sticker: myStickerById(id), cutOut: Boolean(cut.image) };
};

// Deletes it from the phone. Outfits it's on just stop drawing it.
export const deleteMySticker = (id) => {
  try {
    const file = new File(folder(), `${id}.png`);
    if (file.exists) file.delete();
  } finally {
    load();
  }
};
