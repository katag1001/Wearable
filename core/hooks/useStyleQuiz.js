import { useState } from "react";

import { updatePreferences } from "../api/preferences.js";
import { getErrorMessage } from "../api/errors.js";
import { emptyWeeklyTags } from "../constants/weekDays.js";
import { layeringOptions } from "../constants/pairingQuestions.js";
import {
  DEFAULT_PATTERN_ANSWER,
  DEFAULT_SEASONALITY_ANSWER,
  DEFAULT_TEMPERATURE_ANSWER,
  DEFAULT_TRENDS_ANSWER,
  patternLevels,
} from "../constants/styleQuizOptions.js";
import { buildQuizPreferences } from "../styleQuiz/quizAnswers.js";
import { colourFamilies, resolveColourLevel, toggleColourFamily } from "../utils/colourPalettes.js";
import { getQuizSteps } from "../styleQuiz/quizSteps.js";

/*
 * The style quiz a new user takes: gender → temperature (1-5) → how much
 * colour (1-5) → how much pattern (min / mid / max) → mixing smart and
 * casual (yes / no, some genders only) → favourite colour families (up to
 * 3, optional) → layering (some genders only) → weekly tags → seasonality
 * (1-5) → trends (1-5, optional), whose Finish (or Skip) saves everything. `onComplete` runs
 * once the answers are saved, with the server's answer (its
 * `outfitRebuild` and `refreshToday` - see updatePreferences on the server).
 *
 * `retake`: Style Preferences' retake, starting from the `saved`
 * preferences. There's no weekly step, and every step can be skipped -
 * Skip keeps the saved answer, so it's the same as Next on the steps that
 * start filled in. Smart and casual and layering aren't saved, so they
 * start blank, and skipping them keeps what's saved too. Finish with a
 * new gender asks `confirmGenderChange` (resolves true to go ahead) first.
 */
