import { useEffect, useMemo, useRef, useState } from "react";

import { fetchTodayFootwear, unwearFootwear, wearFootwear } from "../api/footwear.js";
import { cacheFootwear, getCachedFootwear } from "../footwear/footwearCache.js";
import { applyCachedOrder, readTodayWeather } from "../footwear/footwearOrder.js";
import {
  FOOTWEAR_RANKING_VERSION,
  getOuterColours,
  getPairingSubtype,
  isOutfitPatterned,
  rankFootwear,
} from "../footwear/footwearRanking.js";
import { getPlannedWorn } from "../plan/plannedWorn.js";
import { wornValuesOf } from "../today/wornSnapshot.js";
import { isDateToday } from "../utils/dates.js";

/*
 * The shoes for each of today's outfits: all the user's footwear, best
 * first for that outfit and today's weather (footwearRanking.js). Each
 * outfit shows its top shoe, or the one picked for it with Change shoes.
 *
 * Wearing a shoe (with the outfit) marks it worn and puts it first on the
 * outfit, so the outfit shows it first next time. Wearing a different
 * shoe - or a different outfit - undoes the previous shoe's worn values
 * and the outfit's shoes, if this device marked it worn.
 *
 * A shoe worn today on another device (this device has no record of its
 * own) is found from its lastWornDate and shown with the worn outfit -
 * but, with no snapshot, can't be undone; it stays counted.
 *
 * `outfits`: every outfit that may be shown (today's list and the worn
 * one). `wornMatchId`: the outfit worn today, or null.
 */

const matchIdOf = (outfit) => outfit?.matchId?._id ?? null;
const bottomOf = (outfit) => getPairingSubtype(outfit?.matchId?.clothes);
const tightsOf = (outfit) => Boolean(outfit?.withTights);
const outerColoursOf = (outfit) => getOuterColours(outfit?.matchId?.clothes);
// The shoes worn with the outfit before, most recent first.
const rememberedOf = (outfit) => (outfit?.matchId?.footwear || []).map(String);

// What an order was ranked for besides its bottom: the ranking rules'
// version, tights, the outer's colours and the remembered shoes. A cached
// order made for anything else is ranked again.
const rankedForOf = (outfit) =>
  [
    FOOTWEAR_RANKING_VERSION,
    tightsOf(outfit),
    ...outerColoursOf(outfit),
    "worn",
    ...rememberedOf(outfit),
  ].join("|");

