// core/styleQuiz/quizAnswers.js
//
// Turns the quiz answers into the preferences saved with PUT /preferences.

import { layeringOptions, smartCasualOption } from "../constants/pairingQuestions.js";
import { asksPairingQuestions } from "./quizSteps.js";

// The quiz's pairing answers. Layering, once answered: ticked → yes, not
// ticked → no. Smart and casual: "yes" / "no" once answered, nothing when
// it was skipped (null).
export const buildPairingAnswers = ({ layeredTops, layeringAnswered, smartCasual = null }) => ({
  ...(layeringAnswered &&
    Object.fromEntries(
      layeringOptions.map(({ key }) => [key, layeredTops.includes(key) ? "yes" : "no"])
    )),
  ...(smartCasual && { [smartCasualOption.key]: smartCasual }),
});

// `colourLevel` and `patternLevel` are 1-5 (Preferences.colour and
// .pattern), picked together on the style grid. On a retake both start from
// the saved answers, and skipping puts them back, so they're always sent.
export const buildQuizPreferences = ({
  gender,
  colourLevel,
  patternLevel,
  smartCasual,
  favouriteColourFamilies,
  layeredTops,
  layeringAnswered,
  weeklyTags,
  seasonality,
  temperature,
  trends,
}) => ({
  gender,
  colour: colourLevel,
  pattern: patternLevel,
  favouriteColourFamilies,
  seasonality,
  temperature,
  // Left out when the trends step is skipped.
  ...(trends !== undefined && { trends }),
  // Only sent for genders that were asked the pairing questions.
  ...(asksPairingQuestions(gender) && {
    pairingAnswers: buildPairingAnswers({ layeredTops, layeringAnswered, smartCasual }),
  }),
  // Only the days picked, so retaking the quiz never clears a day
  // already set on the Weekly Preferences page.
  ...Object.fromEntries(
    Object.entries(weeklyTags).filter(([, tagName]) => tagName)
  ),
});
