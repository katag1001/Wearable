import { useEffect, useRef, useState } from "react";

import { getErrorMessage } from "../api/errors.js";
import { planDay, suggestOutfits } from "../api/plan.js";
import { dayWeatherParams } from "../plan/dayWeather.js";
import { fetchChoiceForDay, tagsFor } from "../plan/planOccasions.js";
import { savePlannedWorn } from "../plan/plannedWorn.js";
import {
  forgetPlanSuggestions,
  hasDayChoice,
  rememberDayChoice,
  rememberIndex,
  rememberPick,
  rememberResult,
  rememberedDayChoice,
  rememberedPick,
  rememberedResult,
} from "../plan/suggestionsMemory.js";
import { usePlanFootwear } from "./usePlanFootwear.js";

/*
 * A planned day's recommendations: Today's picking run for that day's
 * weather (server/services/dayOutfitService.js), only outfits for the
 * chosen plan or tag - or from a collection (its outfits that fit the
 * weather first, then the rest, marked outsideWeather -
 * server/services/collectionDayService.js) - one at a time with their
 * shoes. Swiping never
 * rejects. "Plan this" plans the outfit on show with its shoe (and
 * favourites it); today itself is worn straight away.
 *
 * Starts on the weekday's choice from the weekly preferences - "by tag"
 * on its tag, or "by collection" on its collection - or on the last plan /
 * tag / collection picked this session. Searches already done this
 * session come straight back (core/plan/suggestionsMemory.js).
 * `weather`: the day's (useDayWeather).
 */
// One search: the day, its weather and the tags or collection.
const keyFor = (date, weather, tags, collectionId) =>
  [date, weather?.min, weather?.max, weather?.code, tags.join("|"), collectionId ?? ""].join("~");

// The collection a choice stands for, or null.
const collectionFor = (chooseBy, choice) => (chooseBy === "collection" ? choice : null);

export const usePlanSuggestions = ({ date, weather }) => {
  // Picks up where Generate was left (core/plan/suggestionsMemory.js).
  const [initial] = useState(() => {
    const pick = rememberedPick();
    const day = rememberedDayChoice(date);
    const chooseBy = pick?.chooseBy ?? (day.collectionId ? "collection" : "tag");
    const choice = pick?.choice ?? day.collectionId ?? day.tag;
    const key = keyFor(date, weather, tagsFor(chooseBy, choice), collectionFor(chooseBy, choice));

    return {
      chooseBy,
      choice,
      tagKnown: hasDayChoice(date) || Boolean(pick?.choice),
      key,
      result: rememberedResult(key),
    };
  });

  const [chooseBy, setChooseBy] = useState(initial.chooseBy);
  // The tag, or the plan's name; null until picked.
  const [choice, setChoice] = useState(initial.choice);
  // The day's own { tag, collectionId } (weekly preferences).
  const dayChoice = useRef(rememberedDayChoice(date));
  const choiceRef = useRef(choice);
  choiceRef.current = choice;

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
  const collectionId = collectionFor(chooseBy, choice);
  const tagsKey = tags.join("|");
  const requestKey = keyFor(date, weather, tags, collectionId);

  // Nothing picked yet: start on the day's own collection, else its tag.
  const startOnDay = (day) => {
    dayChoice.current = day;
    if (choiceRef.current) return;

    if (day.collectionId) {
      setChooseBy("collection");
      setChoice(day.collectionId);
    } else {
      setChoice(day.tag);
    }
  };

  useEffect(() => {
    if (hasDayChoice(date)) {
      startOnDay(rememberedDayChoice(date));
      setTagKnown(true);
      return undefined;
    }

    let cancelled = false;

    fetchChoiceForDay(date)
      .then((day) => {
        rememberDayChoice(date, day);
        if (cancelled) return;

        startOnDay(day);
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
    if (!weather || (!tags.length && !collectionId)) {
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

    suggestOutfits({ date, ...dayWeatherParams(weather), tags, collectionId })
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
  }, [date, weather?.min, weather?.max, weather?.code, tagsKey, collectionId]);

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

  // Switching starts the tags on the day's own tag, and the collections on
  // the day's own collection (if it has one).
  const changeChooseBy = (next) => {
    if (next === chooseBy) return;

    const start = { tag: dayChoice.current.tag, collection: dayChoice.current.collectionId };

    setChooseBy(next);
    setChoice(start[next] ?? null);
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

  /* -------------------- Edited -------------------- */

  // EDIT-BUTTON (new): an outfit edited on Build outfit (the pencil) - what
  // the edit became (`match`) takes its place, shown with the pair picked
  // (`shoe`). If it was already on the list (an edit can merge into
  // another outfit), it's there once, where the edited one was.
  const replaceOutfit = (fromId, match, shoe = null) => {
    const from = String(fromId);
    const to = String(match._id);
    const at = outfits.findIndex((outfit) => String(outfit.matchId?._id) === from);

    if (at === -1) return;

    const next = outfits
      .map((outfit, i) => (i === at ? { ...outfit, matchId: match } : outfit))
      .filter((outfit, i) => i === at || String(outfit.matchId?._id) !== to);
    const nextIndex = next.findIndex((outfit) => String(outfit.matchId?._id) === to);

    setOutfits(next);
    setIndex(nextIndex);
    if (doneKey) rememberResult(doneKey, next, nextIndex);
    if (shoe) footwear.choose({ matchId: match }, shoe);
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
    replaceOutfit, // EDIT-BUTTON

    planCurrent,
    planning,
  };
};
