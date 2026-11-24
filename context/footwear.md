# Footwear

Footwear lives in its own `Footwear` collection, separate from `Clothes`.
It is **never matched into outfits**: adding, editing or deleting footwear
doesn't create, re-check or remove any matches. Instead, the Today page
suggests shoes for the outfit worn today - see "Shoes on the Today page"
below.

## Where it shows

My Wardrobe (`/clothes`, `src/pages/Clothes.jsx`) has a 5th type button,
**Footwear**. Selecting it swaps the page to the footwear list (its own
search, filter panel and subtype row). With no button selected, or any
other button, the page shows clothes as before.

Each list has its own session cache (`clothes` / `footwear` in
`src/context/PagedCacheProvider.jsx`); only the one on show fetches.

## Adding and editing

| File | Role |
|---|---|
| `src/components/clothes/addWardrobeItem.jsx` | Add Item: choose Clothing or Footwear, then opens that form. Editing skips the choice. |
| `src/components/footwear/addUpdateFootwear.jsx` | The two-page footwear modal, validation and saving |
| `src/components/footwear/footwearModalOne.jsx` | Page one: name, image, type (all types shown - no category step) |
| `src/constants/footwearOptions.jsx` | Types per gender, their default seasons/tags, and name synonyms |

Page two is clothing's `ModalTwo`, and the form state and auto-fill reuse
`useClothingForm` and `useClothingDetection`, so footwear is pre-filled
from its name and type exactly like clothing (Part 1 of
`clothing-and-matching-flow.md`). Style is `Patterned` when there's more
than one colour, otherwise `Plain`, and isn't shown.

Unisex footwear is every type from the woman and man lists (as with
clothing).

## Server

| File | Role |
|---|---|
| `server/models/AllModels.js` | `footwearSchema` - like clothes but no `type` (role). Has the worn fields ready for later. |
| `server/controllers/footwearControllers.js` | CRUD for `/footwear`, plus cleanup on account deletion |
| `server/services/footwearQueryService.js` | Search / filters / paging for `GET /footwear/?page=` |

`GET /footwear/options` returns `{ colors, styles, tags, subtypes }`.

Image clean-up works the same as clothing (`server/services/imageService.js`):
replacing a footwear image on update deletes the old one on the server,
deleting footwear deletes its image, and a save that fails after uploading
removes the new image via `POST /cloudinary/delete`.

## Shoes on the Today page

Every Today outfit shows its **top shoe as part of the outfit**, laid out
like another item of clothing. **Change shoes** (the small shoe button between
the broken heart and the heart, on web and mobile) opens a popup on web and a full-page panel on mobile with
**all** the user's footwear for that outfit, one at a time, best first,
swiped like the outfits. Choosing one shows it with the outfit for the
rest of the day - nothing is saved until **Mark as worn** (the heart),
which wears the outfit and its shoe together. On the outfit already worn
today, Change shoes saves the new shoe straight away. With no footwear,
outfits show without shoes and there's no Change shoes button.

Nothing is stored on matches - shoes are paired with the outfit's
clothes, which `GET /today/get` populates with their `subtype`.

| File | Role |
|---|---|
| `core/hooks/useTodayLook.js` | Outfits (`useToday`) + their shoes; wearing the whole look |
| `core/hooks/useTodayFootwear.js` | Each outfit's order and shoe, choosing, wear / undo |
| `core/hooks/useShoeChooser.js` | Change shoes: one shoe at a time |
| `src/components/today/footwear/shoeChooserModal.jsx` | Web Change shoes popup |
| `mobile/src/components/today/ShoeChooser.jsx` | Mobile Change shoes panel |
| `core/footwear/footwearRanking.js` | Pure ranking rules |
| `core/api/footwear.js` | Requests |
| `core/footwear/footwearCache.js` | Each outfit's order, chosen shoes + worn shoe (one day) |
| `src/constants/footwearWeather.js` | Weather points |
| `core/constants/footwearTights.js` | Tights points + shoes that go to the bottom with tights |
| `src/constants/footwearColour.js` | Colour and pattern points |
| `shared/colorPalettes.json` | Outfit palettes + colour caps per level (shared with matching) |
| `shared/footwearMatrices.json` | Baseline pairing scores per gender (hand-edit) |
| `shared/footwearByGender.json` | Footwear types per gender (the matrix columns) |
| `shared/footwearScoring.json` | Neutral scores |
| `server/constants/footwearScoreBaseline.js` | Checks the matrices on server start |

### Order

The shoe is paired with the outfit's **bottom**, or its **one-piece** if it
has no bottom (an outfit with both uses the bottom).

0. **Remembered shoes** (worn with this outfit before) first, most recent
   first - see Remembered shoes below.
1. **Unsuitable last:** every shoe today's weather doesn't penalise comes
   before every shoe it does. So do the firm weather rules
   (`FOOTWEAR_UNSUITABLE_RULES`): **every boot** (ankle, knee-high, heeled,
   snow, walking, boots) when today's **maximum is above 23°**, and
   **Sandals, Heeled sandals and Flipflops** when today's **minimum is below
   16°** - whatever their points. With tights, Sandals, Heeled sandals and
   Flipflops go to the bottom too - so nothing else can lift an unsuitable
   shoe above a suitable one. Suitable and unsuitable shoes are each ranked
   by the steps below.
2. **Then groups**, like Today's outfits: in today's season and has today's
   tag, then season only, then tag only, then neither.
3. **Score** within a group: matrix baseline (0-90) + weather points + tights points +
   colour points + pattern points. Freshness plays no part - people rewear
   the same shoes.

### Tights