export const useTodayFootwear = ({ outfits, wornMatchId, todayTag }) => {
  const [cached] = useState(getCachedFootwear);

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  // Each outfit's shoe ids in display order - ranked once per outfit so
  // wearing doesn't reshuffle the list while browsing.
  const [orders, setOrders] = useState(cached.orders);
  const [chosen, setChosen] = useState(cached.chosen);

  const [worn, setWornState] = useState(cached.worn);
  const [saving, setSaving] = useState(false);

  // Read by the async wear / undo steps, which outlive their render.
  const wornRef = useRef(worn);
  const setWorn = (value) => {
    wornRef.current = value;
    setWornState(value);
  };

  // Whether this device had its own record of today's shoe on opening.
  // Only without one is a shoe worn elsewhere picked up - with one, this
  // device's choice (and its undo) wins.
  const [hadLocalWorn] = useState(() => Boolean(cached.worn));

  // Outfits ranked since opening - a cached order is only checked against
  // the fresh footwear (deleted / new shoes) once.
  const ranked = useRef(new Set());

  const loaded = data !== null;

  /* -------------------- Load -------------------- */

  useEffect(() => {
    let cancelled = false;

    fetchTodayFootwear()
      .then((fresh) => {
        if (!cancelled) setData(fresh);
      })
      .catch((err) => {
        console.error("Failed to load footwear:", err);
        if (!cancelled) setError("Couldn't load your footwear.");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  /* -------------------- Orders -------------------- */

  // Changes whenever an outfit is added, or its bottom, tights or outer
  // colours change (outfits cached earlier in the day may not carry
  // subtypes or colours until the Today page's background refresh brings
  // them).
  const outfitsKey = (outfits || [])
    .map(
      (outfit) =>
        `${matchIdOf(outfit)}|${bottomOf(outfit)}|${rankedForOf(outfit)}`
    )
    .join(",");

  useEffect(() => {
    if (!data) return;

    const { weather } = readTodayWeather();
    const added = {};

    for (const outfit of outfits || []) {
      const matchId = matchIdOf(outfit);
      const bottomSubtype = bottomOf(outfit);
      const rankedFor = rankedForOf(outfit);

      const cachedOrder = orders[matchId];
      const existing =
        cachedOrder?.rankedFor === rankedFor ? cachedOrder : null;

      if (
        !matchId ||
        (ranked.current.has(matchId) &&
          existing &&
          (existing.bottomSubtype ?? null) === bottomSubtype)
      ) {
        continue;
      }

      const rankedShoes = rankFootwear(data.items, {
        gender: data.gender,
        bottomSubtype,
        weather,
        todayTag,
        withTights: tightsOf(outfit),
        outfitColors: outfit.matchId.colors || [],
        outerColors: outerColoursOf(outfit),
        outfitPatterned: isOutfitPatterned(outfit.matchId),
        colourLevel: data.colourLevel,
        rememberedIds: rememberedOf(outfit),
      });

      ranked.current.add(matchId);
      added[matchId] = {
        bottomSubtype,
        rankedFor,
        footwearIds: applyCachedOrder(rankedShoes, existing, bottomSubtype).map(
          (item) => item._id
        ),
      };
    }

    if (Object.keys(added).length > 0) {
      setOrders((prev) => ({ ...prev, ...added }));
    }
    // Ranked once per outfit - worn changing later must not
    // reshuffle the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, outfitsKey]);

  // Saved straight away on every change, so an undone shoe can never be
  // undone a second time after a reload.
  useEffect(() => {
    cacheFootwear({ orders, chosen, worn });
  }, [orders, chosen, worn]);

  /* -------------------- Worn on another device -------------------- */

  useEffect(() => {
    if (!data || !wornMatchId || wornRef.current || hadLocalWorn) return;

    // Today's plan's shoe comes with its undo values (below).
    if (getPlannedWorn(wornMatchId)?.shoe) return;

    const shoeWornToday = data.items.find((item) => isDateToday(item.lastWornDate));

    if (shoeWornToday) {
      setWorn({ footwearId: shoeWornToday._id, matchId: wornMatchId, snapshot: null });
    }
    // Once the footwear and the worn outfit are known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, wornMatchId]);

  /* -------------------- State helpers -------------------- */

  // May run before the footwear has loaded (undoing a shoe on mount) - the
  // fresh load then carries the change anyway.
  const updateItem = (item) =>
    setData((prev) => prev && {
      ...prev,
      items: prev.items.map((entry) =>
        entry._id === item._id ? { ...entry, ...item } : entry
      ),
    });

  /* -------------------- Undo a worn shoe -------------------- */

  // Only for a shoe this device marked worn - one worn elsewhere has no
  // snapshot, so it stays counted.
  const undoWorn = async (entry) => {
    if (!entry?.snapshot) return;

    const { item } = await unwearFootwear(
      entry.footwearId,
      entry.snapshot,
      entry.matchId,
      entry.previousFootwear
    );

    updateItem(item);
  };

  // A different outfit was worn since this shoe was picked (e.g. on
  // another device) - the shoe went with the old outfit, so take it back
  // off. Wearing here always wears the shoe first, so this doesn't fire.
  useEffect(() => {
    const previous = wornRef.current;

    if (!previous || !wornMatchId || previous.matchId === wornMatchId) return;

    setWorn(null);

    undoWorn(previous).catch((err) =>
      console.error("Failed to undo the previous shoe:", err)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wornMatchId]);

  // Today's plan worn by the server with its locked shoe
  // (core/plan/plannedWorn.js): that shoe is today's, with the values from
  // before, so changing it undoes it like a shoe worn here. Runs after the
  // effect above, which has taken any earlier shoe back off.
  useEffect(() => {
    const plannedShoe = getPlannedWorn(wornMatchId)?.shoe;

    if (!plannedShoe || wornRef.current) return;

    setWorn({
      footwearId: plannedShoe.footwearId,
      matchId: wornMatchId,
      snapshot: plannedShoe.snapshot,
      previousFootwear: plannedShoe.previousFootwear,
    });
  }, [wornMatchId]);

  /* -------------------- Shoes per outfit -------------------- */

  const byId = useMemo(
    () => new Map((data?.items || []).map((item) => [item._id, item])),
    [data]
  );

  // The outfit's shoes in order, best first.
  const shoesFor = (outfit) =>
    (orders[matchIdOf(outfit)]?.footwearIds || [])
      .map((id) => byId.get(id))
      .filter(Boolean);

  // The shoe worn today with this outfit, if any.
  const wornShoeFor = (outfit) => {
    const matchId = matchIdOf(outfit);

    return matchId && worn?.matchId === matchId
      ? byId.get(worn.footwearId) ?? null
      : null;
  };

  // The shoe shown with an outfit: the one picked for it, else the one
  // worn with it, else its best.
  const shoeFor = (outfit) => {
    const matchId = matchIdOf(outfit);

    if (!matchId) return null;

    return (
      byId.get(chosen[matchId]) ||
      wornShoeFor(outfit) ||
      shoesFor(outfit)[0] ||
      null
    );
  };

  // Picked with Change shoes - shown with the outfit, nothing saved.
  const choose = (outfit, shoe) => {
    const matchId = matchIdOf(outfit);

    if (!matchId || !shoe) return;

    setChosen((prev) => ({ ...prev, [matchId]: shoe._id }));
  };

  /* -------------------- Wear -------------------- */

  // Marks the shoe worn with the outfit, undoing the previous shoe.
  // Resolves true once saved (or already worn), false if it wasn't.
  const wearWith = async (outfit, shoe) => {
    const matchId = matchIdOf(outfit);
    const previous = wornRef.current;

    if (!matchId || !shoe) return false;

    if (previous?.footwearId === shoe._id && previous?.matchId === matchId) {
      return true;
    }

    setSaving(true);

    try {
      if (previous) {
        await undoWorn(previous);
        setWorn(null);
      }

      // The same shoe moved from another outfit was just undone: its
      // values are the undo's snapshot (`shoe` is the copy from before).
      const undone = previous?.footwearId === shoe._id && previous.snapshot;
      const snapshot = undone ? previous.snapshot : wornValuesOf(shoe);

      // Already worn today and not undone here (another device, or its
      // undo failed): it's today's shoe, but it isn't counted twice.
      if (isDateToday(snapshot.lastWornDate)) {
        setWorn({ footwearId: shoe._id, matchId, snapshot: null });
        return true;
      }

      const { item, previousFootwear } = await wearFootwear(shoe._id, matchId);

      updateItem(item);

      setWorn({ footwearId: shoe._id, matchId, snapshot, previousFootwear });
      return true;
    } catch (err) {
      console.error("Failed to mark shoe worn:", err);
      return false;
    } finally {
      setSaving(false);
    }
  };

  // Takes the worn shoe back off (the outfit it was worn with failed to
  // save).
  const takeOff = async () => {
    const previous = wornRef.current;

    if (!previous) return;

    setWorn(null);

    try {
      await undoWorn(previous);
    } catch (err) {
      console.error("Failed to undo the shoe:", err);
    }
  };

  return {
    loading: !data,
    error,
    // The running shoe trends - for everyone (TODAY-ACTIONS; was empty
    // unless the user cared a lot about trends) - core/today/trendNote.js
    // shoeTrendNoteOf.
    shoeTrends: data?.shoeTrends || [],
    hasFootwear: byId.size > 0,
    shoesFor,
    shoeFor,
    wornShoeFor,
    choose,
    wearWith,
    takeOff,
    saving,
  };
};