export const useStyleQuiz = ({
  onComplete,
  retake = false,
  saved = null,
  confirmGenderChange,
} = {}) => {
  const start = retake ? saved || {} : {};

  const [step, setStep] = useState("gender");
  const [gender, setGender] = useState(start.gender ?? null);
  // A saved old min / mid / max shows as its 1-5 level.
  const [colourLevel, setColourLevel] = useState(resolveColourLevel(start.colour));
  const [pattern, setPattern] = useState(start.pattern ?? DEFAULT_PATTERN_ANSWER);
  const [favouriteColourFamilies, setFavouriteColourFamilies] = useState(
    start.favouriteColourFamilies ?? []
  );
  // "yes" / "no", or null until answered.
  const [smartCasual, setSmartCasual] = useState(null);
  const [layeredTops, setLayeredTops] = useState([]);
  const [layeringAnswered, setLayeringAnswered] = useState(false);
  const [weeklyTags, setWeeklyTags] = useState(emptyWeeklyTags);
  const [temperature, setTemperature] = useState(start.temperature ?? DEFAULT_TEMPERATURE_ANSWER);
  const [seasonality, setSeasonality] = useState(start.seasonality ?? DEFAULT_SEASONALITY_ANSWER);
  const [trends, setTrends] = useState(start.trends ?? DEFAULT_TRENDS_ANSWER);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  /* -------------------- Moving between steps -------------------- */

  // `forGender`: the gender the steps are for, when it's just been changed
  // (skipping the gender step puts the saved one back).
  const moveBy = (offset, forGender = gender) => {
    const steps = getQuizSteps(forGender, { retake });

    setStep(steps[steps.indexOf(step) + offset]);
    setError("");
  };

  const goToNextStep = () => moveBy(1);
  const goBack = () => moveBy(-1);

  /* -------------------- Gender -------------------- */

  // Picking selects; Next moves on. Smart and casual is only asked for
  // some genders, so a new gender drops its answer.
  const chooseGender = (value) => {
    if (value !== gender) {
      setSmartCasual(null);
    }

    setGender(value);
    setError("");
  };

  /* -------------------- Colour, pattern, smart and casual -------------------- */

  // The pattern slider's points are 1-3 (patternLevels' order).
  const patternPoint = patternLevels.indexOf(pattern) + 1;
  const choosePatternPoint = (point) => setPattern(patternLevels[point - 1] ?? DEFAULT_PATTERN_ANSWER);

  const chooseSmartCasual = (value) => {
    setSmartCasual(value);
    setError("");
  };

  /* -------------------- Favourite colours -------------------- */
  // Up to 3 families. Skip saves none, even ones picked before skipping -
  // on a retake it keeps the saved ones.

  const pickColourFamily = (id) => {
    setFavouriteColourFamilies((current) => toggleColourFamily(current, id));
  };

  const skipColours = () => {
    setFavouriteColourFamilies(retake ? start.favouriteColourFamilies ?? [] : []);
    goToNextStep();
  };

  /* -------------------- Layering -------------------- */
  // Tick all that apply. Next answers every option (ticked or not);
  // Skip answers none of them.

  const toggleLayering = (key) => {
    setLayeredTops((current) =>
      current.includes(key)
        ? current.filter((tickedKey) => tickedKey !== key)
        : [...current, key]
    );
  };

  const finishLayering = () => {
    setLayeringAnswered(true);
    goToNextStep();
  };

  const skipLayering = () => {
    setLayeringAnswered(false);
    goToNextStep();
  };

  /* -------------------- Weekly tags -------------------- */

  const setWeeklyTag = (dayKey, tagName) => {
    setWeeklyTags((current) => ({ ...current, [dayKey]: tagName }));
  };

  // Skip saves no days, even ones picked before skipping.
  const skipWeekly = () => {
    setWeeklyTags(emptyWeeklyTags);
    goToNextStep();
  };

  /* -------------------- Skipping a retake's steps -------------------- */
  // Put the saved answer back and move on. Colours, layering and trends
  // have their own skips (skipColours / skipLayering / skipTrends).

  const skipGender = () => {
    chooseGender(start.gender ?? null);
    moveBy(1, start.gender ?? null);
  };

  const skipTemperature = () => {
    setTemperature(start.temperature ?? DEFAULT_TEMPERATURE_ANSWER);
    goToNextStep();
  };

  const skipColourLevel = () => {
    setColourLevel(resolveColourLevel(start.colour));
    goToNextStep();
  };

  const skipPattern = () => {
    setPattern(start.pattern ?? DEFAULT_PATTERN_ANSWER);
    goToNextStep();
  };

  // Not saved, so skipping sends nothing and keeps the effect of any
  // earlier answer.
  const skipSmartCasual = () => {
    setSmartCasual(null);
    goToNextStep();
  };

  const skipSeasonality = () => {
    setSeasonality(start.seasonality ?? DEFAULT_SEASONALITY_ANSWER);
    goToNextStep();
  };

  /* -------------------- Finish (saves) -------------------- */
  // Skip on the trends step saves everything else, leaving trends
  // unanswered (no effect) - on a retake, as saved.

  const save = async ({ withTrends }) => {
    if (retake && gender !== start.gender && confirmGenderChange) {
      if (!(await confirmGenderChange())) return;
    }

    try {
      setSaving(true);
      setError("");

      const result = await updatePreferences(
        buildQuizPreferences({
          gender,
          colourLevel,
          pattern,
          smartCasual,
          favouriteColourFamilies,
          layeredTops,
          layeringAnswered,
          weeklyTags,
          seasonality,
          temperature,
          trends: withTrends ? trends : undefined,
        })
      );

      onComplete?.(result);
    } catch (err) {
      // e.g. outfits still updating from the last change (409).
      setError(getErrorMessage(err, null) || "Failed to save your answers. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const finish = () => save({ withTrends: true });
  const skipTrends = () => save({ withTrends: false });

  return {
    step,
    goToNextStep,
    goBack,
    saving,
    error,

    retake,
    skipGender,
    skipTemperature,
    skipColourLevel,
    skipPattern,
    skipSmartCasual,
    skipSeasonality,

    gender,
    chooseGender,

    colourLevel,
    setColourLevel,

    patternPoint,
    choosePatternPoint,

    smartCasual,
    chooseSmartCasual,

    colourFamilies,
    favouriteColourFamilies,
    toggleColourFamily: pickColourFamily,
    skipColours,

    layeringOptions,
    layeredTops,
    toggleLayering,
    finishLayering,
    skipLayering,

    weeklyTags,
    setWeeklyTag,
    skipWeekly,

    temperature,
    setTemperature,

    seasonality,
    setSeasonality,

    trends,
    setTrends,
    skipTrends,

    finish,
  };
};
