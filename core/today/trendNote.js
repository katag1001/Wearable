// core/today/trendNote.js
//
// The note on a Today outfit that's on a current trend. The server decides
// which trend ({ label, imageKey } - server/services/todayScoreService.js
// trendNoteOf); the label is the whole message, typed on the /trends page,
// and imageKey its optional picture (TREND-IMAGE). A trendy shoe gets the
// same kind of note: the server sends the running shoe trends with the
// Today footwear, and the shoe shown is checked here. TODAY-ACTIONS: for
// everyone now (was only users who care a lot about trends) - shown in
// the app's Trends bubble.

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// The note's text, or null.
const trendNoteText = (trendNote) =>
  trendNote?.label ? capitalise(trendNote.label) : null;

// The first shoe trend (of /footwear/today's shoeTrends) the shoe is on:
// one of its types, and one of its colours if it names any.
const shoeTrendFor = (shoe, shoeTrends = []) =>
  shoe
    ? shoeTrends.find(
        (trend) =>
          trend.footwear.includes(shoe.subtype) &&
          (!trend.colour?.length || (shoe.colors || []).some((colour) => trend.colour.includes(colour)))
      )
    : undefined;

// TREND-IMAGE (new): a trend note as { text, imageKey } (imageKey its
// picture's, or null), or null - for the app's Trends bubble.
export const trendNoteOf = (trendNote) => {
  const text = trendNoteText(trendNote);

  return text ? { text, imageKey: trendNote.imageKey || null } : null;
};

// TREND-IMAGE (new): the same for a trendy shoe, or null. (Was
// shoeTrendNoteText, the words alone.)
export const shoeTrendNoteOf = (shoe, shoeTrends) => trendNoteOf(shoeTrendFor(shoe, shoeTrends));
