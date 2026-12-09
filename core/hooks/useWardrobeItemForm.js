import { useEffect, useMemo, useState } from "react";

import { getErrorMessage } from "../api/errors.js";
import { useClothingDetection } from "../clothes/useClothingDetection.js";
import { useClothingForm } from "../clothes/useClothingForm.js";
import {
  formatMissingFields,
  suggestSubtypesFromName,
} from "../clothes/uploadHelpers.js";
import { typeLengths } from "../constants/optionsBank.js";
import { asksAboutTights, wearsWithTights } from "../matches/tights.js";
import { WARDROBE_KINDS } from "../wardrobe/itemKinds.js";
import { validateItem, validateItemPage } from "../wardrobe/itemValidation.js";
import { saveWardrobeItem } from "../wardrobe/saveWardrobeItem.js";
import { useUserGender } from "./useUserGender.js";

const LAST_PAGE = 2;

/*
 * The two-page add / edit form for a clothing item or a pair of footwear
 * (`kind`: "clothing" | "footwear" - see core/wardrobe/itemKinds.js).
 *
 * Page one: name, image, type. Page two: fabric, colours, tags (and, for
 * a skirt, dress or shorts, "Would you wear this with tights?") - filled
 * in from the name and type when a NEW item moves on from page one
 * (useClothingDetection). Editing changes only what the user changes.
 *
 * `singlePage` shows everything on one page instead (the mobile app):
 * there's no Next, Save checks every field, and page two's fields are
 * filled in when the type is chosen or the name is finished
 * (fillDetailsFromName) - the moments the user would have left page one.
 *
 * The chosen image is only uploaded on save. `onSaved` runs after a
 * successful save (e.g. to refresh the list).
 *
 * `prefill` ({ fields, fromAnalysis }) starts a NEW item filled in - from
 * the photo analysis (core/hooks/usePhotoAnalysis.js), or with just the
 * already-uploaded photo when the analysis failed. An analysed item is
 * never re-filled from its name and type. `onAddAnother` replaces "Add
 * another item"'s blank form (e.g. to go back to adding from a photo).
 */
