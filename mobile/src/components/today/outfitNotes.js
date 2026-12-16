// TOP-NOTES (new): the notes Today shows in the room under the top panel
// (TopNoteLine) - the page's own (`pageNotes`: errors, the weather notice,
// the rebuild note) and the outfit's (outside the weather, tights).
// `dismissed`: the keys of the notes hidden with their X.
// TODAY-ACTIONS: an outfit's trend is no longer a note - the Trends
// button has it (OutfitPicker's outfitTrend). Was the outfit's trend and
// its shoe's, after tights.

// The outfit on show's notes, after the page's. Each outfit's own are keyed
// by the outfit, so hiding one hides it for that outfit only.
export const buildOutfitNotes = ({ outfit, worn, pageNotes, dismissed }) => {
  const outfitKey = outfit.matchId?._id ?? outfit._id;

  // Tights only on today's list thanks to its tights range.
  return [
    ...pageNotes,
    outfit.outsideWeather && !worn
      ? { key: "weather", kind: "weather", text: "This one's outside today's weather." }
      : null,
    outfit.withTights
      ? { key: "tights", kind: "tights", text: "Remember some tights today. It's a bit chilly out." }
      : null,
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