When Today picks an outfit with its tights range (the entry's
`withTights`, see Part 5 of `temperature-ranges.md`), shoes are ranked
with `core/constants/footwearTights.js`: Ankle, Knee-high and Heeled boots
and Boots +25, Snow and Walking boots +10, Smart and Casual trainers −15;
Sandals, Heeled sandals and Flipflops go to the bottom group. A cached
shoe order made with or without tights is ranked again if that changes.

### Colour and pattern

`core/constants/footwearColour.js`, using the user's colour level (1-5)
and the same palettes and caps as outfits (`shared/colorPalettes.json`,
which `server/utils/colorPalettes.js` also reads). Every colour on the
shoe counts. The outfit's colours are the match's combined `colors`.

The shoe numbers below are still per old level (min / mid / max) until the
shoe box is reworked: levels 1-2 use min, 3-4 mid and 5 max
(`SHOE_COLOUR_KEY`).

The outfit's colour count before the shoes picks the mode:

| Level | Add a colour | Match the outfit's colours |
|---|---|---|
| min | 1-3 | 4+ |
| mid | 1-3 | 4+ |
| max | 1-4 | 5+ |

"Fits" means outfit + shoe colours fit one of the level's (1-5) palettes
and stay within the cap of the calmest palette mark they fit
(`fitsColourLevel`, the outfit rule without its bright-piece part). An
outfit that itself fits no palette (e.g. user-made) is judged on the
"colour" mark's cap only.

| Mode | Shoe | Points |
|---|---|---|
| Add | Adds a colour and fits | +15 |
| Add | Only the outfit's colours | +5 |
| Add | Doesn't fit | −10 |
| Match | Only the outfit's colours | +15 |
| Match | Adds a colour and fits | 0 |
| Match | Doesn't fit | −10 |

**With an outer** (shoes only - outfit matching is unaffected): an outfit
with at least one outer and 2 colours up to the level's add limit (2-3
on min and mid, 2-4 on max) uses these instead of the Add row. The outer
colours are every colour of every outer (`getOuterColours`, from the
clothes' `colors`, which `GET /today/get` populates); a shoe matches if
any of its colours is one of them.

| Shoe | Points |
|---|---|
| Shares a colour with an outer (and fits) | +15 |
| Only the outfit's colours | +5 |
| Adds a colour and fits | 0 |
| Doesn't fit | −20 |

If **no** shoe fits, colour points are replaced by Black +15, White +10,
Brown +5 (a shoe takes its best colour), anything else 0.

Pattern (a shoe is patterned with more than one colour): plain outfit +10;
patterned outfit min −20, mid −5, max 0.

Neutral baselines: **50** for every shoe when the outfit has no bottom or
one-piece (so the other factors decide), **45** for a pairing missing from
the user's matrix (e.g. a shoe added under another gender preference).

"All boots" includes Walking boots. Weather points (several can apply at once):

| Weather | Points |
|---|---|
| Snow | Snow boots +20, other boots +10; Sandals, Heeled sandals, Flipflops, Ballerinas, Heels −20 |
| Rain (incl. drizzle, showers, storms) | All boots +10, Smart and Casual trainers +5; Sandals, Heeled sandals, Flipflops, Ballerinas −15 |
| Hot (max ≥ 25° and min ≥ 18°) | Sandals, Heeled sandals, Flipflops +5; Snow boots, Knee-high boots −15 |
| Cold (max ≤ 10°) | All boots +10; Sandals, Heeled sandals, Flipflops −15, Ballerinas −5 |

The order is worked out once per outfit and kept for the day, so scrolling
and wearing don't reshuffle it. It's ranked again if the outfit's bottom,
tights or outer colours change, or if `FOOTWEAR_RANKING_VERSION` in
`footwearRanking.js` has been bumped - bump it when changing the rules or
numbers so today's cached orders pick them up.

### Remembered shoes (no learning)

Wearing a shoe (Mark as worn, or Change shoes on the worn outfit) marks it
worn (`lastWornDate`, `timesWorn`, `timesWornThisYear`, `wornYear`) and
moves it to the front of the outfit's `Match.footwear` list (most recently
worn first, never listed twice - `server/services/matchFootwearService.js`).
Next time, the outfit's remembered shoes come **before everything else** in
the order, in list order - above the weather, tights and tag groups.

Wearing a different shoe, or a different outfit, the same day restores the
previous shoe's worn values exactly and puts the outfit's list back as it
was (the wear request returns it; the app keeps it with the worn snapshot).
Deleting a shoe takes it off every outfit. Worn outfits are protected from
rematching, so the list survives rebuilds.

Nothing is learned per shoe type: per-pairing learning was removed
2026-11-09 (the user picks shoes often, so it mostly fed back the app's own
suggestions).

### Endpoints

| Route | |
|---|---|
| `GET /footwear/today` | `{ items, gender, colourLevel, shoeTrends }` in one request |
| `PUT /footwear/:id/wear` | `{ matchId, wornDate }` → `{ item, previousFootwear }` |
| `PUT /footwear/:id/unwear` | `{ snapshot, matchId, previousFootwear }` → `{ item }` |

### Changing the footwear types

Add, rename or remove a type in `shared/footwearByGender.json` (unisex must
be every woman and man type), then give it an entry in `FOOTWEAR_DEFAULTS`
(`src/constants/footwearOptions.jsx`), a column in every row of
`shared/footwearMatrices.json`, and any weather points
(`src/constants/footwearWeather.js`). The server refuses to start if the
matrices and lists disagree. Saved footwear stores the type name, so a
rename or removal needs a one-off script in `server/scripts/` (delete it
once run) that updates `Footwear.subtype`.

When "Trainers" was split into "Smart trainers" and "Casual trainers",
anything still saved as "Trainers" was meant to move to "Casual trainers".
Until it does, it scores the neutral 45 for being missing from the matrix.
