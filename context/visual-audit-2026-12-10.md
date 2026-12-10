# Visual audit – 2026-12-10

What still has the old look, measured against the new `context/visual-language.md`
(Today + the Wardrobe page). Nothing here has been changed yet. Items are grouped
so that fixing a **shared piece** (section A) fixes every screen that uses it.
Section B covers what's left per screen after that.

Legend: **[root]** change in `theme/soft.js` or one shared component only ·
**[screen]** needs rearranging on that screen · **[decide]** needs your call first.

---

## A. Shared pieces (change once, fixes many screens)

### A1. Buttons: the lavender pill and the veil pill  [root]
`ui/Button`'s default `soft` variant (lavender pill) and `secondary` (translucent
white pill) are still used about 50 times. There are 18 lavender main buttons:

- **Sheets/forms:** Filter sheet **Apply**, New/Rename collection **Make/Save**, Words sheet **Add to outfit/Done**, Mismatch **Confirm mismatch**, AI consent **OK** (plus its Yes/No pair), item form **Save**, AI review **Save**, Item saved **Done**, Add multiple **Save all / Done**.
- **Screens:** Log in, Register, Delete account, style quiz **Next**, tour **Next/Done**, the error screen's **Try again**.
- **Dialogs:** every dialog's first choice is a lavender pill.

There are about 30 `secondary` veil pills: photo picker Take/Choose photo, Retake/Change, Add item's choices, Multi-add row Edit, outfit feedback, Plan's Change/Remove, item panel swap, empty states' "Add item"/"Build an outfit", and others.

**Proposal:** point the default variant at the new `solid` look (white, 4 corners, shadow) and `secondary` at `outline`. That's 2 lines in `Button.jsx` and it fixes every screen. The `label` type role (SemiBold 13 caps) then goes. **[decide]** Do the main buttons stay white like Wear, or should forms (Save, Log in) be **black** for more weight? Today's Wear is white.

### A2. Selection colour: lilac → ink  [root]
Still lilac (`colors.selected`):
- `ui/SegmentedControl`: a white pill track with a lilac segment. It's used in the Plan generator (By plan | By tag | By collection), the style quiz 1–5 scales (PointScale), the tag picker, the item details page, weekly preferences and the old Outfits switch.
- `ui/ChoiceCard`: style quiz answers and Settings.
- `styleQuiz/StyleGrid` (quiz picture tiles).
- `outfits/WordsSheet` word chips (lilac fill, lavender wash box, `accent.deep` border).

**Proposal:** add a `selection` role like `chipLook` (ink fill, white label) and use it in all four. Make SegmentedControl a 4-corner track with a hairline, or underlined tabs like SmallTabs.

### A3. Translucent "house boxes" (veil, radius 20)  [root]
`houseBox` is still used by:
- `ListRow`: Profile menu, the Add menu's rows (check), Add item's choices, Plan's three ways to plan.
- `ActionCard`: unused, can be deleted.
- `ChoiceCard`
- `SoftNote` / `Message` / `OutfitRebuildNote`: every note outside Today.
- `outfits/SelectionBar`: the floating bar when outfits are selected.
- `wardrobe/MultiAddRow`: Add multiple's rows.
- `week/WeekTagList`: weekly preferences.
- `styleQuiz/StyleGrid`

**Proposal:** change `houseBox` itself to the card look (white, hairline, 8 corners, neutral shadow). That's one root change and every box above follows.

### A4. Notes outside Today  [root + decide]
`SoftNote` / `Message` / `OutfitRebuildNote` are boxed notes with a dot. These now sit **inside the Wardrobe milk panel** (errors, "Updating your outfits…"), on Plan and Plan's outfit page, and in the Plan generator. Today's notes are plain lines under the content with no box.
**Proposal:** drop the box (as NoteBanner did), so a note is a dot and a line. **[decide]** On Wardrobe, should notes stay in the panel or move under the grid like Today's?

### A5. Text fields  [root]
`ui/TextField` is a veil box with 14 corners, a plum shadow and a lavender glow on focus. It's used for log in, register, Delete account, collection names, item name, notes, etc.
**Proposal:** white with a hairline edge and 4 corners, and an ink edge on focus (no glow). Or the underline look of the new search field **[decide]**.

