import { useEffect, useState } from "react";

import { fetchAllClothing } from "../api/clothing.js";
import { getErrorMessage } from "../api/errors.js";
import { fetchTodayFootwear } from "../api/footwear.js";
import { createMatch, editMatchItems, saveMatchLayout } from "../api/matches.js";
import { planDay } from "../api/plan.js";
import { cachedTodayWeatherParams } from "../today/cachedTodayWeather.js";
import { ITEM_CATEGORIES } from "../filters/filterDefaults.js";
import {
  emptyByCategory,
  groupClothesByType,
  itemMatchesSearch,
} from "../matches/buildOutfit.js";
import { FOOTWEAR_KEY, isTextKey, stickerIdOf, toSavedLayout } from "../outfits/outfitLayout.js";
import { savePlannedWorn } from "../plan/plannedWorn.js";
import { forgetPlanSuggestions } from "../plan/suggestionsMemory.js";
import { clothingGroupsFor, isInGroup } from "../wardrobe/clothingGroups.js";
import { ALL_SHOES, footwearGroupsFor, isInFootwearGroup } from "../wardrobe/footwearGroups.js";
import { useUserGender } from "./useUserGender.js";

// The shoes' category, after the clothing ones. Shoes aren't part of the
// outfit itself - they're the shoes Today shows first with it.
export const SHOES_CATEGORY = "footwear";

/*
 * Building an outfit by hand: browse the clothes one group at a time
 * (core/wardrobe/clothingGroups.js - Shirts, Tops, Jumpers & cardigans,
 * ..., as in the wardrobe; every group shows, even an empty one), with a
 * search, tick items from any groups, then submit. Picked clothes are kept
 * by their own type (top / bottom / outer / onepiece), however they were
 * found.
 *
 * Shoes (SHOES_CATEGORY) are browsed the same way - one pair per outfit
 * (picking another swaps it), optional. The pair goes to the front of the
 * outfit's shoes, so Today shows it first; an outfit built before gets
 * the shoes added instead. SHOE-GROUPS: the shoes have their own chips
 * (`shoeGroups` - core/wardrobe/footwearGroups.js: All, Trainers, Boots,
 * ...; `shoeGroup` / `chooseShoeGroup`), All to start with.
 *
 * `planDate` ("YYYY-MM-DD"): building the outfit for that day on the Plan
 * tab - one pair of shoes only, locked to the day; saving plans the outfit
 * (and favourites it). An outfit the user built before is planned as it is.
 *
 * `editing`: an outfit (its clothes populated, its shoe ids) whose items
 * and shoes are being edited - it starts picked, with its first pair of
 * shoes; `changed` says whether anything differs from that, and saving
 * edits it (core/api/matches.js editMatchItems; the rules are
 * server/services/outfitEditService.js) instead of building a new one.
 *
 * The outfit can be arranged by hand as it's built (`layout` - Match.layout,
 * core/outfits/outfitLayout.js; `arrange(pieces)` sets it). Editing, it
 * starts from the outfit's own arrangement. Once arranged, saving saves
 * the arrangement too (PUT /match/:id/layout) - with just the pieces still
 * in the outfit, and its stickers. Never arranged: the outfit keeps the
 * automatic rows. `background` (an id, or null) / `chooseBackground(id)`:
 * the picture behind it, saved with the arrangement.
 *
 * `startWith` ({ id, kind: "clothing" | "footwear" }): a new outfit that
 * starts with that item (or pair of shoes) picked - the phone's item page's
 * Create outfit. Not an edit: nothing to compare against.
 *
 * `result` ({ title, message, ok }) is the outcome to show after a
 * submit, until `clearResult`. An edit's has `edited` (editMatchItems'
 * answer) and `shoe` (the pair picked, or null) instead of a message.
 */

// A set of clothes, the same whatever order they were picked in.
const clothesKeyOf = (items) =>
  items.map(({ item }) => String(item._id)).sort().join(",");

