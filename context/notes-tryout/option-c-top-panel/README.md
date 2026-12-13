# Option C saved: Today's notes in the top panel (2026-12-13)

Snapshot of the working Option C try-out (TOP-NOTES): all of Today's notes
in one line under the weather, "+N more" opening the rest, every note
clearable with its X (the page's own notes until the app restarts).

To bring it back exactly, copy these over the live files:

| Saved file        | Live file                                                          |
| ----------------- | ------------------------------------------------------------------ |
| TopNoteLine.jsx   | mobile/src/components/today/TopNoteLine.jsx                        |
| notesPlacement.js | mobile/src/components/today/notesPlacement.js                      |
| outfitNotes.js    | mobile/src/components/today/outfitNotes.js                         |
| OutfitPicker.jsx  | mobile/src/components/today/OutfitPicker.jsx                       |
| today-index.jsx   | mobile/src/app/(tabs)/(today,wardrobe,outfits,create,plan)/index.jsx |

Note: OutfitPicker.jsx and today-index.jsx are whole-file snapshots, so
copying them back also undoes anything else changed in those files since.