### A6. Sheets, pull-up panels, dialogs, Add menu, tour bubble: big corners and plum shadows  [root]
| Piece | Now | Proposal |
|---|---|---|
| `ui/Sheet` (filters, tag picker, words, collections, weekly tags) | top corners 36, pill grab handle, `boxEdge` | 8 corners, `shadows.topPanel`; grab handle a short 4-corner bar |
| `soft/PullUpPanel` (outfit page, item page, Build outfit, Plan generator) | 36, pill handle | the same |
| `soft/Dialog` | milk card radius 28, lavender first button | 8 corners; buttons per A1 |
| `soft/AddMenu` (+ tab bubble) | radius 28 (arrow maths use `radii.card`/`tile`) | 8 |
| `tour/TourOverlay` bubble | radius 28, lavender Next | 8; Next per A1 |
| `soft/Panels` BottomPanel | 36 top corners | retire it (A7) |

`boxEdge` / `SOFT` (`0 8 24 rgba(46,40,56,…)`) is plum-tinted. Make it neutral black, like the new shadows **[root]**.

### A7. BottomPanel / `Screen pageTitle`: the old two-panel page  [screen]
Still built as a milk top panel over a mirror-image bottom panel with 36 corners:
- **Profile**, **Plan** (PlanDays, PlannedOutfit), **Plan's outfit page** (plan-outfit).
- Every **`ui/Screen pageTitle`** page: Weekly preferences, Style preferences, Settings, Delete account, Add item, Add multiple, a new item drawn by hand (item/edit) and Mismatch.
- **create.jsx** (probably unused, see E).

**Proposal:** do what Today did. Keep the top panel, swap the bottom panel for a plain view on the atmosphere, and put the boxes and cards on it. For `Screen` this is one change in `ui/Screen.jsx`.

### A8. Photo frames and tiles: radius 20  [root]
`radii.tile` (20) is still used on:
- Outfit photo frames: `today/OutfitImages` `image`, `outfits/OutfitBackground`, `wardrobe/ItemPhoto`, the Build outfit frames (`OutfitBuilder` ×3).
- `ui/ImageTile` and the item filter's tiles (`ItemFilterView`).
- Plan's `DateStrip` days.
- The Words sheet box.

**Proposal:** set `radii.tile` to 8 (or 4 inside cards) **[decide]**. Note that `OutfitImages` draws inside Today's card too.

### A9. Selection marks: lavender ring + round tick  [root]
`soft/SelectionHalo` (lavender ring) and `ui/SelectedTick` (a round white bubble with a check) appear on selected outfit cards, item filter tiles, Add item's photo tiles and ArrangeCanvas (the `selection.*` role).
**Proposal:** an ink 1.5px ring at the card's 8 corners and a small square ink tick. **[decide]** Or keep a touch of lavender here as a "tiny coloured element"?

### A10. Round action buttons (`today/ActionButton`)  [root + screen]
Veil circles with a plum shadow, or filled blush when active. Used on:
- the full-screen outfit page (**Plan** calendar button, "Wear today");
- the Plan generator (heart/shoe);
- the shoe chooser (choose heart).

Today itself no longer uses them.
**Proposal:** plain `IconButton`s (tone main), keeping blush for an active heart, or white 4-corner squares with the card shadow **[decide]**. The shoe items tie in with to-do 19 (Change shoes → Edit).

### A11. Swipe arrows elsewhere  [screen]
Today has dots, but the **Plan generator** and the **shoe chooser** still use SwipeDeck's arrows. **Proposal:** `arrows={false}` plus `OutfitDots`, like Today.

### A12. Empty states  [root, check]
`ui/EmptyState` shows a faint bubble, then `cardTitle` 22 (as big as a page title), then body. It's centred. **Proposal:** smaller title (`todayHeadline` 18), no bubble, left or centred **[decide]**. It also needs a decision on whether Outfits and Collections drop their notes under the + card, like Clothes did.

### A13. The old `PageHeader` + `SearchRow` header  [screen]
`OutfitsList` without `topTabs` still draws the old header: a title, a + or pencil, the old search box and the season chips with no panel. Screens:
- **a collection** (collection.jsx: rename pencil, Delete collection footer);
- **an item's View outfits** (item/outfits.jsx);
- **Plan's Search** (plan-search.jsx).

**Proposal:** give these a milk top panel too: the back arrow and title, then the SearchToggle line and chips. `SearchRow` can then be deleted.

