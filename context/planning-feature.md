# Planning (Plan tab) - design

Status: **built 2026-11-10, not yet tested on a phone or deployed.**
Mobile app only for now; server changes also reach the web Today page.

## Where it lives

| Part | Files |
|---|---|
| Plan rules (set / remove / shoe / wear on the day) | `server/services/planService.js`, `server/controllers/planControllers.js`, routes `/plan` |
| Picking a day's outfits (shared with Today) | `server/services/dayOutfitService.js` |
| Counting a wear (shared) | `server/services/wearService.js` |
| Numbers | `server/constants/planning.js`; plans -> tags `shared/planOccasions.json` |
| Weather | `core/weather/forecast.js` (8 days, one call to our server: `server/services/weatherService.js`), `forecastCache.js`, `typicalWeather.js`; `core/plan/dayWeather.js`, `core/hooks/useDayWeather.js` |
| Plan logic | `core/plan/*`, `core/api/plan.js`, `core/hooks/usePlan*.js` |
| Undo of a plan worn by the server | `core/plan/plannedWorn.js` (read by useToday / useTodayFootwear) |
| Screens | `mobile/src/app/(tabs)/(today,wardrobe,outfits,create,plan)/plan.jsx` (the whole tab; its page is `components/plan/PlanDays.jsx`, shared with `plan-outfit.jsx`); `mobile/src/components/plan/*` (DateStrip, PlannedOutfit, PlanGenerator); the builder body is shared with Build outfit (`components/outfits/OutfitBuilder.jsx`) |
| Outfit shoes by hand | Editing the outfit (its pencil → Build outfit ?edit=1): `PUT /match/:id/items`, `server/services/outfitEditService.js` |

## The idea

A 5th tab (calendar icon). Pick a day on the date strip, then plan the
outfit for it: **build your own** or **generate** (the Today algorithm run
for that day's weather and a chosen plan or tag). On the day itself, the
planned outfit is what Today opens on.

## Data: the plan lives on the match

```
plannedFor: [{ date: "2026-11-14", footwear: <Footwear id or null> }]
```

- `date` is the user's **local** date as a string (no timezone slips).
- Several entries allowed: the same outfit can be planned for several days.
- **One outfit per day:** planning a day removes that date from any other
  match first.
- **Protected:** a match with a planned date is never deleted or re-scored
  by the app (add to `matchProtection.js` `isProtectedMatch` and
  `UNPROTECTED_MATCH_FILTER`). Once the day has passed it is protected
  anyway, by being worn.
  Since 2026-12-17 a mismatch keeps planned outfits too (`mismatchService.js`),
  and the item rematch loads `plannedFor` before checking protection - it
  didn't, so planned outfits were deleted when an item was rematched.
- Deleting the outfit (directly or via a deleted item) just drops its plans.

## On the day: the plan becomes a real "worn today" (option 3)

- At the start of the day's first `/today/create` (sent on every app open;
  it also sends the phone's local date), the server turns today's plan into
  a real worn mark with a shared `markMatchWorn(userId, match, date)` (the
  counting moved out of `updateMatch`, allControllers.js ~834-888), then
  removes the date. Today then opens on it through the existing
  `wornToday` path: picker closed, can still switch. No rebuild, no
  special Today card.
- **Planning for today itself** marks it worn straight away (like tapping
  wear on Today); it replaces any outfit already worn today.
- **Passed days the app wasn't opened on** are marked worn on their own
  dates by the same function (counts for that date's year; `lastWornDate`
  only moves forward). Skipped when the planned outfit was already worn
  that day (no double count) or **a different outfit was worn that day**
  (date just removed).
- **Undo:** the `/today/create` response returns the "before" values
  (outfit + its clothes, and the shoe + the outfit's previous shoe list),
  and the app keeps them as its own snapshot, so wearing something else
  that morning undoes the plan's counts on that device (other devices:
  same limit as Today has now). Wearing something else ends the plan.
- Rejected alternatives: putting a future date in `lastWornDate` (shows as
  worn early, kills freshness for the outfit and its items, loses the real
  date, one date per outfit); a separate "planned" card on Today (new
  client code + special reject/hide rules).

## Shoes

- **Shoes are picked while building or generating** (one pair, optional);
  a planned day has no Change shoes (2026-11-26).
- **One shoe per plan**, locked in the plan entry (`footwear`). Choosing
  or changing a plan's shoe does **not** touch the outfit's general shoe
  list (`match.footwear`) until the day.
- **On the day** the server also wears the locked shoe (same as
  `wearFootwear`: worn date + counts, then `rememberShoe` puts it first on
  the outfit). Undo via the snapshot above, seeded into the shoe box's
  `worn` record.
- **Recommendations:** each recommended outfit shows its top shoe, ranked
  on the phone with `rankFootwear` for the planned day's weather (forecast
  or estimate; the estimate has no weather code, so no rain rules) and the
  plan's tags. "Change shoes" = Today's picker. Picking the outfit saves
  the plan with the shoe on show. No extra step.