export const useCreateMatch = ({ planDate = null, editing = null, startWith = null } = {}) => {
  const [clothesByCategory, setClothesByCategory] = useState(emptyByCategory);
  const [footwear, setFootwear] = useState([]);
  const [loading, setLoading] = useState(true);

  // The ticked items, per category, and the shoes, in the order picked.
  const [selected, setSelected] = useState(emptyByCategory);
  const [selectedShoes, setSelectedShoes] = useState([]);

  const gender = useUserGender();
  const groups = clothingGroupsFor(gender);

  // The group on show (a group's key, or SHOES_CATEGORY).
  const [category, setCategory] = useState(groups[0].key);
  const [searchTerm, setSearchTerm] = useState("");
  // SHOE-GROUPS: the shoe chip on show.
  const shoeGroups = footwearGroupsFor(gender);
  const [shoeGroup, setShoeGroup] = useState(ALL_SHOES);

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  // Editing: what the outfit started with picked ({ clothesKey, shoeId }),
  // once its items are loaded.
  const [startedWith, setStartedWith] = useState(null);

  // The arrangement (Match.layout's pieces, or null for the automatic
  // rows), and whether it's been changed here.
  const [layout, setLayout] = useState(() => editing?.layout ?? null);
  const [layoutChanged, setLayoutChanged] = useState(false);
  // The background's id, or null (changing it counts as arranging).
  const [background, setBackground] = useState(() => editing?.background ?? null);

  // The outfit being edited, picked from the loaded items (so each has
  // every field the tiles show). Its first pair of shoes, if it's still in
  // the shoe box.
  const pickEditedOutfit = (clothesGroups, shoes) => {
    const ids = new Set((editing.clothes || []).map((item) => String(item?._id ?? item)));
    const picked = emptyByCategory();

    ITEM_CATEGORIES.forEach((type) => {
      picked[type] = clothesGroups[type].filter((item) => ids.has(String(item._id)));
    });

    const firstShoeId = editing.footwear?.[0] ? String(editing.footwear[0]) : null;
    const shoe = shoes.find((entry) => String(entry._id) === firstShoeId) ?? null;

    setSelected(picked);
    setSelectedShoes(shoe ? [shoe] : []);
    setStartedWith({
      clothesKey: clothesKeyOf(
        ITEM_CATEGORIES.flatMap((type) => picked[type].map((item) => ({ item })))
      ),
      shoeId: shoe ? String(shoe._id) : null,
    });
  };

  // The item a new outfit starts with, picked from the loaded items.
  const pickStartItem = (clothesGroups, shoes) => {
    const id = String(startWith.id);

    if (startWith.kind === "footwear") {
      const shoe = shoes.find((entry) => String(entry._id) === id);

      if (shoe) setSelectedShoes([shoe]);
      return;
    }

    const type = ITEM_CATEGORIES.find((entry) =>
      clothesGroups[entry].some((item) => String(item._id) === id)
    );

    if (type) {
      setSelected((prev) => ({
        ...prev,
        [type]: clothesGroups[type].filter((item) => String(item._id) === id),
      }));
    }
  };

  useEffect(() => {
    const fetchItems = async () => {
      try {
        const [clothes, shoes] = await Promise.all([
          fetchAllClothing(),
          // No shoes is fine - the outfit can still be built.
          fetchTodayFootwear().catch((err) => {
            console.error("Error fetching footwear:", err);
            return { items: [] };
          }),
        ]);

        const clothesGroups = groupClothesByType(clothes);

        setClothesByCategory(clothesGroups);
        setFootwear(shoes?.items || []);

        if (editing) pickEditedOutfit(clothesGroups, shoes?.items || []);
        else if (startWith?.id) pickStartItem(clothesGroups, shoes?.items || []);
      } catch (err) {
        console.error("Error fetching clothing data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchItems();
    // Once, on opening - with the outfit being edited (or the item to
    // start with), if any.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const allClothes = ITEM_CATEGORIES.flatMap((type) =>
    clothesByCategory[type].map((item) => ({ type, item }))
  );

  // The group's items (all of them, before the search).
  const itemsOf = (key) => {
    // SHOE-GROUPS: just the chosen shoe group's (was every shoe).
    if (key === SHOES_CATEGORY) {
      const group = shoeGroups.find((entry) => entry.key === shoeGroup);

      return footwear.filter((shoe) => isInFootwearGroup(shoe, group));
    }

    const group = groups.find((entry) => entry.key === key);

    return group
      ? allClothes
          .filter(({ type, item }) => isInGroup({ type, subtype: item.subtype }, group))
          .map(({ item }) => item)
      : [];
  };

  // A clothing item's own type - the bucket it's picked into.
  const typeOf = (item) =>
    allClothes.find((entry) => entry.item._id === item._id)?.type ?? item.type;

  /* -------------------- Browsing -------------------- */

  // A new group starts with an empty search.
  const chooseCategory = (next) => {
    setCategory(next);
    setSearchTerm("");
  };

  // SHOE-GROUPS: as a clothes group, with an empty search.
  const chooseShoeGroup = (next) => {
    setShoeGroup(next);
    setSearchTerm("");
  };

  const categoryItems = itemsOf(category).filter((item) =>
    itemMatchesSearch(item, searchTerm)
  );

  /* -------------------- Selecting -------------------- */

  // `itemCategory`: SHOES_CATEGORY for a shoe; anything else is clothing.
  const isSelected = (itemCategory, item) =>
    (itemCategory === SHOES_CATEGORY ? selectedShoes : selected[typeOf(item)] ?? []).some(
      (entry) => entry._id === item._id
    );

  // One pair of shoes per outfit: picking another swaps it.
  const toggleShoe = (shoe) =>
    setSelectedShoes((prev) =>
      prev.some((entry) => entry._id === shoe._id) ? [] : [shoe]
    );

  const toggleItem = (itemCategory, item) => {
    if (itemCategory === SHOES_CATEGORY) {
      toggleShoe(item);
      return;
    }

    const type = typeOf(item);

    if (!selected[type]) return;

    setSelected((prev) => ({
      ...prev,
      [type]: prev[type].some((entry) => entry._id === item._id)
        ? prev[type].filter((entry) => entry._id !== item._id)
        : [...prev[type], item],
    }));
  };

  // [{ category, item }] in category order - the clothes only.
  const selectedItems = ITEM_CATEGORIES.flatMap((itemCategory) =>
    selected[itemCategory].map((item) => ({ category: itemCategory, item }))
  );

  // The picked pair of shoes' id, or null.
  const pickedShoeId = selectedShoes[0] ? String(selectedShoes[0]._id) : null;

  // Editing: whether the items or shoes differ from what the outfit
  // started with; `changed` counts the arrangement too.
  const itemsChanged =
    !!startedWith &&
    (clothesKeyOf(selectedItems) !== startedWith.clothesKey ||
      pickedShoeId !== startedWith.shoeId);
  const changed = itemsChanged || (!!startedWith && layoutChanged);

  // [{ key, item, x, y, w }] from the Arrange canvas.
  const arrange = (pieces) => {
    setLayout(toSavedLayout(pieces));
    setLayoutChanged(true);
  };

  const chooseBackground = (id) => {
    setBackground(id ?? null);
    setLayoutChanged(true);
  };

  // The arrangement to save for these clothes: only pieces still in the
  // outfit (and the shoes, if a pair's picked), and its stickers and words
  // - null if none are left.
  const layoutFor = (clothesIds) => {
    const keys = new Set([...clothesIds.map(String), ...(pickedShoeId ? [FOOTWEAR_KEY] : [])]);
    const pieces = (layout || []).filter(
      (piece) => keys.has(piece.key) || stickerIdOf(piece.key) || isTextKey(piece.key)
    );

    return pieces.length ? pieces : null;
  };

  // Saves the arrangement on the outfit, if it was changed here. The
  // outfit's new layout fields, to show it with.
  const saveLayout = async (matchId, clothesIds) => {
    if (!layoutChanged) return {};

    const saved = await saveMatchLayout(matchId, layoutFor(clothesIds), background);

    return { layout: saved.layout ?? null, background: saved.background ?? null, userEdited: true };
  };

  /* -------------------- Submit -------------------- */

  const saveEdit = async (clothesIds) => {
    // Only the arrangement changed: the same outfit, arranged.
    const edited = itemsChanged
      ? await editMatchItems(editing._id, {
          clothesIds,
          // Left out when the shoes didn't change.
          footwearId: pickedShoeId === startedWith?.shoeId ? undefined : pickedShoeId,
          today: cachedTodayWeatherParams(),
        })
      : { match: editing, deletedId: null, today: null };

    const layoutFields = await saveLayout(edited.match._id, clothesIds);

    setResult({
      ok: true,
      edited: { ...edited, match: { ...edited.match, ...layoutFields } },
      shoe: selectedShoes[0] ?? null,
    });
  };

  // The id of the outfit made of these clothes: new, or the one the user
  // built before (the server says which).
  const outfitIdFor = async (clothesIds) => {
    try {
      return (await createMatch(clothesIds))._id;
    } catch (err) {
      const existingId = err?.response?.status === 409 && err.response.data?.matchId;

      if (existingId) return existingId;

      throw err;
    }
  };

  const savePlan = async (clothesIds) => {
    const matchId = await outfitIdFor(clothesIds);

    await saveLayout(matchId, clothesIds);
    const { plannedWorn } = await planDay({
      date: planDate,
      matchId,
      footwearId: selectedShoes[0]?._id ?? null,
    });

    // Today's own plan was worn straight away (core/plan/plannedWorn.js).
    if (plannedWorn) savePlannedWorn(plannedWorn);
    // Generate's remembered searches may now include it: search again.
    forgetPlanSuggestions();
  };

  const submit = async () => {
    if (selectedItems.length === 0) {
      setResult({
        ok: false,
        title: "No Clothing Selected",
        message: "Please select at least one clothing item.",
      });
      return;
    }

    setSubmitting(true);

    try {
      const clothesIds = selectedItems.map(({ item }) => item._id);

      if (editing) {
        await saveEdit(clothesIds);
        return;
      }

      if (planDate) {
        await savePlan(clothesIds);

        setResult({
          ok: true,
          title: "Outfit planned!",
          message: "Your outfit is saved to your favourites and planned for the day.",
        });
        return;
      }

      const saved = await createMatch(clothesIds, selectedShoes.map((shoe) => shoe._id));

      if (saved?._id) await saveLayout(saved._id, clothesIds);

      // Built before: the server put the shoes on that outfit instead.
      setResult(
        saved?.shoesAdded
          ? {
              ok: true,
              title: "Shoes added",
              message: "You'd already built this outfit, so the shoes were added to it.",
            }
          : {
              ok: true,
              title: "Outfit Submitted!",
              message:
                "Your outfit has been successfully added to the matches database.",
            }
      );
      setSelected(emptyByCategory());
      setSelectedShoes([]);
      setLayout(null);
      setBackground(null);
      setLayoutChanged(false);
    } catch (err) {
      console.error("Submit failed:", err);

      const failure = editing
        ? ["Unable to Save Outfit", "Failed to save the outfit"]
        : planDate
          ? ["Unable to Plan Outfit", "Failed to plan the outfit"]
          : ["Unable to Submit Outfit", "Failed to create match"];

      setResult({
        ok: false,
        title: failure[0],
        message: getErrorMessage(err, failure[1]),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return {
    loading,
    groups,
    category,
    chooseCategory,
    shoeGroups,
    shoeGroup,
    chooseShoeGroup,
    searchTerm,
    setSearchTerm,
    categoryItems,

    isSelected,
    toggleItem,
    selectedItems,
    selectedShoes,
    hasFootwear: footwear.length > 0,
    changed,

    layout,
    background,
    chooseBackground,
    arrange,

    // Takes everything out of the outfit (the Plan tab, on picking
    // another day).
    clearSelection: () => {
      setSelected(emptyByCategory());
      setSelectedShoes([]);
      setLayout(null);
      setBackground(null);
      setLayoutChanged(false);
    },

    submit,
    submitting,
    result,
    clearResult: () => setResult(null),
  };
};
