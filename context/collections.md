# Collections - design

Status: **built 2026-12-09, not yet tested on a phone or deployed.**
Mobile app only; the server is shared but the web app doesn't use them.

## The idea

A collection is a named group of **outfits** the user makes ("Breastfeeding",
"Cycling to work"). It is only for **choosing** outfits - on Today, on the
Plan tab and on the Outfits tab. Matching, scoring, learning and tag
feedback never read it. Collections hold outfits only, never clothes.

## Data

- **The list lives on the account:** `Preferences.collections` -
  `[{ _id, name, createdAt }]`. Empty collections stay.
- **Each outfit stores the ids** of the collections it's in:
  `Match.collections: [ObjectId]`. Renaming changes only the list.
- **Names:** trimmed, 1-30 characters (`COLLECTION_NAME_MAX`), unique per
  user ignoring capitals. At most `COLLECTION_LIMIT` (50) per user.
- **Order:** alphabetical (ignoring capitals) everywhere.
- **Deleting a collection** asks first; it comes off every outfit (the
  outfits stay) and any weekday defaulting to it goes back to no tag.
- **Protected:** an outfit in any collection is never deleted or re-scored
  by rematching (`matchProtection.js`) **or by a mismatch**
  (`mismatchService.js`). A dislike still deletes it; deleting one of its
  items still deletes it.
- **Editing an outfit's items** (`outfitEditService.js`): the outfit the
  edit becomes is in the same collections. When the edit makes a new
  outfit (the old one was worn and is kept as it was), the collections
  move to the new one, like its plans do.

| Part | Files |
|---|---|
| Rules (names, the weekday value, ordering a day) | `server/services/collectionService.js`, `server/services/collectionDayService.js`, `server/constants/collections.js` |
| Routes | `server/controllers/collectionControllers.js` - `/collections` |
| Today / Plan | `allControllers.js` (buildToday, changeTodayTag, getToday), `planControllers.js` suggestForDay |
| App logic | `core/api/collections.js`, `core/collections/*`, `core/hooks/useCollections.js` |
| Screens | `mobile/src/components/collections/*`, `collection.jsx`, outfit screen panel, Outfits tab, Today's `TagPicker`, Plan's Generate, weekly preferences |

## Routes

- `GET /collections` - `{ collections: [{ _id, name, count, cover }] }`,
  alphabetical. `cover`: the collection's best-scored outfit (its clothes
  populated for the card), or null.
- `POST /collections` `{ name }` - 409 if the name is taken.
- `PUT /collections/:id` `{ name }` - rename (409 if taken).
- `DELETE /collections/:id` - removes it from outfits and weekdays.
- `PUT /collections/:id/outfits` `{ add: [matchIds], remove: [matchIds] }`
  - only the user's own outfits. Responds `{ count }`.
- Outfits list: `?collection=<id>` (the collection screen) and the filter
  sheet's `collections` (outfits in any of them).

## Adding outfits

- **Outfit screen** (also when opened from Today): a "Collections" section
  in the pull-up panel, under Tags - a chip per collection (tap to add /
  remove) and "+ New collection" (creates it and adds the outfit).
- **Outfits list:** the long-press selection bar has "Add to collection"
  (a sheet of collections + "New collection").

## Outfits tab

- "All outfits | Collections" at the top.
- **Collections:** a two-column grid of tiles - cover outfit, name, count -
  and a + in the header to make an empty one.
- Tapping a tile opens `collection.jsx?id=`: the normal list with only that
  collection's outfits, a pencil to rename, Delete collection, and the
  selection bar's "Remove from collection".
- The filter sheet has a Collections section (so Plan's Search has it too).

## Today

- **Header:** one label - the collection's name if a collection is in use
  for today (picked in the sheet, or the weekday default), else
  "[tag] outfit".
- **Tapping it** opens the sheet with "Tags | Collections".
- **Picking a collection** builds today's list again from that collection
  only (`POST /today/tag` with `collectionId`). The server keeps it on
  `Preferences.todayCollection` (`{ id, builtAt }`), so every device shows
  it and a rebuild after a preference change keeps it. `GET /today/get`
  returns `collection: { _id, name } | null`.
- **The list:** the collection's outfits that fit today's weather first
  (ranked as usual, recently rejected ones out of the top places), then
  the rest, each marked `outsideWeather` - its card shows "Outside today's
  weather". No wrapping round: past the last is "No more [name] outfits";
  an empty collection says "No outfits in [name] yet". No few-outfits
  notice.
- Picking a tag afterwards always builds the list again (it was a
  collection's).
- **Shoes** are ranked by weather only (no tag).
- **Broken heart:** stays about tags - "Not appropriate for [tag]" is
  hidden while a collection is in use.

## Plan

- Generate: "By plan | By tag | By collection". Collection outfits are
  ordered as on Today (weather-fitting first, the rest after with the
  note), at most `PLAN_OUTFIT_LIMIT`, outfits planned nearby left out.
- A day whose weekday defaults to a collection starts Generate on it.
- Search: the Outfits list, so the filter sheet's Collections.

## Weekly preferences

- A weekday can default to a collection: the day's field holds
  `"collection:<id>"` instead of a tag name (`collectionDayValue`). The
  day's sheet has "Tags | Collections". A deleted collection's days are
  cleared; an unknown one falls back to the default tag.

## Not done

- No tour step. Web app untouched.
