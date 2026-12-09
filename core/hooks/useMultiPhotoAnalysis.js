import { useEffect, useRef, useState } from "react";

import { discardPhotos, processPhoto, uploadPhoto } from "../api/images.js";
import { formatMissingFields } from "../clothes/uploadHelpers.js";
import { reportCutout } from "../images/cutoutNotice.js";
import { processItemPhoto } from "../wardrobe/processItemPhoto.js";
import { saveAnalysedItem } from "../wardrobe/saveAnalysedItem.js";
import { NOTICES } from "./usePhotoAnalysis.js";

/*
 * Adding several items at once from photos (the phone app's "Add
 * multiple", mobile/src/app/.../item/add-multiple.jsx). Each photo goes
 * through the same work as adding one (core/wardrobe/processItemPhoto.js:
 * cut out, upload, analyse), a couple at a time; one that fails doesn't
 * stop the rest.
 *
 * `rows`, one per photo, in the order picked:
 *   { id, photo, status, kind, fields, image, error, saved, photoChoice }
 * status:
 *   "waiting" / "working" - not done yet
 *   "ok"      - analysed: `kind` and `fields` ready to save
 *   "manual"  - no AI (the user opted out): only the photo was made
 *   "failed"  - couldn't analyse (`error` says why; "none" / "multiple"
 *               count as failed too). `image` may still have been made.
 *   "saved"   - `saved` { id, name }
 * `image` is the item photo shown and saved ({ imageKey }) or null;
 * `photoChoice` swaps between the cut-out and the photo as taken, as
 * usePhotoAnalysis' does (PhotoChoice).
 *
 * `running` is true while the batch is still being worked through.
 * Every photo made that no saved item uses is discarded when the row is
 * removed, re-tried or saved, and all of them when the screen closes.
 */

// The most photos at once.
export const MAX_PHOTOS = 30;
// Photos worked on at the same time.
const AT_ONCE = 2;

const NO_IMAGES = { original: null, cutout: null };

const newRow = (photo, index) => ({
  id: `${Date.now()}-${index}`,
  photo,
  status: "waiting",
  kind: null,
  fields: null,
  images: NO_IMAGES,
  usingOriginal: false,
  swapping: false,
  swapError: "",
  error: "",
  saved: null,
});

const imageOf = (row) => (row.usingOriginal || !row.images.cutout ? row.images.original : row.images.cutout);

// The phone's cut-out one photo at a time - two at once could run the
// phone out of memory.
const oneAtATime = (cutOut) => {
  if (!cutOut) return null;

  let chain = Promise.resolve();

  return (photo) => {
    const next = chain.then(() => cutOut(photo));
    chain = next.catch(() => {});
    return next;
  };
};

