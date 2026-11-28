// core/styleQuiz/quizSteps.js

// The quiz's steps in order. "style" is the colour and pattern grid
// (1-5 each); "formalityMixing" is mixing smart and casual (1-5); "colours"
// is the favourite colour families. A retake (Style Preferences) leaves out
// "weekly" - the days are only changed on Weekly Preferences.
const QUIZ_STEPS = ["gender", "temperature", "style", "formalityMixing", "colours", "weekly", "seasonality", "trends"];

export const getQuizSteps = ({ retake = false } = {}) =>
  retake ? QUIZ_STEPS.filter((step) => step !== "weekly") : QUIZ_STEPS;
