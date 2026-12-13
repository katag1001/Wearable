// TOP-NOTES (new): the notes Today shows - the page's own (`pageNotes`:
// errors, the weather notice, the rebuild note) and the outfit's (outside
// the weather, tights, trends). Moved out of OutfitPicker so both places
// that can show them use the same list: under the outfit (NoteBanner) or,
// with NOTES_IN_TOP_PANEL, in the top panel (TopNoteLine).
// `dismissed`: the keys of the notes hidden with their X.

import { trendNoteText } from "@core/today/trendNote.js";

// The outfit on show's notes, after the page's. Each outfit's own are keyed
// by the outfit, so hiding one hides it for that outfit only.
export const buildOutfitNotes = ({ today, outfit, shoe, worn, pageNotes, dismissed }) => {
  const trendNote = trendNoteText(outfit.trendNote);
  const shoeTrendNote = today.shoeTrendNote(shoe);
  const outfitKey = outfit.matchId?._id ?? outfit._id;

  // Tights only on today's list thanks to its tights range; trends (the
  // outfit, or the shoe shown) for users who care a lot about trends.
  // LOOK-LOG #4: the page's notes first (was only the outfit's).
  return [
    ...pageNotes,
    outfit.outsideWeather && !worn
      ? { key: "weather", kind: "weather", text: "This one's outside today's weather." }
      : null,
    outfit.withTights ? { key: "tights", kind: "tights", text: "Remember some tights today. It's a bit chilly out." } : null,
    trendNote ? { key: "trend", kind: "trend", text: trendNote } : null,
    shoeTrendNote ? { key: `shoe-${shoe?._id}`, kind: "trend", text: shoeTrendNote } : null,
  ]
    .filter(Boolean)
    .map((note) => (note.fixed ? note : { ...note, key: `${outfitKey}-${note.key}` }))
    .filter((note) => !dismissed.has(note.key));
};

// With no outfit on show (an empty card), only the page's notes - less the
// weather notice when the card already says it (today's own empty list,
// not a picked tag's or collection's). The same rules as OutfitPicker's
// empty cards.
export const emptyCardNotes = ({ today, worn, pageNotes }) => {
  const pickedList = !worn && (today.pickedTag || today.todayCollection);

  return pickedList ? pageNotes : pageNotes.filter((note) => note.key !== "weather-notice");
};