export const useMultiPhotoAnalysis = ({ useAi = true, cutOut = null, gender } = {}) => {
  const [rows, setRows] = useState([]);
  const [running, setRunning] = useState(false);
  const [savingAll, setSavingAll] = useState(false);

  // The latest rows, for work that's still going when they change.
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  // Each row's item photos no saved item uses: id -> [imageKey].
  const unsavedRef = useRef(new Map());
  // False once the screen has closed: late results are thrown away.
  const openRef = useRef(true);
  // Bumped when a row is re-tried or removed: its older work is ignored.
  const runsRef = useRef(new Map());
  // Rows the user removed.
  const removedRef = useRef(new Set());
  const cutOutRef = useRef(oneAtATime(cutOut));

  const updateRow = (id, change) =>
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, ...(typeof change === "function" ? change(row) : change) } : row))
    );

  const keepImage = (id, imageKey) => {
    if (!imageKey) return;
    unsavedRef.current.set(id, [...(unsavedRef.current.get(id) || []), imageKey]);
  };

  // Discards a row's unsaved photos, except `keep`.
  const discardRowImages = (id, keep = null) => {
    const unused = (unsavedRef.current.get(id) || []).filter((imageKey) => imageKey !== keep);

    unsavedRef.current.delete(id);
    discardPhotos(unused);
  };

  // Closing the screen: everything unsaved goes.
  useEffect(
    () => () => {
      openRef.current = false;
      discardPhotos([...unsavedRef.current.values()].flat());
      unsavedRef.current.clear();
    },
    []
  );

  /* -------------------- Working through the photos -------------------- */

  const processRow = async (id, photo) => {
    const run = (runsRef.current.get(id) || 0) + 1;
    runsRef.current.set(id, run);

    updateRow(id, { ...newRow(photo, 0), id, status: "working" });

    const outcome = await processItemPhoto(photo, { useAi, cutOut: cutOutRef.current });

    // Closed, removed or re-tried meanwhile.
    if (!openRef.current || removedRef.current.has(id) || runsRef.current.get(id) !== run) {
      discardPhotos([outcome.image?.imageKey]);
      return;
    }

    const made = outcome.image;
    keepImage(id, made?.imageKey);
    if (made) reportCutout(made.removedBy);

    const images = made
      ? made.removedBy
        ? { original: null, cutout: { imageKey: made.imageKey } }
        : { original: { imageKey: made.imageKey }, cutout: null }
      : NO_IMAGES;

    if (outcome.status === "ok") {
      updateRow(id, { status: "ok", images, kind: outcome.kind, fields: outcome.fields });
      return;
    }

    if (outcome.status === "manual") {
      updateRow(id, { status: "manual", images });
      return;
    }

    updateRow(id, {
      status: "failed",
      images,
      error: outcome.status === "failed" ? outcome.error : NOTICES[outcome.status],
    });
  };

  // `photos`: the picked photos (imagePicker's { uri, name, type }).
  const start = async (photos) => {
    const picked = photos.slice(0, MAX_PHOTOS).map(newRow);
    const queue = picked.map((row) => row.id);
    const photoOf = new Map(picked.map((row) => [row.id, row.photo]));

    setRows(picked);
    setRunning(true);

    const worker = async () => {
      while (queue.length && openRef.current) {
        const id = queue.shift();

        // Removed before its turn.
        if (removedRef.current.has(id)) continue;

        await processRow(id, photoOf.get(id));
      }
    };

    await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, worker));

    if (openRef.current) setRunning(false);
  };

  // A failed row, from the start again.
  const retry = (id) => {
    const row = rowsRef.current.find((each) => each.id === id);
    if (!row) return;

    discardRowImages(id);
    processRow(id, row.photo);
  };

  const remove = (id) => {
    removedRef.current.add(id);
    discardRowImages(id);
    setRows((current) => current.filter((row) => row.id !== id));
  };

  /* -------------------- The photo shown -------------------- */

  // "Use original photo": the photo as taken - made now if it wasn't yet.
  const chooseOriginal = async (id) => {
    const row = rowsRef.current.find((each) => each.id === id);
    if (!row || row.swapping) return;

    if (row.images.original) {
      updateRow(id, { usingOriginal: true, swapError: "" });
      return;
    }

    updateRow(id, { swapping: true, swapError: "" });

    try {
      const made = await processPhoto(await uploadPhoto(row.photo), { background: "none" });

      if (!openRef.current || removedRef.current.has(id)) {
        discardPhotos([made?.imageKey]);
        return;
      }

      keepImage(id, made.imageKey);
      updateRow(id, (current) => ({
        images: { ...current.images, original: { imageKey: made.imageKey } },
        usingOriginal: true,
        swapping: false,
      }));
    } catch (err) {
      console.error("Original photo error:", err);
      updateRow(id, { swapping: false, swapError: "Couldn't upload the original photo. Please try again." });
    }
  };

  const chooseCutout = (id) => updateRow(id, { usingOriginal: false, swapError: "" });

  /* -------------------- Saving -------------------- */

  // An item saved from its own form (Edit / Fill in manually).
  const markSaved = (id, saved) => {
    discardRowImages(id, saved.imageKey);
    updateRow(id, { status: "saved", error: "", saved: { id: saved._id, name: saved.name } });
  };

  // The analysis took clothing for footwear (or the other way round): the
  // row's form starts again as the other kind, keeping the user's fields
  // except the type.
  const switchKind = (id, fields) =>
    updateRow(id, (row) => ({
      kind: row.kind === "clothing" ? "footwear" : "clothing",
      fields: { ...fields, subtype: "", type: "" },
    }));

  // "Save all": every analysed row as it is, one after another. Failed rows
  // are left for the user. Resolves to how many were saved.
  const saveAll = async () => {
    if (savingAll) return 0;

    setSavingAll(true);
    let count = 0;

    for (const row of rowsRef.current.filter((each) => each.status === "ok")) {
      const imageKey = imageOf(row)?.imageKey;

      try {
        const result = await saveAnalysedItem({ kind: row.kind, fields: row.fields, imageKey, gender });

        if (!openRef.current) return count;

        if (result.missing) {
          updateRow(row.id, { error: `Needs ${formatMissingFields(result.missing)} - tap Edit.` });
          continue;
        }

        markSaved(row.id, result.saved);
        count += 1;
      } catch (err) {
        console.error("Save all error:", err, err.response?.data);
        if (!openRef.current) return count;
        updateRow(row.id, { error: "Couldn't save this one. Please try again." });
      }
    }

    setSavingAll(false);
    return count;
  };

  /* -------------------- What the screen reads -------------------- */

  const shownRows = rows.map((row) => ({
    id: row.id,
    photo: row.photo,
    status: row.status,
    kind: row.kind,
    fields: row.fields,
    image: imageOf(row),
    error: row.error,
    saved: row.saved,
    photoChoice: row.images.cutout
      ? {
          usingOriginal: row.usingOriginal,
          swapping: row.swapping,
          error: row.swapError,
          chooseOriginal: () => chooseOriginal(row.id),
          chooseCutout: () => chooseCutout(row.id),
        }
      : null,
  }));

  return {
    rows: shownRows,
    running,
    savingAll,
    // Anything not yet saved (leaving would lose it).
    hasUnsaved: rows.some((row) => row.status !== "saved"),
    canSaveAll: !running && rows.some((row) => row.status === "ok"),
    allSaved: rows.length > 0 && rows.every((row) => row.status === "saved"),

    start,
    retry,
    remove,
    switchKind,
    markSaved,
    saveAll,
  };
};
