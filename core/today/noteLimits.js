// core/today/noteLimits.js
//
// CAROUSEL (new): how big a Today note may be - shared/noteLimits.json
// (also read by the server and the web Trends form). NOTE_MAX_CHARS: the
// most characters; NOTE_LINES: the lines kept for a note in the app's top
// panel.

import noteLimits from "../../shared/noteLimits.json";

export const NOTE_MAX_CHARS = noteLimits.maxChars;
export const NOTE_LINES = noteLimits.lines;