### A14. Smaller root bits
- `type.label` (SemiBold caps pill labels) goes with A1.
- `type.sheetTitle` 24 and `type.cardTitle` 22 are now **bigger than or equal to page titles** (22). `menuTitle` 20 is bigger than Today's headline (18). **Proposal:** sheetTitle and menuTitle → 18–20 so pages stay the largest **[decide]**.
- `SoftRefreshControl`: a deep-lavender spinner. Fine as a tiny colour moment; keep it?
- `ui/TickBox`: uses `accent`, so check it in filters.
- `ui/RangeSlider` / `SliderRail`: pill thumbs and track. Keep them round (they're like colour dots) or square them off **[decide]**.
- `plan/DateStrip`: white pills with a lavender picked day. Make them 4-corner white cards with an ink picked day (A2).
- `colors.selected`, `surface.veil`, `houseBox`, `radii.card`/`sheet`/`pill`: once the items above are done, delete them from `soft.js`/`tokens.js` so nothing old can creep back.

---

## B. Screen by screen (after section A)

| Screen | What's left |
|---|---|
| **Today** | Done. Shoe button → Edit (to-do 19). "Change outfit" is outlined, while Wear is white: keep, or match? |
| **Wardrobe** | Done. Notes in the panel are boxes (A4). Selection mode (A9, SelectionBar A3). Outfits/Collections empty notes (A12). |
| **Outfit page** (full screen) | Pull-up panel corners (A6), round Plan/Wear buttons (A10), outfit details fields and segmented bits (A2, A5), photo frames (A8). Transparent stack header: check that its title size fits (A14). |
| **Item page** (existing item) | Pull-up panel (A6), ItemPanel buttons are veil pills (A1), ItemDetailsPage SegmentedControl (A2), ItemPhoto 20 (A8). |
| **Build outfit** | Pull-up panel (A6), builder frames 20 (A8), ArrangeCanvas `selection.*` lavender + `shadows.raised` (A9), Save button. |
| **Arrange** | ArrangeCanvas selection marks (A9). |
| **Plan tab** | Bottom panel (A7), DateStrip pills (A14/A2), PlannedOutfit Change/Remove veil pills (A1), the three ways to plan are house-box ListRows (A3), notes (A4). |
| **Plan → Build / Generate / Search** | Generate: pull-up panel + SegmentedControl + arrows + ActionButtons (A6, A2, A11, A10). Search: old header (A13). Build: as Build outfit. |
| **Plan's outfit page** (plan-outfit) | Bottom panel (A7), notes (A4). |
| **Profile** | Bottom panel (A7). Menu rows are house boxes with hue dots (A3): keep the dots as the "tiny colour"? Log out / Delete account text actions are fine. |
| **Weekly preferences** | Screen pageTitle (A7), WeekTagList house boxes + segmented + `accent` (A2, A3), tag sheet (A6). |
| **Style preferences / Style quiz** | ChoiceCards lilac (A2), StyleGrid lilac + house box + radius 14 (A2, A3), PointScale segmented (A2), Next lavender (A1). The first quiz (style-quiz.jsx) has no panel at all: give it the top panel? **[decide]** |
| **Settings** | Screen pageTitle (A7), ChoiceCard (A2). |
| **Delete account** | Screen pageTitle (A7), TextField (A5), lavender Delete button: should it be outline or rose-clay (A1)? |
| **Add menu** (+ tab) | Bubble radius 28 (A6); rows check (A3). |
| **Add item** | Screen pageTitle (A7), ListRow choices (A3), ImageTile (A8, A9), photo picker veil pills (A1), AI consent lavender/segmented-like Yes/No (A1). |
| **Add multiple** | As Add item, plus MultiAddRow house boxes (A3) and Save all (A1). |
| **New item / AI review / item form** | Fields (A5), Save (A1), PhotoChoice text actions fine. |
| **Mismatch** | Confirm mismatch lavender (A1), item tiles (A8/A9). |
| **Collection** (one collection) | Old header (A13), Delete collection button (A1). |
| **Item's View outfits** | Old header (A13). |
| **Filter sheet** | Sheet (A6), Apply (A1), TickBox/RangeSlider (A14), item filter tiles (A8/A9). Chips already new. |
| **Tag picker / Words / Collection sheets** | Sheet (A6), SegmentedControl (A2), Words chips lilac (A2), buttons (A1). |
| **Dialogs** | A6 + A1. |
| **Tour** | Bubble (A6), Next (A1). The Wardrobe step's target is now the merged tab; check the bubble lands right. The Outfits step is gone. |
| **Log in / Register** | On the atmosphere with no panel: give them the top panel or keep as the "most atmospheric screen"? **[decide]** Fields (A5), buttons (A1). |
| **Error screen** (app/_layout "Try again") | EmptyState + lavender button (A12, A1). |

---

## C. Clean-up (no visual change)

- **LOOK-LOG leftovers, unused since Today was finished:**
  - TopPanel `glow` / PanelGlow / `topPanelGlow`
  - WeatherIcon `rainbow` / `weatherRainbow`
  - NoteRow `caption`
  - OutfitDots RainbowBar / `outfitDots.currentRun`
  - SoftScreen `plain` / `surface.page` (Today stopped using it)
  - the LOOK-LOG comments themselves (Today is committed)
- **Wardrobe merge:** the WARDROBE-MERGE comments once committed, and the hidden `outfits.jsx` route and its tab entry.
- **`ui/ActionCard`** is exported but never used.
- **`create.jsx`**: the + tab opens the Add menu instead. Check whether anything still reaches this page; if not, delete it.
- **`SearchRow`**: delete it after A13.
- **`context/visual-language.md`'s old "Built so far" section** was removed. The memory note `soft-visual-language` should point at the new spec.

---

## D. Decisions needed before building

1. A1: are main buttons **white** (like Wear) everywhere, or black for forms?
2. A2: selected = **ink fill** everywhere (segments, quiz answers, dates)?
3. A4: Wardrobe's notes: in the panel or under the grid?
4. A5: text fields: hairline box or underline?
5. A8: photo-frame corners: 8, 4 or none?
6. A9 / A10 / A14: where to keep a **tiny touch of lavender or blush** (selection ring, active hearts, Profile dots, pull-to-refresh)?
7. A12: empty states: drop the bubble? Remove Outfits/Collections notes too?
8. A14: title sizes for sheets, opened pages and dialogs.
9. Log in / Register and the first style quiz: top panel or full atmosphere?
10. "Change outfit": outlined or white like Wear?

**Suggested order:** settle D, then build A1–A6 together (all root changes, the
biggest visual jump for the least code), then A7 and A13 (rearranging screens),
then A8–A12, then section C.

---

## Decisions (2026-12-10)

1. Main buttons: white (like Wear) everywhere for now; second actions outlined.
2. Selected = ink fill everywhere (chips, segments, quiz answers, Plan's dates).
3. Notes work like Today's: no box. On Wardrobe they stay in the top panel.
4. Search fields use the underline (like the Wardrobe search). Form fields are a white box with a hairline, 4 corners and an ink edge while typing.
5. Photo frames get the cards' 8 corners.
6. All the small colour comes out for now (the user will add it back piece by piece): selection rings and ticks, Profile dots, active blush hearts, the lavender refresh spinner, note dots and the tab bar's lavender dot. Kept, because they're information: colour swatches and the temperature slider's run.
7. Bubbles only in loading and the celebration; none on empty states or as decoration.
8. Titles follow the homepage: page titles 22 are the largest; sheet, dialog and opened-page titles 18.
9. Log in, Register and the first quiz get a top panel, done last.
10. "Change outfit" white like Wear.

## Order of work: one section at a time, checked by the user before the next

Shared pieces change at the root the first time a section needs them; each step
says what else that ripples to. Each step is logged in context/overhaul-log.md with
OVERHAUL #n comments and backups in context/overhaul-backup/.

1. Today + Wardrobe: finishing touches
2. Outfit page
3. Item page
4. Build outfit + Arrange
5. Filter sheet
6. The other sheets: tag picker, Words, collection sheets
7. Dialogs + the Add menu
8. A collection's page + an item's View outfits
9. Plan tab + Plan's outfit page
10. Plan's Build / Generate / Search + the shoe chooser
11. Profile
12. Weekly preferences
13. Style preferences + the quiz pieces
14. Settings + Delete account
15. Adding clothes: Add item, Add multiple, new item / AI review, Mismatch
16. The tour
17. The error screen
18. Log in / Register / the first style quiz
19. Clean-up (unused code, log comments, old roles deleted from soft.js)
