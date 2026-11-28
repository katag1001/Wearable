// core/styleQuiz/quizAnswers.js
//
// Turns the quiz answers into the preferences saved with PUT /preferences.

// `colourLevel` and `patternLevel` are 1-5 (Preferences.colour and
// .pattern), picked together on the style grid. On a retake both start from
// the saved answers, and skipping puts them back, so they're always sent.
export const buildQuizPreferences = ({
  gender,
  colourLevel,
  patternLevel,
  formalityMixing,
  favouriteColourFamilies,
  weeklyTags,
  seasonality,
  temperature,
  trends,
}) => ({
  gender,
  colour: colourLevel,
  pattern: patternLevel,
  // Mixing smart and casual, 1-5 (Preferences.formalityMixing).
  formalityMixing,
  favouriteColourFamilies,
  seasonality,
  temperature,
  // Left out when the trends step is skipped.
  ...(trends !== undefined && { trends }),
  // Only the days picked, so retaking the quiz never clears a day
  // already set on the Weekly Preferences page.
  ...Object.fromEntries(
    Object.entries(weeklyTags).filter(([, tagName]) => tagName)
  ),
});
