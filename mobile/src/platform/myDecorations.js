// mobile/src/platform/myDecorations.js
//
// The user's own stickers and backgrounds (the outfit builder's Stickers >
// Mine and Backgrounds > Mine): photos they add, kept ONLY on this phone,
// in the app's own files (<documents>/stickers, <documents>/backgrounds).
// Nothing is uploaded: an outfit saves just the id (and a sticker's
// place), like the built-in ones (components/outfits/decorations.js).
//  - A sticker is cut out on the phone first (garmentCutout.js - the same
//    cut-out as clothes) and kept as a see-through PNG.
//  - A background is cropped to the outfit's shape as it's picked, and
//    kept as a JPEG.
//
// So on another phone, after a reinstall, or anywhere else the outfit is
// seen, it isn't there and simply isn't drawn (the outfit's still fine).
//
// Each folder is the list: no separate record to keep in step. Ids are a
// prefix + when it was added (base 36), so they sort oldest first and fit
// the server's id rule (shared/outfitLayout.json decorationId).

import { useSyncExternalStore } from "react";
import { Directory, File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import { cutOutPhoto } from "./garmentCutout";
import { pickImage } from "./imagePicker";

const KINDS = {
  stickers: {
    folder: "stickers",
    prefix: "my-",
    label: "My sticker",
    // As big as a sticker is ever shown.
    maxSide: 800,
    format: SaveFormat.PNG,
    extension: "png",
    cutOut: true,
  },
  backgrounds: {
    folder: "backgrounds",
    prefix: "mybg-",
    label: "My background",
    // Fills the whole outfit, so a little bigger.
    maxSide: 1200,
    format: SaveFormat.JPEG,
    extension: "jpg",
    cutOut: false,
    // The outfit's shape (width : height - core CANVAS_ASPECT is 4/3 tall).
    aspect: [3, 4],
  },
};

const JPEG_QUALITY = 0.85;

// kind -> the items, oldest first (null until first read). A new array
// whenever they change (so screens using them redraw), the same otherwise.
const lists = { stickers: null, backgrounds: null };
const listeners = new Set();

const folderOf = (kind) => {
  const dir = new Directory(Paths.document, KINDS[kind].folder);

  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });

  return dir;
};

const itemOf = (kind, file) => {
  const { label } = KINDS[kind];
  const id = file.name.replace(/\.[^.]+$/, "");

  return { id, label, name: label, source: { uri: file.uri }, mine: true };
};

// Reads a folder. Never throws: if the phone's files can't be read, there
// are just none of your own.
const load = (kind) => {
  try {
    lists[kind] = folderOf(kind)
      .list()
      .filter((entry) => entry instanceof File && entry.name.startsWith(KINDS[kind].prefix))
      .map((file) => itemOf(kind, file))
      .sort((a, b) => a.id.localeCompare(b.id));
  } catch (error) {
    console.warn(`Couldn't read your ${kind}:`, error?.message || error);
    lists[kind] = [];
  }

  listeners.forEach((listener) => listener());
};

const current = (kind) => {
  if (lists[kind] === null) load(kind);
  return lists[kind];
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const byId = (kind, id) =>
  id?.startsWith(KINDS[kind].prefix) ? current(kind).find((item) => item.id === id) ?? null : null;

// `uri` at most maxSide a side, in the kind's format.
const shrink = async (uri, { maxSide, format }) => {
  const first = await ImageManipulator.manipulate(uri).renderAsync();
  const { width, height } = first;
  let image = first;

  if (Math.max(width, height) > maxSide) {
    image = await ImageManipulator.manipulate(uri)
      .resize(width >= height ? { width: maxSide } : { height: maxSide })
      .renderAsync();
  }

  return (await image.saveAsync({ format, compress: JPEG_QUALITY })).uri;
};

// Picks a photo (source: "camera" | "library") and keeps it - a sticker
// cut out first. Resolves { item, cutOut } - cutOut false if a sticker
// couldn't be cut out, so it's kept as it is - or null if the user
// cancelled. Throws imagePicker's PermissionDeniedError, or if it can't be
// saved. STICKER-CUT: `cutOut: false` keeps a sticker's whole photo (the
// user chose not to cut its background out).
const add = async (kind, source, { cutOut = true } = {}) => {
  const spec = KINDS[kind];
  const photo = await pickImage(source, { aspect: spec.aspect });

  if (!photo) return null;

  const cut = spec.cutOut && cutOut ? await cutOutPhoto(photo) : null;
  const shrunk = await shrink(cut?.image?.uri ?? photo.uri, spec);
  const id = `${spec.prefix}${Date.now().toString(36)}`;

  new File(shrunk).moveSync(new File(folderOf(kind), `${id}.${spec.extension}`));
  load(kind);

  return { item: byId(kind, id), cutOut: Boolean(cut?.image) };
};

// Deletes it from the phone. Outfits it's on just stop drawing it.
const remove = (kind, id) => {
  try {
    const file = new File(folderOf(kind), `${id}.${KINDS[kind].extension}`);
    if (file.exists) file.delete();
  } finally {
    load(kind);
  }
};

const useList = (kind) =>
  useSyncExternalStore(
    subscribe,
    () => current(kind),
    () => current(kind)
  );

// Stickers: { id, label, name, source, mine }.
export const useMyStickers = () => useList("stickers");
export const myStickerById = (id) => byId("stickers", id);
export const addMySticker = (source, options) => add("stickers", source, options); // STICKER-CUT: options
export const deleteMySticker = (id) => remove("stickers", id);

// Backgrounds: { id, label, name, source, mine }.
export const useMyBackgrounds = () => useList("backgrounds");
export const myBackgroundById = (id) => byId("backgrounds", id);
export const addMyBackground = (source) => add("backgrounds", source);
export const deleteMyBackground = (id) => remove("backgrounds", id);
