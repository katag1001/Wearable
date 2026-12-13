// TOP-NOTES / NOTE-ICONS (new): where Today's notes show. The settings:
//
//   Option A         NOTES_IN_TOP_PANEL = false, NOTE_ICONS_ON_CARD = true
//                    every note an icon on the outfit card, tapped for its
//                    words (with no outfit card - a loader, an empty card -
//                    the page's notes show under it, the old way).
//   Option C (now)   NOTES_IN_TOP_PANEL = true,  NOTE_ICONS_ON_CARD = false
//                    every note in one line under the weather (TopNoteLine).
//   A + C            both true: the outfit's tips as icons, the page's own
//                    notes (errors, updating, few outfits) in the top line.
//   The old way      both false: lines under the outfit card (NoteBanner).
//
// Option C's files are also saved in context/notes-tryout/option-c-top-panel.
export const NOTES_IN_TOP_PANEL = true;
export const NOTE_ICONS_ON_CARD = false;
