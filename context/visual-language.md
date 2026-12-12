# Visual language - mobile app

The look for the LovedWornSeen mobile app. **Today (the homepage) and the
Wardrobe page (Clothes | Outfits) are the model**: every other screen
borrows their composition, type and boxes.

Status (2026-12-10): rewritten after the look rework. That rework was the
Today page (context/look-refresh-log.md) and then the Wardrobe + Outfits
merge (context/wardrobe-merge-log.md). It replaced the old "milk panels
floating on soft colour" look: pill buttons, lilac selection, translucent
boxes and 20-36 corners. The rest of the app was then brought into line
in one pass (context/overhaul-log.md, OVERHAUL #1-#35). The "State"
column in the components table below was written before that pass, and
almost all of those pieces are now in the new look. The leftover clean-up
is in section C of context/visual-audit-2026-12-10.md.

## 0. Everything goes through the root

**Every style lives in one place, so similar things change together.**
Values live in `mobile/src/theme/soft.js` and shapes in the shared
components. `theme/tokens.js` only maps everyday colour job names
(`colors.main`, `colors.selected`...) onto `soft.js`.

- **Values**: colours, fonts, text styles, spacing, radii, shadows, icon
  and loader sizes, and motion are all named roles in `soft.js`.
  Components and screens use only the roles. They never use a hex, an
  rgba, a hue name, a font size, or a line height or letter spacing typed
  by hand. Text always takes a `type.*` role.
- **One spacing scale**: `space` - `xxs 4 · xs 8 · sm 12 · md 18 · lg 24 ·
  xl 32 · xxl 48`, plus `gutter` (24) and `pageTop` (18).
- **Shapes**: anything that appears in more than one place is one shared
  component or style. Screens arrange these pieces; they don't restyle
  them.
- **Similar items share a role** across screens. Changing the role
  changes all of them.
- **Something new**: add a named role to `soft.js` (or a shared
  component) first, then use it. Never put a one-off style in a screen.

## 1. The idea

**Black and white, neat and quiet, on a breath of colour.** Pages are
calm and editorial: near-black ink, white cards with a thin edge, small
square-ish corners, light type, plain icons. The colour comes from three
places only:

1. **The atmosphere** behind the page. It shows round the white cards and
   under the milk top panel.
2. **The clothes.** Item photos have their backgrounds removed and sit on
   white.
3. **Small brand moments**: the bubbles (loader, celebration), the tab
   bar's lavender dot, a note's hue dot, the blush hearts, colour swatches.

There are no coloured buttons, no coloured selection fills and no tinted
boxes. If something needs to stand out, it gets ink, weight of shadow or
space, not colour.

## 2. Page composition

### The top panel (every tab page)

- A **milk panel** (`surface.milk`) runs up under the status bar, edge to
  edge, square at the top, with **8 corners** (`radii.topPanel`) along its
  bottom. It casts a clear neutral shadow (`shadows.topPanel`, 0 6 22
  black 10%) and sits above the page (zIndex 1).
- Inside it is the gutter (24): `insets.top + 12` above, 12 below, and
  rows 8 apart (12 on Wardrobe).
- It holds everything that controls the page: title or tabs, the
  headline/subline facts, search, filters and chips. Content never goes
  in it.

### Under the panel

- The page is the **atmosphere** (soft colour patches and grain). There
  is **no bottom milk panel** any more: content sits straight on the
  atmosphere in white cards.
- Content keeps the 24 gutter and starts `space.md` (18) under the panel.

### Page tabs (two views of one page)

- **`PageTabs`**: equal-width tabs across the full panel, labels in
  `type.pageTab` (Light 18). The active tab is ink with a 2px ink
  underline; the others are `ink.muted`. A hairline runs under them all.
  It stays in the same place whichever view is open (Wardrobe: Clothes |
  Outfits).
- **`SmallTabs`**: a smaller switch inside a view, in small caps. The
  active one is ink with a 1px underline (Outfits: All outfits |
  Collections).

### Search

- Search is **a magnifying glass** (`ui/SearchToggle`), with the filter
  icon beside it, both plain ink icons on the right of a line. Tapping
  the glass turns the line into an underlined field (hairline in ink),
  with a × that clears the search and closes it. A search that's been
  typed keeps the field open.
- The left of that line holds a small fact (the "48 PIECES" count in
  `todaySubline`) or a `SmallTabs` switch.

### Adding

- **No + in headers.** Every grid starts with a **+ card** (`ui/AddCard`):
  the same card as the rest of the grid, with a + and a small-caps label
  ("Add clothes", "Build an outfit", "New collection").
- The + tab in the tab bar (the Add menu) stays as the app-wide shortcut.
- With nothing to show, a grid shows only its + card, with no note under
  it (Clothes). Outfits and Collections still show a note there.

## 3. Type

Large type is always **light**. The page hierarchy is
title 22 › tab/headline 18 › body 15 › small caps 11 › tab bar 10.

| Role | Font | Size / line | Use |
|---|---|---|---|
| `pageTitle` | Inter Light | 22/28 | Top line of a tab page ("Hey Katy") |
| `screenTitle` | Inter Light | 22/28 | Stacked screen titles, quiz questions, log in |
| `todayHeadline` | Inter Light | 18/24 | The headline in a headline/subline pair (weekday, temperature, Plan's day) |
| `pageTab` | Inter Light | 18/24 | Clothes \| Outfits |
| `menuTitle` | Inter Light | 20/26 | Opened pages, the stack header, dialog titles (bigger than a headline; see audit) |
| `sheetTitle` | Inter Light | 24/30 | Sheets (now bigger than page titles; see audit) |
| `cardTitle` | Inter Light | 22/28 | Empty states |
| `sectionTitle` | Inter Light | 20/26 | A heading over prose |
| `menuLabel` | Inter Light | 16/22 | Box names, choice answers, field values |
| `body` | Inter Regular | 15/22, `ink.soft` | Paragraphs |
| `input` | Inter Regular | 15 | Typed text |
| `note` | Inter Regular | 13/17 | Note lines |
| `caption` | Inter Regular | 13/19 | Slider values, scale ends |
| `todaySubline` / `textAction` | Inter Light | 11/18, caps, 1.4 | Sublines, counts, small text actions, SmallTabs |
| `chipLabel` / `menuText` | Inter Light | 11/16, caps | Chips, segments, menu lines, the + card's label |
| `eyebrow` | Inter Light | 11, caps, 2.4, muted | Field labels |
| Button label | Inter Medium | 12 | `solid` / `outline` buttons (sentence case) |
| `label` | Inter SemiBold | 13, caps, 1.6 | The old pill buttons (going) |
| `tabLabel` | Inter Regular | 10/14, caps, 1 | Tab bar |

Left-aligned and editorial. No emoji. Icons are Feather, with
MaterialCommunityIcons only for what Feather hasn't got (hearts, the
broken heart, the shoe, the hanger).

## 4. Colour

### Ink and neutrals

| Token | Value | Use |
|---|---|---|
| `ink.main` | `#1C1C1C` | Titles, names, active tabs, selected fills, main icons |
| `ink.soft` | `#5E5E5E` | Body, sublines, text actions, inactive tab bar |
| `ink.muted` | `#8E8E8E` | Inactive page tabs, hints, placeholders, small crosses |
| `surface.milk` | `#FCFAFB` | The top panel, sheets, dialogs |
| `surface.white` | `#FFFFFF` | Cards, chips, buttons, the tab bar |
| `lines.hairline` | `#E4E1DC` | Card and chip edges, the tab bar's top line, under page tabs |
| `surface.veil` | white 62% | **Going**: the old translucent boxes |
| `surface.pearl` | `#FAF8F6` | Behind colour-family tiles only |

### Selection

- **Selected = ink.** A selected chip is filled `ink.main` with a white
  label (`chipLook`). Segments, choice answers and picked days should
  follow (see audit). The old lilac (`colors.selected`) is going.
- An active tab is ink, underlined in ink.

### Hues: small moments only

| Hue | Wash | Mid | Job |
|---|---|---|---|
| Blush | `#FBEFF3` | `#E9B8CB` | Loved: favourite, worn, celebration |
| Lavender | `#F3EFFA` | `#C6B6E6` | The app: the tab bar's dot (`tabDot`), news notes |
| Sky | `#ECF1FA` | `#AFC3E6` | Cold |
| Mint | `#EEF6F3` | `#B5D6CA` | Fresh / done |
| Peach | `#FBF1EB` | `#EDC6B2` | Warm |

Hues appear only as dots, hearts, swatches, slider runs, the atmosphere and
the bubbles. They never fill a button, box, chip or panel.

### Semantic

- Error: rose-clay `#9A4E5C` (a note's dot and line, Delete account).
- Success: sage `#52705F`.

## 5. Surfaces, edges, corners, depth

- **Cards** (`gridCard`, `outfitStack`): white, a **hairline edge**
  (`lines.hairline`), **8 corners**, a soft neutral shadow
  (`shadows.outfitCard`, 0 4 16 black 8%). Item, outfit, collection and +
  cards, and Today's outfit card.
- **Today's stack**: while there are other outfits to swipe to, two blank
  cards peek out under the outfit card (each 9 narrower a side and 7
  lower, `shadows.stackCard`).
- **An outfit always sits on its card**, never straight on the page
  background (`OutfitFrame`; `OutfitImages card`). The card is the same
  shape everywhere: Build outfit, the outfit screen, Plan and the Outfits
  tab. An arranged outfit's card is its canvas, edge to edge, with the
  background filling it and the hearts on top; nothing reaches past its
  edge. A rows outfit sits in the card's padding with no grey tile behind
  the photos. (Log: `context/outfit-card-log.md`.)
- **Buttons and chips**: **4 corners** (`radii.button`, `chipLook.radius`).
- **Panels, sheets, dialogs**: 8 corners (the top panel is done; sheets,
  pull-up panels and dialogs are still 28-36, see audit).
- Hairlines are allowed, but only as edges (cards, chips, tab bar, under
  page tabs). They're never decorative dividers between list rows.
- Shadows are neutral black at low strength, not plum.
- Colour dots and swatches stay round. Nothing else is a pill.

## 6. Pieces

### Buttons

- **Main action** (`Button variant="solid"`): a **white** rectangle,
  minimum height 46, 4 corners, the card shadow, and an ink label (Inter
  Medium 12). Today's "Wear this outfit".
- **Second action** (`variant="outline"`): a 1px ink border, no fill.
  Today's "Change outfit".
- **Small action**: the text action (`textAction` / `variant="text"`).
- **Going**: the lavender pill (the default `soft` variant) and the veil
  pill (`secondary`). Neither should be used in new work.
- **Plain icons** (`IconButton`): no circle or box. Tone `main` (ink) in
  the top panel and on cards; `soft` and `muted` for quieter places. They
  dim when pressed.

### Notes

- On Today, notes are **plain lines with no box** (`NoteBanner`): a small
  hue dot and a `note` line, under the outfit between the dots and the
  Wear button. They have no ×, because they clear themselves.
- **Going**: the house box (`houseBox`: veil, radius 20) around notes
  elsewhere (`SoftNote`, `Message`, `OutfitRebuildNote`).

### Chips

- `ui/Chip`: white, a hairline edge, 4 corners, `chipLabel`. Selected:
  ink fill, white label. They sit in one row that scrolls sideways.

### Swiping

- Today: **dots** under the card (`OutfitDots`, up to 8). The outfit on
  show is a short ink bar and the others are small grey dots. There are no
  arrows.

### Tab bar

- White, a hairline along the top, no shadow. Icons and caps labels
  (`tabLabel`) are ink when active and `ink.soft` otherwise, with a **5px
  lavender dot** under the active icon.
- Four tabs: Today, Wardrobe, Plan, Add (+ opens the Add menu).

## 7. Atmosphere and bubbles

- **The atmosphere** is behind every page: blurred patches of all five
  hues plus film grain. It is the page's main colour.
- **Bubbles** live in the UI: the breathing loader and the celebration
  (rising bubbles that pop). These are the "celebration and loading"
  colour moments.

## 8. Screens done in the new look

- **Today**: the top panel holds "Hey <name>" and the profile icon, then
  the weekday/temperature over tag/season pairs. Below it, on the
  atmosphere, is the outfit card stack with the broken heart in the
  card's top right. Under the stack come the dots, then the note lines,
  then a row with "Wear this outfit" (white) and the shoe icon. Once the
  outfit is worn, the button becomes "Change outfit" (outline).
- **Wardrobe** (Clothes | Outfits): the top panel holds the page tabs,
  then the count or the All outfits | Collections switch with the
  magnifying glass and filter, then the chips. Under it is a two-up grid
  of white cards starting with the + card. Outfits are two
  Pinterest-style columns, with the + card topping the left one.

Everything else is listed in `context/visual-audit-2026-12-10.md`.

## 9. Motion

- Gentle ease-out everywhere (`Easing.out(Easing.cubic)`): 200ms for
  presses and dialogs, 320ms for panels, sheets and cards, 450ms for
  screens.
- No springs or overshoot, except the bubble pop. At most one ambient
  motion per screen. Respect Reduce Motion.
- Press: everything tappable squeezes slightly (`PressableScale`, 0.97),
  except plain icons, which dim instead.

## 10. Checklist

**Don't:** coloured buttons or fills · lilac selection · pills (except
colour dots) · translucent boxes · big round corners · plum-tinted
shadows · gradient text · emoji · system alerts · a + in a header ·
hairlines as list dividers.

**Do:** near-black ink on white and milk · thin hairline edges · 4 and 8
corners · light type · headline/subline pairs · plain icons · colour
only in the atmosphere, the clothes, the bubbles and tiny dots.

## Components (`mobile/src/components/ui`, `soft`)

| Component | Looks like | State |
|---|---|---|
| `TopPanel` | Milk, 8 bottom corners, `shadows.topPanel` | New look |
| `PageTabs` / `SmallTabs` | Equal tabs with an ink underline / small caps switch | New |
| `SearchToggle` | Magnifying glass that opens into an underlined field | New |
| `AddCard` | + card, first in a grid | New |
| `cardBox` / `ItemTile` / `OutfitCard` / `CollectionTile` | White, hairline, 8 corners | New look |
| `OutfitStack` / `OutfitDots` | Today's card stack and swipe dots | New |
| `Chip` | White, hairline, 4 corners; selected ink | New look |
| `Button` `solid` / `outline` / `text` | White + shadow / ink outline / text action, 4 corners | New |
| `Button` default + `secondary` | Lavender pill / veil pill | Old, going |
| `IconButton` | Plain icon, tone main/soft/quiet | Fine |
| `NoteBanner` | Plain note lines | New look |
| `SoftNote` / `Message` / `OutfitRebuildNote` | House box with dot | Old |
| `SegmentedControl` | White pill track, lilac segment | Old |
| `TextField` | Veil, radius 14, lavender glow | Old |
| `Sheet` / `PullUpPanel` | Milk, radius 36, grab handle | Old corners |
| `Dialog` | Milk card radius 28, lavender pill | Old |
| `ListRow` / `ActionCard` / `ChoiceCard` | House boxes (veil, 20); choice selected lilac | Old |
| `ImageTile` / `SelectionHalo` / `SelectedTick` | Radius 20, lavender ring, round tick | Old |
| `EmptyState` | Bubble, `cardTitle`, `body` | Check |
| `BottomPanel` / `Screen pageTitle` | Mirror milk panel, radius 36 | Old, being retired |
| `PageHeader` | Title + count + icon, no panel | Old on the pages still using it |
| Tab bar | White, hairline, lavender dot | New look |