export const useWardrobeItemForm = ({
  kind,
  item,
  prefill = null,
  onSaved,
  onAddAnother,
  singlePage = false,
}) => {
  const config = WARDROBE_KINDS[kind];
  const isUpdate = !!item;

  // "unisex" until the user's gender preference loads.
  const gender = useUserGender();

  const typeOptions = useMemo(() => config.getOptions(gender), [config, gender]);

  const form = useClothingForm(item, typeOptions, item ? null : prefill?.fields);
  const { formData, setFormData, updateField } = form;

  const { applyDetection, resetDetection } = useClothingDetection(
    // Like an edit: the analysis already chose everything.
    item || (prefill?.fromAnalysis ? prefill : null),
    setFormData,
    typeOptions
  );

  const [page, setPage] = useState(1);
  // The newly chosen image (a File on the web, { uri, name, type } on a
  // phone) - not uploaded until save.
  const [selectedImage, setSelectedImage] = useState(null);
  const [showValidation, setShowValidation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // { id, name, type, message } once saved.
  const [savedItem, setSavedItem] = useState(null);

  // Footwear's style isn't asked: it's Patterned whenever there's more than
  // one colour. (Clothing has a pattern instead, which the user picks.)
  useEffect(() => {
    const nextStyle = formData.colors.length > 1 ? "Patterned" : "Plain";

    if (formData.styles !== nextStyle) {
      updateField("styles", nextStyle);
    }
  }, [formData.colors, formData.styles, updateField]);

  const validation = singlePage
    ? validateItem(formData, !!selectedImage)
    : validateItemPage(page, formData, !!selectedImage);

  // "Please enter a name and a type." while the user has tried to move on.
  const validationMessage =
    showValidation && !validation.valid
      ? `Please enter ${formatMissingFields(validation.missing)}.`
      : "";

  // "Would you wear this with tights?" - for clothing on the tights list
  // (core/matches/tights.js). Starts on the subtype's default; choosing
  // another subtype goes back to that one's.
  const asksTights = kind === "clothing" && asksAboutTights(formData.subtype, gender);
  const wearWithTights = wearsWithTights(formData);
  const setWearWithTights = (value) => updateField("wearWithTights", value);

  // Clothing's pattern (shared/patterns.json) - the matching rules use it.
  const asksPattern = kind === "clothing";
  const setPattern = (value) => updateField("pattern", value);

  // Clothing's main fabric (shared/fabrics.json) - decides which seasons
  // its outfits belong to. "" = not known.
  const asksFabric = kind === "clothing";
  const setFabric = (value) => updateField("fabric", value);

  // Clothing's shape, for the matching's proportion rules
  // (server/services/proportionRules.js). Only the questions that apply to
  // the type: where it ends (tops, outerwear and dresses whose type doesn't
  // already decide it), where it sits (bottoms), and off the shoulder /
  // sleeves (tops and dresses). null = not known.
  const asksLength =
    kind === "clothing" &&
    ["top", "outer", "onepiece"].includes(formData.type) &&
    !typeLengths[formData.subtype];
  const asksRise = kind === "clothing" && formData.type === "bottom";
  const asksShoulderAndSleeves = kind === "clothing" && ["top", "onepiece"].includes(formData.type);
  const asksShape = asksLength || asksRise || asksShoulderAndSleeves;
  const setLength = (value) => updateField("length", value);
  const setRise = (value) => updateField("rise", value);
  const setOffShoulder = (value) => updateField("offShoulder", value);
  const setSleeves = (value) => updateField("sleeves", value);

  const subtypeSuggestions = suggestSubtypesFromName(
    formData.name,
    typeOptions,
    config.synonyms
  );

  /* -------------------- Single page -------------------- */

  // On one page, choosing the type fills in colours and tags
  // straight away (on two pages, that waits for Next).
  const chooseSubtype = (subtype) => {
    if (subtype !== formData.subtype) {
      updateField("wearWithTights", undefined);
    }

    form.chooseSubtype(subtype);

    if (singlePage) {
      applyDetection(formData.name, subtype);
    }
  };

  // For when the user finishes typing the name on a single page.
  const fillDetailsFromName = () => {
    if (singlePage && formData.name.trim()) {
      applyDetection(formData.name, formData.subtype);
    }
  };

  /* -------------------- Pages -------------------- */

  const goNext = () => {
    if (!validation.valid) {
      setShowValidation(true);
      return;
    }

    setShowValidation(false);

    if (page === 1) {
      applyDetection(formData.name, formData.subtype);
    }

    setPage((current) => Math.min(current + 1, LAST_PAGE));
  };

  // false on page one - the caller decides what Back does there.
  const goBack = () => {
    setShowValidation(false);
    setError("");

    if (page === 1) return false;

    setPage((current) => current - 1);
    return true;
  };

  /* -------------------- Save -------------------- */

  // true once saved, false if it couldn't be (missing fields or an error).
  const save = async () => {
    // Ignore repeat submits while a save is running.
    if (saving) return false;

    if (!validation.valid) {
      setShowValidation(true);
      return false;
    }

    setShowValidation(false);
    setSaving(true);
    setError("");

    try {
      const saved = await saveWardrobeItem({
        kind,
        item,
        // The answer is always saved on the item, default or not.
        formData: asksTights ? { ...formData, wearWithTights } : formData,
        image: selectedImage,
      });

      setSavedItem({
        id: saved._id,
        name: saved.name,
        type: saved.type,
        message: isUpdate
          ? config.savedMessages.updated
          : config.savedMessages.added,
      });
      setSelectedImage(null);
      // A new photo: the form now holds its key, so a later save (the
      // phone's item page can save more than once) keeps it.
      if (saved?.imageKey && saved.imageKey !== formData.imageKey) {
        updateField("imageKey", saved.imageKey);
      }

      onSaved?.(saved);
      return true;
    } catch (err) {
      console.error(`Save ${kind} error:`, err, err.response?.data);

      setError(getErrorMessage(err, err.message || `Error saving ${kind}`));
      return false;
    } finally {
      setSaving(false);
    }
  };

  // After adding one item, start a blank form for the next.
  const addAnother = () => {
    if (onAddAnother) {
      onAddAnother();
      return;
    }

    form.resetForm();
    resetDetection();

    setSelectedImage(null);
    setSavedItem(null);
    setPage(1);
    setShowValidation(false);
    setError("");
  };

  return {
    kind,
    isUpdate,
    title: isUpdate ? config.titles.update : config.titles.add,
    hasCategories: config.hasCategories,
    hasMatches: config.hasMatches,
    typeOptions,
    subtypeSuggestions,

    formData,
    updateField,
    toggleColor: form.toggleColor,
    toggleTag: form.toggleTag,
    chooseSubtype,
    fillDetailsFromName,

    asksTights,
    wearWithTights,
    setWearWithTights,

    asksPattern,
    setPattern,

    asksFabric,
    setFabric,

    asksShape,
    asksLength,
    setLength,
    asksRise,
    setRise,
    asksShoulderAndSleeves,
    setOffShoulder,
    setSleeves,

    selectedImage,
    setSelectedImage,

    page,
    isLastPage: singlePage || page === LAST_PAGE,
    goNext,
    goBack,
    validationMessage,

    save,
    saving,
    error,
    savedItem,
    addAnother,
  };
};
