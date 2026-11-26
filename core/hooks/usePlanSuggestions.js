import { useEffect, useRef, useState } from "react";

import { getErrorMessage } from "../api/errors.js";
import { planDay, suggestOutfits } from "../api/plan.js";
import { dayWeatherParams } from "../plan/dayWeather.js";
import { fetchTagForDay, tagsFor } from "../plan/planOccasions.js";
import { savePlannedWorn } from "../plan/plannedWorn.js";
import {
  forgetPlanSuggestions,
  hasDayTag,
  rememberDayTag,
  rememberIndex,
  rememberPick,
  rememberResult,
  rememberedDayTag,
  rememberedPick,
  rememberedResult,
} from "../plan/suggestionsMemory.js";
import { usePlanFootwear } from "./usePlanFootwear.js";

/*
 * A planned day's recommendations: Today's picking run for that day's
 * weather (server/services/dayOutfitService.js), only outfits for the
 * chosen plan or tag, one at a time with their shoes. Swiping never
 * rejects. "Plan this" plans the outfit on show with its shoe (and
 * favourites it); today itself is worn straight away.
 *
 * Starts "by tag" on the weekday's tag from the weekly preferences, or
 * on the last plan / tag picked this session. Searches already done this
 * session come straight back (core/plan/suggestionsMemory.js).
 * `weather`: the day's (useDayWeather), `latitude` for its season.
 */
// One search: the day, its weather and the tags.
const keyFor = (date, weather, tags) =>
  [date, weather?.min, weather?.max, weather?.code, tags.join("|")].join("~");

export const usePlanSuggestions = ({ date, weather, latitude }) => {
  // Picks up where Generate was left (core/plan/suggestionsMemory.js).
  const [initial] = useState(() => {
    const pick = rememberedPick();
    const choice = pick?.choice ?? rememberedDayTag(date);
    const chooseBy = pick?.chooseBy ?? "tag";
    const key = keyFor(date, weather, tagsFor(chooseBy, choice));

    return {
      chooseBy,
      choice,
      tagKnown: hasDayTag(date) || Boolean(pick?.choice),
      key,
      result: rememberedResult(key),
    };
  });

  const [chooseBy, setChooseBy] = useState(initial.chooseBy);
  // The tag, or the plan's name; null until picked.
  const [choice, setChoice] = useState(initial.choice);
  const dayTag = useRef(rememberedDayTag(date));

  const [outfits, setOutfits] = useState(initial.result?.outfits ?? []);
  const [index, setIndex] = useState(initial.result?.index ?? 0);
  const [error, setError] = useState(null);
  const [planning, setPlanning] = useState(false);

  // Whether the day's own tag has come back at least once (until then
  // there's no choice yet - but nothing to "pick" either).
  const [tagKnown, setTagKnown] = useState(initial.tagKnown);
  // The request whose outfits are in `outfits` (or that needed none).
  const [doneKey, setDoneKey] = useState(initial.result ? initial.key : null);

  const tags = tagsFor(chooseBy, choice);
  const tagsKey = tags.join("|");
  const requestKey = keyFor(date, weather, tags);

  useEffect(() => {
    if (hasDayTag(date)) {
      const tag = rememberedDayTag(date);

      dayTag.current = tag;
      setChoice((prev) => prev ?? tag);
      setTagKnown(true);
      return undefined;
    }

    let cancelled = false;

    fetchTagForDay(date)
      .then((tag) => {
        rememberDayTag(date, tag);
        if (cancelled) return;

        dayTag.current = tag;
        setChoice((prev) => prev ?? tag);
      })
      .catch((err) => console.error("Failed to load the day's tag:", err))
      .finally(() => {
        if (!cancelled) setTagKnown(true);
      });

    return () => {
      cancelled = true;
    };
  }, [date]);

  // The pick carries over to the next visit.
  useEffect(() => {
    if (choice) rememberPick(chooseBy, choice);
  }, [chooseBy, choice]);

  useEffect(() => {
    if (!weather || !tags.length) {
      setOutfits([]);
      setDoneKey(requestKey);
      return undefined;
    }

    // Already searched this session: straight back to it, no loading.
    const remembered = rememberedResult(requestKey);

    if (remembered) {
      setOutfits(remembered.outfits);
      setIndex(remembered.index);
      setDoneKey(requestKey);
      setError(null);
      return undefined;
    }

    let cancelled = false;

    setError(null);

    suggestOutfits({ date, ...dayWeatherParams(date, weather, latitude), tags })
      .then((found) => {
        rememberResult(requestKey, found);
        if (cancelled) return;

        setOutfits(found);
        setIndex(0);
      })
      .catch((err) => {
        console.error("Failed to load recommendations:", err);
        if (!cancelled) setError("Couldn't load outfits for this day.");
      })
      .finally(() => {
        if (!cancelled) setDoneKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
    // The weather's numbers, not the object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, weather?.min, weather?.max, weather?.code, tagsKey]);

  // Where the user has swiped to, for coming back.
  useEffect(() => {
    if (doneKey) rememberIndex(doneKey, index);
  }, [doneKey, index]);

  // Loading until the day's tag is known and the outfits for exactly this
  // day, weather and choice are in - so there's no moment in between that
  // reads as "pick a plan" or "no outfits".
  const loading = !tagKnown || doneKey !== requestKey;

  const footwear = usePlanFootwear({ outfits, weather, tags });

  /* -------------------- Choosing -------------------- */

  // Switching between plans and tags starts the tags on the day's own.
  const changeChooseBy = (next) => {
    if (next === chooseBy) return;

    setChooseBy(next);
    setChoice(next === "tag" ? dayTag.current : null);
  };

  /* -------------------- Browsing -------------------- */

  const current = outfits[index] ?? null;
  const shoe = footwear.shoeFor(current);
  const canMove = outfits.length > 1;

  const goNext = () => {
    if (canMove) setIndex((prev) => (prev + 1) % outfits.length);
  };

  const goPrev = () => {
    if (canMove) setIndex((prev) => (prev - 1 + outfits.length) % outfits.length);
  };

  /* -------------------- Plan this -------------------- */

  // Resolves true once the outfit on show is planned with its shoe.
  const planCurrent = async () => {
    if (!current || planning) return false;

    setPlanning(true);
    setError(null);

    try {
      const { plannedWorn } = await planDay({
        date,
        matchId: current.matchId._id,
        footwearId: shoe?._id ?? null,
      });

      if (plannedWorn) savePlannedWorn(plannedWorn);
      // Planned outfits are left out of nearby days: search again.
      forgetPlanSuggestions();

      return true;
    } catch (err) {
      console.error("Failed to plan the outfit:", err);
      setError(`Couldn't plan this outfit: ${getErrorMessage(err, err.message)}`);
      return false;
    } finally {
      setPlanning(false);
    }
  };

  return {
    chooseBy,
    changeChooseBy,
    choice,
    choose: setChoice,
    tags,

    outfits,
    loading,
    error,
    current,
    shoe,
    canMove,
    goNext,
    goPrev,

    footwear,
    chooseShoe: (picked) => footwear.choose(current, picked),

    planCurrent,
    planning,
  };
};