- **Shoe tags:** `rankFootwear`'s tag becomes a list (any of), like
  outfits.
- **Build your own for a date:** the Shoes chip allows **one** pair only;
  it becomes the plan's shoe. (Normal Build Outfit, not planning: several
  shoes allowed, they go to the front of `match.footwear` in pick order.)
- **Outfit view (`outfit.jsx`):** shows the outfit's shoes and lets you
  add / remove them.
- **Day screen:** outfit + locked shoe, with Change outfit / Change shoes /
  Remove plan. Changing the shoe only updates the plan entry.
- No shoe picked (or none owned): the plan has no shoe; Today's shoe box
  works as now on the day.
- Deleting a shoe: `forgetShoe` also clears it from plan entries (the plan
  stays, with no shoe).

## Weather for the planned day

- **Days 0-7:** MET Norway forecast via our server (`/weather/forecast`),
  one call for all 8 days. Cached once a day; the same forecast offset by
  weather code as Today.
- **Beyond 7 days: estimate ("typical for this time of year").** NASA POWER
  hourly history via our server (`/weather/typical`), **hourly** temperature for the last **3 years** (daily
  min is night-time, which would make every estimate colder than Today's
  daytime ranges). Daytime-window min/max per day of year, averaged over
  the years and smoothed over +/-7 days. Worked out on the server once per
  ~50 km area (kept half a year); only the 366-day table (~6 KB) goes to
  the phone and is kept there. No weather code
  (offset 0). Always labelled as an estimate, e.g. "Estimate: usually
  5-10° around this time of year".
- Not doing (for now): warning when a planned day comes into forecast range
  and the outfit no longer suits it. Location is always the current one.

## Recommendations

- One code path with Today: `buildToday` splits into
  `selectOutfitsForDay` (picks, saves nothing) and `saveTodayList` (Today
  only), in its own service file (e.g. `dayOutfitService.js`).
- Planning: `POST /plan/suggest`, nothing saved. Limit **30**. Tags only
  **filter** (outfits with any of the tags), then weather tiers fill to 30,
  ranked by score + freshness (tags have no effect on the order). Freshness
  measured from the planned date; season = `getSeason(plannedDate, lat)`.
  No rejection or hidden rules. Outfits planned for other days nearby left
  out. Nothing tagged: say so and offer Build your own.
- Picking a recommendation also favourites it.
- **By plan or by tag**, starting on the weekday's tag from the weekly
  preferences. Plans map to tags (user never sees the mapping), in
  `shared/planOccasions.json`:

| Plan | Tags |
|---|---|
| Workday | Business casual, Formal office |
| Working from home | Work from home, Comfy casual |
| Lunch / brunch | Brunch / lunch, Smart casual |
| Day out | Day out, City break, Elevated everyday |
| Dinner out | Restaurant dinner, Casual dinner |
| Date night | Date night, Restaurant dinner, Drinks / night out |
| Night out | Drinks / night out, Party, Gig / concert |
| Wedding | Wedding guest |
| Formal event | Formal / black tie, Cocktail party |
| Holiday / travel | Travel day, City break, Beach / pool |
| Gym / outdoors | Gym / sport, Outdoor / hiking |
| Lazy day | Lounge / home, Comfy casual |

