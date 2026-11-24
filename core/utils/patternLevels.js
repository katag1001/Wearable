// core/utils/patternLevels.js
//
// A saved pattern level as 1-5 - the same as the server's
// resolvePatternLevel (server/services/patternLevelService.js).

const PATTERN_LEVELS = [1, 2, 3, 4, 5];

// Pattern levels saved before 1-5 (min / mid / max).
const LEGACY_PATTERN_LEVELS = { min: 1, mid: 3, max: 5 };

export const DEFAULT_PATTERN_LEVEL = 3;

export const resolvePatternLevel = (level) => {
  const value = LEGACY_PATTERN_LEVELS[level] ?? Number(level);

  return PATTERN_LEVELS.includes(value) ? value : DEFAULT_PATTERN_LEVEL;
};
