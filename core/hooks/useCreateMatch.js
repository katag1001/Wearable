import { useEffect, useState } from "react";

import { fetchAllClothing } from "../api/clothing.js";
import { getErrorMessage } from "../api/errors.js";
import { fetchTodayFootwear } from "../api/footwear.js";
import { createMatch } from "../api/matches.js";
import { planDay } from "../api/plan.js";
import { ITEM_CATEGORIES } from "../filters/filterDefaults.js";
import {
  emptyByCategory,
  groupClothesByType,
  itemMatchesSearch,
} from "../matches/buildOutfit.js";
import { savePlannedWorn } from "../plan/plannedWorn.js";
import { forgetPlanSuggestions } from "../plan/suggestionsMemory.js";
import { clothingGroupsFor, isInGroup } from "../wardrobe/clothingGroups.js";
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
 * the shoes added instead.
 *
 * `planDate` ("YYYY-MM-DD"): building the outfit for that day on the Plan
 * tab - one pair of shoes only, locked to the day; saving plans the outfit
 * (and favourites it). An outfit the user built before is planned as it is.
 *
 * `result` ({ title, message, ok }) is the outcome to show after a
 * submit, until `clearResult`.
 */
export const useCreateMatch = ({ planDate = null } = {}) => {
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

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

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

        setClothesByCategory(groupClothesByType(clothes));
        setFootwear(shoes?.items || []);
      } catch (err) {
        console.error("Error fetching clothing data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchItems();
  }, []);

  const allClothes = ITEM_CATEGORIES.flatMap((type) =>
    clothesByCategory[type].map((item) => ({ type, item }))
  );

  // The group's items (all of them, before the search).
  const itemsOf = (key) => {
    if (key === SHOES_CATEGORY) return footwear;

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

  /* -------------------- Submit -------------------- */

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
    } catch (err) {
      console.error("Submit failed:", err);

      setResult({
        ok: false,
        title: planDate ? "Unable to Plan Outfit" : "Unable to Submit Outfit",
        message: getErrorMessage(err, planDate ? "Failed to plan the outfit" : "Failed to create match"),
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
    searchTerm,
    setSearchTerm,
    categoryItems,

    isSelected,
    toggleItem,
    selectedItems,
    selectedShoes,
    hasFootwear: footwear.length > 0,

    // Takes everything out of the outfit (the Plan tab, on picking
    // another day).
    clearSelection: () => {
      setSelected(emptyByCategory());
      setSelectedShoes([]);
    },

    submit,
    submitting,
    result,
    clearResult: () => setResult(null),
  };
};