## Build your own for a date

`plan-build.jsx`, whose body is `components/outfits/OutfitBuilder.jsx` -
the same as Build outfit's, arrangement canvas included (useCreateMatch with
`planDate`; an arrangement is saved on the outfit after it's made): one shoe, and on save one server call creates the match
(user-made), favourites it and sets the plan. If the outfit already exists
(same `clothesKey`), the existing match is used instead of an error. The
normal Build outfit screen no longer has a plan mode.

## Plan tab (redesigned 2026-11-26)

- 5th tab, calendar icon; the route group is
  `(today,wardrobe,outfits,create,plan)` so Outfit / Item pages open inside it.
- **Top milk panel:** the picked day's line, laid out like Today's
  (`components/plan/PlanDayHeader.jsx`: weekday over date, weather icon +
  temperature over the season, "Estimate · " past the forecast), then the
  **date strip** (every plannable day, today to ~3 months on, scrolls
  sideways; a dot on planned days, the picked one lavender, the month's
  short name over today and each 1st). No title, no tuck-up.
- **The rest, never scrolling:** a planned day shows its outfit + shoe
  with **Change** and **Remove plan**; a day with nothing (or Change) shows
  three buttons in the middle: **Build your own**, **Generate** and
  **Search**.
- **Build your own** (`plan-build.jsx`): works exactly as Build outfit -
  top milk panel with back arrow, title and **+**, then the day's line; the
  outfit in the middle; groups / Shoes (one pair) / search / clothes in a
  PullUpPanel. The + makes the outfit (or uses the existing one),
  favourites it and plans it with the shoe. Back with an outfit started
  asks "Leave without saving?" (`beforeRemove`).
- **Generate** (`plan-generate.jsx`): the same layout; the swipe deck of
  recommendations (each with its best shoe, a shoe button top right opens
  ShoeChooser over the page), "By plan | By tag | By collection" + chips in
  the PullUpPanel (collections: context/collections.md),
  + plans the outfit on show with its shoe. Searches are remembered for
  the session (`core/plan/suggestionsMemory.js`).
- **Search** (`plan-search.jsx`): the Outfits tab's list (OutfitsList with
  `onPick` - seasons, search, filters; no selecting, no +) under a back
  arrow; tapping an outfit plans it at once with the shoe on its card
  (`cardShoe`, else none) - `core/hooks/usePlanPick.js`.
- After any of them: back to the Plan tab, which reloads and plays the bubbles
  (`planChanged.js` `takePlannedDate`).
- No month calendar, no "Coming up", no Change shoes on a planned day.
- Planning today itself wears it at once; the plan is kept (marked `worn`,
  never worn twice) and removed once the day passes, so today shows it
  like any other day, with Change and Remove plan.
- A tour step for the tab (`mobile/src/tour`).

## Plan from the outfit screen (2026-12-09)

The outfit screen's "Wear today" button (top of the pull-up panel) was
replaced by **Plan** (not shown when the outfit is opened from Today).
It reads "Planned for Fri 12 Dec" ("+2" for more days) once the outfit
has a plan from today on (`core/hooks/useOutfitPlans.js`, read again on
coming back).

- Tapping it opens `plan-outfit.jsx`: the Plan tab's date strip (dots on
  planned days) over the outfit. Tapping a day plans it there
  (`usePlanPick` with that date, **no shoes** for now).
- A day that already has **another** outfit asks first ("Day already
  planned ... Change it to this one?"). A day already planned with this
  outfit just shows it.
- Once planned, the screen becomes the Plan tab's own page (`PlanDays`)
  on that day, with the bubbles and a back arrow - Change / Remove plan
  and the other days work exactly as on the tab.
- Planning today wears it straight away (as on the tab), so Today reloads
  (`markPlanChanged({ today })`).

## Known limits

- A passed day only knows the most recent wear (`lastWornDate`): if an
  outfit was worn on the planned day and again later, the check "was it
  worn that day" can't see the earlier wear.
- Undoing a plan worn by the server works on the device that received it;
  another device shows it worn but can't undo it (same as Today).

