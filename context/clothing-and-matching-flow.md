# Adding clothes and matching outfits

This walks through the whole flow, from a user adding a clothing item to
outfits (matches) being created from it. It covers:

1. How an item is added, and which fields are filled in automatically.
2. How an item is checked ("approved") before it is saved.
3. The user's preferences, and where each one is used.
4. How outfits are matched automatically, check by check, and scored.
5. How outfits the user builds by hand differ.
6. How the app learns from what the user builds, favourites and marks as a
   mismatch.
7. How scores are shown and used to sort the Today page.
8. A worked example, known quirks, the reasons behind the design, and the
   one-off database scripts.

Two related docs go deeper on specific parts and aren't repeated here:

- `context/temperature-ranges.md` covers how match temperature ranges are
  worked out. Clothing items have no temperature range.
- `context/adding-a-subtype.md` covers adding, renaming or removing a
  subtype (subtype lists, score matrices, temperature groups).

The reasons behind the current design are in Part 10, and the one-off
database scripts in Part 11.

In short:

- **Page one** of the add form asks for a name, image and subtype. When the
  user clicks **Next**, page two is filled in from the **name** (colours,
  tags) and the **subtype** (tags). Items have no temperature and no
  seasons - only a `fabric` (3.8); matches have both.
- **Style** (`Plain` / `Patterned`) is never chosen by the user. It is
  `Patterned` whenever the item has more than one colour.
- There is **no manual or admin approval**. An item is accepted once it
  passes the form's checks and the server's checks (auth, type, duplicate,
  schema).
- Once an item is saved, the server **searches for every possible outfit**
  that includes it from the rest of the wardrobe, in the background. An
  outfit is a candidate only if it passes all of these: fixed compatibility,
  layering rules, colour palette, pattern limit and a shared tag
  (seasons never reject an outfit, 3.8).
  Temperature never rejects an outfit - each match gets a preset range from
  its subtypes. Every candidate gets a **pair score** and a **colour score**
  (number of colours, how classic or bold its palette is, the user's
  bright colours, whether plain pieces echo the
  pattern's colours). If the pair score is below 60, the colour score or
  the final score below 65, or any one pair is below 50, it's dropped. The rest get a **score (0-100)** from both,
  and only the **best** new ones are saved.
- **Compatibility is fixed.** Role rules plus the gender's matrix decide
  whether two items can ever be in the same outfit. User behaviour never
  changes it - except **Mismatch** on the Today page, which stops two
  specific items ever being matched together (7.3).
- The **matrix** used depends on the user's gender. The **colour palettes**,
  colour caps, bright-piece rule and colour score depend on their colour
  level (1-5). Both come from the style quiz.
- User-made outfits are **never rejected** and always score 95. Building
  one (+3) or favouriting (+3) adjusts the user's personal score for every
  compatible subtype pair in it; marking a mismatch (−5) adjusts just that
  one pair. Deleting outfits changes nothing. That changes how future
  automatic outfits are **scored and ranked**, never whether they are
  allowed.
- **Favourite clothing items** add **+7** (once per outfit) to the score of
  every automatic outfit they're in, never above 90 - only after the
  outfit has been chosen, so a favourite never lets a weaker outfit in
  (3.11).

---

## Part 1 - Adding a clothing item

Files:

| File | Role |
|---|---|
| `src/components/clothes/addUpdateClothes.jsx` | The two-page modal, validation and saving |
| `src/components/clothes/uploadComponents/modalOne.jsx` | Page one: name, image, subtype |
| `src/components/clothes/uploadComponents/typePicker.jsx` | The subtype picker (page one and the photo review) |
| `src/components/clothes/uploadComponents/modalTwo.jsx` | Page two: fabric, colours, pattern, tags - each field also exported on its own |
| `src/components/clothes/uploadComponents/useClothingForm.jsx` | Form state and toggle handlers |
| `src/components/clothes/uploadComponents/useClothingDetection.jsx` | Auto-fills page two when Next is clicked |
| `src/components/clothes/uploadComponents/uploadHelpers.jsx` | Name detection, subtype suggestions, defaults |
| `core/constants/typeOptions.js` | Subtypes per gender, with their category and default tags |
| `core/constants/optionsBank.js` | Colour, fabric, pattern, tag and season option lists |

**Adding from a photo** (the usual way in): the user picks a photo, sees a
loading screen while the server removes its background and analyses it
(`core/hooks/usePhotoAnalysis.js`, `server/controllers/analysisControllers.js`).
The background comes off first, so Gemini sees the cleaned-up photo:
`server/services/backgroundRemovalService.js` (numbers in
`server/constants/backgroundRemoval.js`) saves it as `<id>_nobg` with a
`<id>_thumb` thumbnail, the same recipe as the existing photos. If
Cloudinary can't remove it within 45 seconds, the photo is analysed and
saved as uploaded. The app then shows and saves the background-removed
photo; on save the server fills in the thumbnail and original from its id
(`withDerivedImageFields`, `services/imageService.js`), and if the item is
never saved every image made for it is deleted. Manual adding (no
analysis) doesn't remove backgrounds. Then the photo with what was found: name, type and colours as rows, each
with a small greyed-out "Change" that opens that field's picker under it,
and "Show more fields" for pattern, fabric, tights and tags. Save is at the
bottom; saving shows "View new matches" / "Add another item" (with
confetti on mobile). The rows are `core/hooks/useAnalysedItemReview.js`;
the editing and saving are this same form (`useWardrobeItemForm`, filled
in from the analysis and never re-filled from the name and type), drawn by
`src/components/clothes/analysedItemReview.jsx` and
`mobile/src/components/wardrobe/AnalysedItemReview.jsx`. The type picker
can also switch the item between clothing and footwear. If the analysis
fails, the full form below opens with the photo attached.

**AI consent** (2026-11-05): before a user's first add from a photo, they
must answer whether AI may analyse their photos - no way past it
(`core/hooks/useAiConsent.js`, drawn by `src/components/clothes/aiConsentPrompt.jsx`
and `mobile/src/components/wardrobe/AiConsentPrompt.jsx`; wording in
`core/constants/aiAnalysis.js`). The answer is `Preferences.aiAnalysis`
(null = not asked yet), changeable in Settings (web User sidebar, mobile
Profile -> Settings; `core/hooks/useAiSettings.js`). Opted out, the app
calls `POST /items/remove-background` instead: the background is still
removed, nothing goes to Gemini, and the full form opens with the photo
attached (`usePhotoAnalysis` step "manual"). `/items/analyse` refuses
(`ai_opted_out` / `consent_required`) unless `aiAnalysis` is true. Both
routes share the daily photo limit (`shared/photoLimits.json`).

### 1.1 When the form opens

`addUpdateClothes` fetches `/preferences` once and reads:

- `gender` decides which subtype list is shown
  (`getTypeOptions(gender)`). It is `unisex` until it loads, and stays
  `unisex` if the user has no preferences or an unknown gender.

The form starts from `getInitialState()` (`uploadHelpers.jsx`): empty name,
no colours, `styles: "plain"`, `fabric: ""` and no tags.

### 1.2 Page one: name, image, subtype

**Name.** Free text and required. It drives the subtype suggestions and,
later, colour/tag detection.

**Image.** `UploadImages` keeps the chosen `File` in `selectedImage`. Nothing
is uploaded yet. Uploading happens only when the user clicks Save (1.5).

**Subtype ("Type").** Picked in one of two ways:

1. **Suggestions.** `suggestSubtypesFromName(name, typeOptions)` shows up
   to 4 subtypes whose keywords match the name. A subtype's keywords are:
   - its full name, lowercased;
   - the name with `/` and `-` replaced by spaces;
   - the name with `/`, `-` and spaces removed;
   - each separate word of the name;
   - any extra words in `SUBTYPE_SYNONYMS` (for example `"tee"` for
     Short t-shirt, `"parka"` for Winter coat).

   Keywords of 2 characters or fewer, and stopwords (`and`, `the`, `or`,
   `a`, `an`, `of`), are dropped. A subtype matches if the typed name
   contains a keyword, or a keyword contains the typed name. Suggestions
   appear in `typeOptions` order, not ranked by how well they match.
2. **Category browser.** The user picks a category (`category` in
   `typeOptions`), then a subtype within it.

`handleSubtypeChange` sets **two** fields:

- `subtype`, the exact name (for example `"Buttondown shirt"`).
- `type`, the subtype's **role**: `top`, `bottom`, `onepiece` or `outer`.
  Outfit shapes and matching all use the role.

Nothing on page two is filled in yet.

**Validation for page one:** name, subtype and an image (a new file or an
existing `imageUrl`) are all required. Clicking Next with any missing
shows "Please enter a name, a type and an image."

### 1.3 Clicking Next: automatic fields

`handleNext` → `applyDetection(name, subtype)` in `useClothingDetection.jsx`.

**It only runs for a new item.** When editing, it returns immediately and
nothing is auto-filled (see 1.8).

**It only runs when the name or subtype has changed** since the last time
page two was filled. Going Back and then Next again without changing
anything leaves page two exactly as the user left it.
(`resetDetection()` clears this memory when "Add Another Item" is clicked.)

Tags are cleared first, then rebuilt from the sources below.

| Field | Comes from | Rule |
|---|---|---|
| `colors` | Name only | Every colour in `colorOptions` whose name appears anywhere in the lowercased item name. **Only replaced if the name changed.** If only the subtype changed, the user's colour picks are kept. |
| `styles` | Colours | `Patterned` if there are 2 or more colours, otherwise `Plain`. Recalculated every time the colours change (1.4). |
| `tags` | Name **plus** subtype | Tags whose name appears in the item name, plus the subtype's default `tags`, de-duplicated. |
| `type` | Subtype | Already set on page one. |

#### Colour detection details

Detection is a plain substring check (`lower.includes(color.name.toLowerCase())`),
so:

- `"Forest green jumper"` detects **both** `Forest Green` and `Green`, so it
  has 2 colours and becomes **Patterned**. The same happens for
  `Lime Green` / `Olive Green` + `Green`.
- A colour name inside another word is detected too. For example
  `"Tank top"` → `Tan`, `"Embroidered blouse"` → `Bright Red`, `"Golden …"` →
  `Gold`.
- Some other words count as a colour (`COLOR_NAME_ALIASES`): `"beige"` →
  `Cream`, `"lavender"` → `Lilac`, `"cobalt"`, `"royal blue"`,
  `"electric blue"` → `Bright Blue`, `"red"` → `Bright Red`,
  `"deep red"` → `Dark Red`, `"pink"`, `"light pink"`, `"pale pink"` →
  `Baby Pink`, `"hot pink"` → `Bright Pink`, `"yellow"` → `Bright Yellow`,
  and `"butter"`, `"pale yellow"` → `Butter Yellow`. Beige and Lavender were
  merged into those colours, and Red, Pink, Yellow and Deep Red were
  renamed, so they can't be picked any more. An alias inside a colour or a
  longer alias already found doesn't count, so `"Dark red dress"` is only
  `Dark Red` and `"Hot pink top"` is only `Bright Pink`.
- There is no plain "Red", "Pink" or "Yellow" either: `Bright Red`,
  `Dark Red` and `Burgundy`; `Baby Pink` and `Bright Pink` (plus `Fuchsia`);
  `Bright Yellow` and `Butter Yellow`.
- There is no plain "Blue". Only `Bright Blue`, `Dark Blue`,
  `Light Blue`, `Navy`, `Teal` and `Turquoise` exist, so `"Blue jeans"`
  detects no colour. The
  user has to pick one, because page two needs at least one colour.

The user can correct all of this on page two.

### 1.4 Page two: the user reviews

`modalTwo.jsx` shows everything filled in above, and the user can change any
of it:

- **Fabric.** One of `shared/fabrics.json`, or "Not sure" (`setFabric`, clothing only).
- **Colours.** A grid of the 33 `colorOptions`, grouped by colour rather than alphabetical (`toggleColor`).
- **Tags.** The 10 `tagOptions`: Work, Gym, Loungewear, Party, Date night,
  Formal, Beach, Outdoor, Dinner, Everyday.

There is no temperature on the form - items don't have one.

**Style is recalculated automatically.** An effect in `addUpdateClothes.jsx`
sets `styles` to `"Patterned"` when there are more than one colour and to
`"Plain"` otherwise, every time the colours change. (`toggleColor` also sets
a lowercase `"patterned"`, but the effect overwrites it straight away, so
the value saved is always `"Plain"` or `"Patterned"`.) There is no control
for style on the form.

**Validation for page two:** at least one colour. Fabric and tags are optional.

### 1.5 Saving

`handleSubmit` in `addUpdateClothes.jsx`:

1. **Image upload.** If a new image was chosen, it is uploaded straight
   from the browser to Cloudinary (`VITE_CLOUD_NAME`, unsigned preset
   `VITE_UPLOAD_PRESET`). This uses `fetch` so the app's auth header isn't
   sent to Cloudinary. The result supplies `imageUrl` (`secure_url`) and
   `cloudinaryId` (`public_id`).
2. **Payload.** The whole `formData` plus the new image fields. Any
   `min_temp`/`max_temp` left on an item saved before temperatures moved to
   matches is dropped.
3. **Request.**
   - New item: `POST /clothing` (plus `username`, which the schema ignores).
   - Edit: `PUT /clothing/:id`.
4. **Old image cleanup (edits only).** If the image was replaced, the
   server deletes the old one as part of `PUT /clothing/:id`
   (`deleteReplacedImage`, `server/services/imageService.js`).
5. **On failure.** If the save fails after the image was uploaded, the new
   image is deleted again via `POST /cloudinary/delete`, so Cloudinary
   doesn't keep orphans. That endpoint only deletes an image no clothing or
   footwear item uses, so it can't remove anyone's saved image.
6. **On success.** The modal shows "Item created"/"Item updated" and two
   buttons: **View New Matches** and (new items only) **Add Another Item**.

### 1.6 How an item is approved

There is no moderation or admin approval step. An item is accepted once it
gets through these checks, in order:

| # | Where | Check | On failure |
|---|---|---|---|
| 1 | Page one (client) | Name, subtype, image present | Message, can't continue |
| 2 | Page two (client) | ≥1 colour | Message, can't save |
| 3 | `authMiddleware` | Valid `Bearer` JWT; sets `req.user.userId` | 401 |
| 4 | `createItem` | `type` present | 400 "Missing type" |
| 5 | `createItem` | No existing item with the same `name` + `type` for this user | Returns the existing item (see Part 9) |
| 6 | Mongoose `Clothes` schema | `name`, `userId`, `colors`, `type`, `subtype` are required; `fabric` must be "" or one of `shared/fabrics.json`. Fields must cast (for example `tags` must be strings) | 500 with the validation message |

On edit (`updateItem`), checks 3 and 6 run (`runValidators: true`). There is
no duplicate check on edit.

The server **does not** check that `subtype` exists in the user's gender
list, or that `type` matches the subtype. It trusts the client. An item
whose subtype isn't in the user's matrix is saved, but it can never be
matched automatically (3.3).

Subtype names have changed over time (e.g. Demin jacket → Denim jacket,
Wideleg trousers → Wide leg trousers, men's Waistcoat is now a `top`,
Chinos is no longer a women's subtype). Items saved under an old name stop
being matched until they're updated - see the scripts in Part 11.

### 1.7 After saving: automatic matching starts

`createItem` saves the item, loads the user's whole wardrobe, and calls
`processMatches(item, allItems)` **without awaiting it**, passing the
promise to Vercel's `waitUntil` (`matchInBackground` in
`allControllers.js`) so the function stays alive until matching finishes,
up to the 300s `maxDuration` in `vercel.json`. It then responds right away
with the item plus `processing: true`. `updateItem` does the same after an
edit, but only when a matching field changed (see 1.8).

Clicking **View New Matches** opens `/matches?item=<id>` with
`state.processing = true`. `src/pages/Matches.jsx` then re-fetches
`/match/` every second, up to 8 times, until a match containing that item
appears. Then it shows the matches, filtered to that item.

### 1.8 Editing an existing item

- The form starts from the saved item.
- **Nothing is auto-filled.** `applyDetection` returns straight away, so
  renaming an item doesn't re-detect colours, and changing its subtype
  doesn't reset its tags. A subtype change still
  updates `type`.
- Style is still recalculated from the colours (1.4).
- If no field matching reads changed (`type`, `subtype`, `colors`,
  `fabric`, `tags`, `pattern`, `wearWithTights`) - e.g. only the
  name - nothing else happens.
- Otherwise `refreshMatchesForItem` (`server/services/matchRefreshService.js`)
  runs before the response:
  - **Protected** outfits are never deleted or re-scored
    (`server/services/matchProtection.js`): favourites, user-made, worn
    (`lastWornDate` set or `timesWorn > 0`), or changed by hand
    (`userEdited` - set by a real change on the outfit's edit page, too
    hot / too cold, or "not with tights" for that outfit). This holds for
    all of the app's automatic rematching; the scripts in Part 11 are
    separate.
  - **Rematch** - a change to `type`, `subtype`, `colors`, `tags`,
    `pattern`, `fabric` or a shape field (`length`, `rise`, `offShoulder`,
    `sleeves` - 3.13) (`REMATCH_ITEM_FIELDS`): every unprotected outfit
    with the item is deleted, valid or not, so the search below builds
    them all again with new scores.
  - **Re-check** - any other change (the tights answer): each
    outfit is re-checked against the search's rules (shape, compatibility,
    layering, colour, pattern, shared tag), and the unprotected ones
    that no longer pass are deleted.
  - Deleting lowers no pair scores and takes the outfit's Today entries
    with it.
  - Every kept outfit has only the fields fed by the changed item fields
    rewritten (`ITEM_FIELD_TO_OUTFIT_FIELDS`: fabric → the season flags,
    colours → colours and season flags, tags → tags, subtype → temperature
    range and season flags, type → temperature range, role counts and
    season flags). Manual edits to the
    outfit's other fields survive. Score, rejections and wear history are
    never changed.
- Then `processMatches` runs again for the item in the background and adds
  outfits that don't exist yet (so a protected outfit isn't duplicated).
  It has the usual limits (4.5), so it may not find exactly the outfits
  that were deleted.

---

## Part 2 - The user's preferences

Files: `src/components/styleQuiz/StyleQuizForm.jsx`,
`core/constants/styleQuizOptions.js`, `core/hooks/useStyleQuiz.js`,
`src/components/preferences/stylePreferences.jsx`,
`server/models/AllModels.js` (`Preferences`),
`updatePreferences` in `server/controllers/allControllers.js`.

### 2.1 The style quiz

After logging in, `App.jsx` (`checkNeedsStyleQuiz`) fetches `/preferences`.
If any of `gender`, `colour`, `pattern` or `temperature` is missing, or no
preferences exist yet (404), `StyleQuizGate` redirects every gated page to
`/style-quiz`.

The quiz has six steps. (Until 2026-11-28 women and unisex were also asked
"Do you like to layer tops?" - now fixed rules, 2.6.)
Every step has Back / Next (the first has only Next, centred), and Log out
sits at the bottom of every page:

1. **"How do you prefer to dress?"**: More feminine → `woman`, More unisex →
   `unisex`, More masculine → `man`. Saved as `gender`. Changing it
   drops the smart-and-casual answer.
2. **"Do you generally feel too cold or too hot?"**: a 1-5 scale, "I'm
   always too cold" to "I'm always too hot", "Neutral" in the middle
   (starts at 3). Saved as `temperature`; it shifts outfit temperature
   ranges by +1 … −1 (temperature-ranges.md 1.5).
3. **"How do you like to dress?"**: the style grid (`StyleGrid.jsx`), 5 × 5
   squares - pattern across ("Plain" to "Lots"), colour down ("Neutrals"
   to "Bold"). One tap picks both, saved as `colour` and `pattern`
   (1-5 each, 2.2). A message above the grid says what the square means
   (`STYLE_GRID_MESSAGES`, 25 of them, in `core/constants/styleQuizOptions.js`);
   its box keeps the same height, so the grid never moves. Nothing is
   picked at first and Next waits for a square; a retake starts on the
   saved one.
4. **"How much do you like mixing smart and casual?"** (everyone, since
   2026-11-26): a 1-5 scale, "Keep it matched" to "Love high-low"
   (starts at 3). Saved as `formalityMixing` - the high-low rules and
   which occasions count (3.14).
5. **"Do you have a regular schedule to dress for?"** (mobile
   `WeeklyStep.jsx` / `WeekTagList.jsx`, web `WeeklyTagStep.jsx`): the
   days down the side, each with a tag box that opens every tag; a "Set
   weekdays the same" switch copies Monday to Tuesday-Friday
   (`useSameWeekdays`). Every day is optional, and only the days picked
   are saved, so retaking the quiz never clears a day set on the Weekly
   Preferences page (which uses the same list on mobile). Skip saves no
   days. Saved as `monday` … `sunday`.
6. Trends (1-5, optional), whose Finish saves the whole quiz. (The
   "How much does the season affect what you wear?" question was removed
   on 2026-12-06, with its Today points.)

### 2.2 Colour and pattern levels

Both are picked on the style grid (2.1). Until November 2026 they came from
a majority vote over style pictures (the pictures are still in
`core/assets/styles`, unused), then briefly from two sliders.

- **colour**: 1 (mostly neutrals) to 5 (lots of bold colour). It picks
  the palettes and colour scores (3.6, 3.10). Values saved before 1-5
  (min / mid / max) read as 2 / 3 / 5 (`resolveColourLevel`, server and
  core).
- **pattern**: 1 (mostly plain) to 5 (lots). It picks the pattern rules
  (3.7) and the pattern echo (3.10). Values saved before 1-5 read as
  min 1, mid 3, max 5 (`resolvePatternLevel`, server and core).

`PUT /preferences` is sent with `{ gender, colour, pattern, formalityMixing,
temperature }`, plus `trends` if answered and
any weekly days picked.

### 2.3 Changing preferences later

**Mobile:** Style Preferences (`account/style.jsx`) is a **retake of the
quiz** - the same screens (`StyleQuizSteps.jsx`) minus the weekly step
(days only change on Weekly Preferences). It starts from the saved
answers (`useStyleQuiz({ retake: true, saved })`) and every step has a
Skip that keeps the saved answer, so Skip and Next do the same on the
steps that start filled in (the colour and pattern sliders start on the
saved levels). Nothing is saved until
Finish. Leaving before then asks first,
and finishing with a new gender warns that every outfit is rebuilt and
the learned pairings reset. What the save then does to the outfits: 2.7.

**Web:** the web app no longer has a Style Preferences page.

In `updatePreferences`, if the **gender actually changes**, all of the
user's personal score adjustments are deleted (`wipeUserScores`). Scoring
falls back to the new gender's matrix. Changing colour, pattern,
temperature or the weekday tags never wipes them.

Saving can rebuild existing outfits - see 2.7. The rules are on the
server, so they apply to every save (signup quiz, retake, web page); the
mobile app carries the rebuild out.

### 2.4 What each preference does

| Preference | Values | Used for | Where |
|---|---|---|---|
| `gender` | man / woman / unisex | Which subtype list the add form shows. Which matrix is used. Which layering lists are used. | `typeOptions.jsx`, `getBaselineMatrix`, `getLayeringRules` |
| `colour` | 1-5 | Which palettes are used, the colour caps, the bright-piece rule and the colour score (3.6, 3.10) | `getColorRules`, `colourLevelService.js` |
| `pattern` | 1-5 | The pattern rules (3.7) and the pattern echo (3.10). Missing → 3. | `patternLevelService.js` |
| `formalityMixing` | 1-5 | Which high-low mixes automatic outfits may use, never-rules aside, and from 3 whether "possible" occasions count (3.14). Missing → 3. | `highLowService.js`, `helpers.js` |
| `temperature` | cold / normal / hot | Shifts every new match's temperature range ±2° | `temperature-ranges.md` |
| `monday` … `sunday` | a tag name | That day's tag is used to put matching outfits first on the Today page | `server/services/todayRankingService.js` |

### 2.5 Defaults when something is missing

`getUserMatchingPreferences` (`server/services/matchScoreService.js`) is
the single place the server reads these:

- gender missing → `unisex`
- colour missing or unknown → level 3 (`DEFAULT_COLOUR_LEVEL`); an old
  min / mid / max reads as 2 / 3 / 5
- pattern missing or unknown → level 3 (`DEFAULT_PATTERN_LEVEL`); an old
  min / mid / max reads as 1 / 3 / 5
- temperature missing → treated as 3 (neutral, no shift)
- formalityMixing missing or unknown → level 3 (`DEFAULT_FORMALITY_MIXING`)

`getBaselineMatrix(gender)` falls back to the **unisex** matrix for an
unknown gender.

### 2.6 Top layering rules (woman and unisex)

Until 2026-11-28 the quiz asked women and unisex "Do you like to layer
tops?" and moved the pairs' scores by the answer (MatchScore's old
`quizAdjustment`). It's now the same fixed rules for everyone, with no
bonus - set in the woman and unisex matrices (`null` = never), plus one
proportion rule. Men are untouched. The pictures are kept, unused, in
`core/assets/pairing`.

| Layering | Rule |
|---|---|
| Shirts over tops | Woman: Buttondown, Denim, Oversized shirt (unisex also Corduroy shirt, Short-sleeve buttondown) over Vest, Croptop, Short t-shirt - allowed at their matrix score. Croptop × Denim shirt never. Linen shirt × Short t-shirt 60 (× Vest / Croptop unchanged). |
| Turtleneck under a shirt | Only Long turtleneck under Buttondown shirt. Short turtleneck under any shirt or blouse, and Long turtleneck under any other shirt or blouse, never. |
| Shirts with dresses | Every shirt (Linen included) × every dress never. |
| Corset top (December 2026) | Layered only over a Buttondown shirt (85) or a Long-sleeve t-shirt (82); every other top never, and nothing under a dress. Fine on its own too. It has no layer rank (`TOP_LAYER_RANK`), so the "layer underneath is longer" rule never stops the tucked-in shirt under it. A dressy top for the high-low rules (`DRESSY_TOPS`: + jeans is W8, never with leggings or joggers). |
| Tops under dresses | Only these, and only when the dress is **sleeveless** (3.13, `UNDER_DRESS_TOPS`): Long turtleneck, Long-sleeve t-shirt → Work, Winter, Casual dress; Short t-shirt → Winter, Casual dress, Summer, Strappy summer dress (70); Thin turtleneck jumper → Winter dress. Short turtleneck and 3/4 sleeve top go under no dress. |

### 2.7 What a preference change rebuilds

Files: `server/services/preferenceChangeService.js` (the plan),
`outfitRebuildService.js` (the rebuild), `outfitTemperatureRefreshService.js`,
`mobile/src/outfitRebuild/OutfitRebuildProvider.jsx`,
`core/outfitRebuild/runOutfitRebuild.js`.

Every preference is compared **as matching reads it**, so a different
answer that resolves the same (other pictures giving the same levels, an
empty answer and the default) changes nothing:

| Changed | What happens |
|---|---|
| Gender (alone or with anything) | Every outfit rebuilt; learned pair scores wiped (2.3) |
| Colour level | Every outfit rebuilt |
| Mixing smart and casual (`formalityMixing`) | Every outfit rebuilt (the high-low rules and the occasions that count both change) |
| Pattern level | Only outfits with a patterned item; the patterned items are matched again |
| Temperature | Nothing rebuilt - every unprotected outfit's range and season flags worked out again in place |
| Trends | No outfit changes - Today's ranking only |
| Nothing, or all skipped | Nothing |

A partial rebuild covering at least `FULL_REBUILD_SHARE` (80%) of the
wardrobe is done as a full one. Protected outfits (`matchProtection.js`)
are never touched. After any change Today reads, today's list is built
again (keeping today's hidden outfits and picked tag).

**How the rebuild runs.** A full rebuild takes ~2 minutes for ~100 items,
longer than a request may run (Vercel, 300 s), so `PUT /preferences` only
records it (`Preferences.outfitRebuild`) and answers at once. The app
then calls `POST /preferences/rebuild` again and again: each call matches
items for ~40 s and ticks each one off. **Build first, then swap:** new
outfits go into `PendingMatch` (Match's schema in its own collection, so
nothing reads them); the old outfits and Today keep working. After the
last item, one step deletes the old unprotected in-scope outfits saved
before the rebuild started (with their Today entries), moves the new ones
into Match (duplicates of protected ones skipped; any with a deleted item
dropped) and builds today's list again from the weather the app sends.
An interrupted rebuild loses nothing - the app picks it up when it next
opens or comes to the front (`GET /preferences/rebuild`), and a repeated
swap is harmless. Only one runs at a time: a change that needs one while
one is running gets 409. Today, Wardrobe and Outfits show "Updating your
outfits…" meanwhile.

---

## Part 3 - The building blocks of matching

Matching has two separate parts:

- **Compatibility** (3.1-3.5): can these items ever be in the same
  automatic outfit? Fixed - never changed by user behaviour.
- **Score** (3.6, Part 6): how good is the outfit? Starts from the matrix
  and learns from the user.

### 3.1 Role rules

`server/constants/compatibilityRules.js`. Every pair of items is first
checked by role:

| Role pair | Rule |
|---|---|
| bottom + bottom, onepiece + onepiece, bottom + onepiece | **never** |
| top + bottom, top + outer, bottom + outer, onepiece + outer | **always** |
| top + top, outer + outer, top + onepiece | **decided per pair** by the matrix |

On top of that, **the same subtype twice never matches** (two puffer
coats, two short t-shirts).

### 3.2 The three matrices

`server/constants/matchScoreBaseline.js` loads one matrix per gender from
`server/constants/matrices/`:

| Gender | File | Subtypes |
|---|---|---|
| woman | `woman.js` | 100 |
| unisex | `unisex.js` | 107 |
| man | `man.js` | 57 |

Each matrix is a symmetric grid. `scores[i][j]` is either:

- a **score from 0 to 100**: the pair is compatible, and this is its
  baseline score; or
- **`null`**: the pair can never be matched.

`0` is a valid (poor) score, not "never". The subtype order must match
`shared/subtypesByGender.json`, which lists each gender's subtypes by role
(tops, bottoms, onepieces, outers).

**On server start** every matrix is checked, and the server refuses to
start if:

- the subtype order is wrong;
- the grid isn't symmetric;
- a subtype paired with itself isn't `null`;
- a "never" role pair has a score;
- an "always" role pair is `null`;
- a score isn't a whole number from 0 to 100.

So for the "always" pairs the matrix only says *how good* the match is.
For the "decided" pairs (top+top, outer+outer, top+onepiece), `null` is
where "these can't be worn together" is recorded.

The baseline scores were written from a classic-styling point of view
(matching formality and warmth, balancing a loose piece with a fitted one,
avoiding double denim/leather), with hand-set scores for classic pairings
like Buttondown shirt + Tailored trousers (96) or Leather jacket + Skinny
jeans (94). They're meant to be hand-edited.

### 3.3 Compatibility check

`isCompatible` (`server/services/matrixService.js`), in order:

1. same subtype → no
2. role pair is "never" → no
3. the matrix has a score (not `null`) → yes

It reads **only** the baseline matrix - never personal adjustments - so
nothing the user does can make a pair of subtypes match or stop matching.
A subtype not in the user's gender matrix is never compatible.

**Mismatched items.** Separately, two specific clothing items the user
marked as a mismatch on the Today page (7.3) are never put in the same
automatic outfit: `areMismatched` (`server/services/mismatchRules.js`)
is checked next to `isCompatible` in the search (`pairsWithAll`) and in
`validateOutfit`. It reads each item's `mismatchedWith` list. Outfits the
user builds never check it.

### 3.4 Outfit shapes

`server/constants/outfitShapes.js` lists the only structures an automatic
outfit can have:

| Shape | top | bottom | onepiece | outer |
|---|---|---|---|---|
| 1 | 0 | 0 | 1 | 0 |
| 2 | 0 | 0 | 1 | 1 |
| 3 | 0 | 0 | 1 | 2 |
| 4 | 1 | 1 | 0 | 0 |
| 5 | 1 | 1 | 0 | 1 |
| 6 | 2 | 1 | 0 | 0 |
| 7 | 2 | 1 | 0 | 1 |
| 8 | 1 | 1 | 0 | 2 |
| 9 | 2 | 1 | 0 | 2 |
| 10 | 1 | 0 | 1 | 0 |
| 11 | 1 | 0 | 1 | 1 |

Tops and outers can appear twice, so they are the **layerable roles**.
Bottoms and onepieces appear at most once.

### 3.5 Single-item rules

`server/constants/requiresLayering.js`. Fixed rules that personal scores
can't change:

| Rule | man | woman | unisex |
|---|---|---|---|
| `REQUIRES_LAYERING`: a top that can never be the only top (only in 2-top shapes) | Warm cardigan, Waistcoat | Warm cardigan | Warm cardigan |
| `REQUIRES_TOP`: a onepiece that must be worn with a top (only in shapes 10/11) | Overalls | Overalls | Overalls |

### 3.6 Colour rules

`shared/colorPalettes.json` (read by `server/utils/colorPalettes.js` and,
in the browser and app, `core/utils/colourPalettes.js`) holds one list of
palettes. Each is `{ id, tier, mark, levels, colours, seasons }`:

- `id`: stable name.
- `tier`: `classic`, `common` or `bold` - only affects the score (3.10).
- `mark`: `neutral` (only `quietColours`), `colour` or `bright` (has a
  `brightColours` colour). Set by hand. Decides the colour cap and the
  colour-count score (below, 3.10).
- `levels`: which colour levels (1-5) use it.
- `colours`: names from `colorOptions`.

`quietColours`: White, Cream, Grey, Black, Silver, Gold, Copper, Navy,
Dark Blue, Light Blue, Olive Green, Camel, Tan, Brown (Light Blue and Dark
Blue count as denim, Olive as khaki). `brightColours`: Fuchsia, Lime
Green, Orange, Bright Yellow, Turquoise, Bright Blue, Bright Pink, Bright
Red.

Max distinct colours in an outfit, by the mark of the palette it's judged
by (`maxColors`):

| Level | Palettes | 2-colour pairs allowed | neutral | colour | bright |
|---|---|---|---|---|---|
| 1 | 74 | 171 | 4 | 3 | 3 |
| 2 | 105 | 212 | 5 | 4 | 3 |
| 3 | 132 | 278 | 6 | 5 | 4 |
| 4 | 160 | 304 | 7 | 6 | 6 |
| 5 | 146 | 330 | no cap | no cap | no cap |

The colour check (`colourFit` in `server/services/colourLevelService.js`,
used by `passesColorCheck` and the colour score), in order:

1. **A single piece** (a one-piece on its own) always passes.
2. **Bright pieces**: every bright colour on every piece counts - a
   turquoise top with turquoise trousers is 2, and so is one piece printed
   in two brights. At levels 1-2 two or more rejects the outfit, so a
   bright colour always comes with something muted. From level 3 it's a
   score change (3.10).
3. **Black and White on their own** always pass, at every level.
4. **All of the outfit's colours together must fit inside one of its
   level's palettes.** The calmest mark among the palettes they fit
   (neutral, then colour, then bright) is the one it's judged by: its cap
   must not be passed, and it picks the colour-count score. So four quiet
   colours pass at level 1 through a neutral palette, but swap one for
   Turquoise and only the bright palettes fit, where the cap is 3.

5. **Blue jeans never block** (`server/services/jeansRule.js`, numbers in
   `server/constants/jeansRules.js`, December 2026). If the outfit fails
   steps 2-4 only because of its blue jeans (they put it in no palette, or
   over the cap), it is judged on its other pieces instead, which must
   still pass, and marked `jeansMisfit`. That caps the whole score at
   **70** (3.10). Jeans that fit a palette count like any other colour.

**Blue jeans** are a **bottom** that is denim: fabric `Denim` (jeans,
denim skirts, denim shorts) or any jeans subtype (`JEANS_SUBTYPES`, every
bottom named "... jeans", whatever its fabric). Their colours must all be
`Light Blue`, `Dark Blue` or `Navy` (a mix is fine), and their pattern
Plain or Simple (a two-tone wash). Black or coloured jeans, patterned or
embroidered denim, denim jackets and denim shirts are ordinary pieces.
The rule exists because jeans go with nearly any top: a wardrobe of only
jeans still gets outfits, while outfits where the blue really fits rank
first.

This is pass/fail; the tiers only rank outfits that pass. A palette can
be bigger than its level's cap. The cap limits how many of its colours one
outfit uses, not the size of the palette.

**Every colour is in some palette at every level**, so anything in a
wardrobe can pair with something (the server checks this on start).
Colours that aren't part of level 1's normal set (pastels, mid colours,
brights) come in at levels 1-2 through small **accent palettes**
(`*-accent`, tier common): the colour with two neutrals, e.g. Turquoise +
Navy + White. At level 1 Light Blue never sits next to Burgundy, and
Bright Red only in Black/Red/White/Grey and Navy/Red/White. **Black with
Navy** (and nothing else) is allowed at levels 1 and 2 only - the one
palette that doesn't carry on to the next level (`black-navy`).

The levels otherwise only grow: every palette at one level fits inside
some palette at the next. No palette has
all its colours inside another palette that's used at all of its levels,
whatever the tiers - one like that is deleted. The classic combinations
(Burgundy + Cream/Tan + Grey, Burgundy + Black + Grey,
Black + Bright Red + White + Grey, Brown + Tan + Olive Green + Cream)
are `classic` palettes at every level, and the colour palettes were
reviewed in October 2026 so the neutrals (Black, Grey, Navy, Cream,
Camel, Tan, Brown, Light Blue) pair with most colours. Several palettes
come as near-twins that differ by one or two colours, e.g. the Dark Red
and Burgundy versions of the autumn palettes.

Navy and Dark Blue look different (Navy is a blue-black). Dark Red and
Burgundy are two separate dark reds, each with its own palettes. Burgundy
covers every brown- or purple-leaning dark red (wine, plum, maroon,
oxblood) - Maroon was merged into it in November 2026.

Bright Blue has its own palettes: with White, Navy and Light Blue, and
with Grey and Black, at every level; with Turquoise/Teal at mid and max;
and bold contrasts (Orange, Bright Yellow, Bright Red, Fuchsia) at max
only.

Bright Yellow and Bright Pink are bright colours; Butter Yellow and Baby
Pink are soft ones that pair almost like neutrals (Navy, Grey, Camel,
Light Blue, Lilac).

Copper (a warm metallic, not a bright colour) has its own palettes too:
with Cream/Brown/Camel (classic), Olive Green/Cream/Tan and
Black/Burgundy/Cream at every level; with Navy/Cream/White (classic),
Peach/Baby Pink/Cream and Teal/Cream/Brown (bold) at mid and max; and Forest Green/Burgundy/Gold and
Turquoise/White/Navy (bold) at max only.

The server refuses to start if a palette has a duplicate id, an unknown
tier, mark or level, or no colours, if a cap is missing, or if a colour is
missing at some level (`checkPalettes`). The tests also check every colour
is in `colorOptions`, the levels only grow, and the marks match the
colours.

Colours don't need to be close to each other. They just need to appear
together in some palette. For example, Bright Red + Orange isn't allowed at
levels 1-2, but is from level 3. Black + Navy is only allowed at levels
1-2, on their own.

The palettes were reworked in November 2026 (levels 1-5) from two men's
test batches: the Brown + Grey, Olive + Brown + Grey, Black + denim + Grey,
Baby Pink + Brown/denim and Green + Brown/Olive/denim palettes came from
outfits marked "should pass" there.

### 3.7 The pattern rules

`server/services/patternLevelService.js`, numbers and lists in
`server/constants/patternRules.js`. A piece is patterned when its
`pattern` isn't Plain. Pass/fail only, by the user's `pattern` level
(1-5). Reworked 2026-11-26 (one pattern up to level 3, colourways, close
shades, Simple as a pattern, quiet patterns, split neutral families).

**The patterns** (`shared/patterns.json`, 24 plus Plain, each with a
kind, family and size in `PATTERN_META`):

| Kind | Patterns | Size |
|---|---|---|
| Texture (not really a pattern) | Lace/broderie, Embroidered, Graphic/slogan | – |
| Simple (server only) | Simple | – |
| Classic | Pin stripe, Small dot, Check, Houndstooth | small |
| | Bold stripe, Bold dot, Plaid, Argyle | large |
| Bold | Small floral | small |
| | Bold floral, Leopard, Tiger, Zebra, Cow, Giraffe, Fawn, Snake, Folk print, Geometric, Camo, Tie dye | large |

Names from before November 2026 read as the closest new one
(`LEGACY_PATTERNS`: Stripe → Bold stripe, Check/plaid → Check, Animal
print → Leopard...).

**Simple** (`SIMPLE`): a clothing piece with 2+ colours that Gemini (or
the person) called Plain - usually a contrast trim, collar or buttons. The
server sets it when an item is added or its colours / pattern are edited,
before it's matched (`savedPattern`, from `createItem` / `updateItem`); a
Simple piece left with one colour goes back to Plain. It isn't in
`shared/patterns.json`, so Gemini is never offered it and the item form's
picker doesn't list it (`STORED_PATTERNS` is what the model accepts). It
**counts as a pattern**, but its trim never limits the other pieces'
colours, and it counts as plain for the pattern echo. At levels 2-3
(`SIMPLE_AS_PLAIN_LEVELS`) a Simple piece whose **main colour** fits every
real pattern in the outfit counts as plain - only its main colour is then
checked - unless it's just black and white.

**Quiet patterns** (`QUIET_PATTERNS`): Pin stripe and Small dot with **2
colours at most**. Their colour limit is one step looser, and they never
trigger the black / white / grey rule.

**Which two patterns can go together** (`pairMinLevel`, the lowest level):

| Pair | From level |
|---|---|
| Lace, embroidery or a slogan + anything (Simple too) | 2 |
| Simple + Simple (they must share a colour) | 3 |
| Simple + a real pattern | 4 |
| Two classics (dots with check/plaid of the same size: 5) | 4 |
| Bold + small classic | 4 |
| Bold + large classic, bold + bold | 5 |
| The same real pattern twice | never |

**Per level:**

| Level | Patterned pieces | Other pieces' colours (per real 2+ colour pattern) | Between two patterns |
|---|---|---|---|
| 1 | 1 of any kind | colourway (3+ colour pattern: its own colours only) | – |
| 2 | 1 pattern or Simple + 1 lace/embroidery/slogan | colourway | – |
| 3 | as 2, or 2 Simple pieces | colour families | Simple pair shares a colour |
| 4 | 2 patterns | no limit | share a colour; no two busy |
| 5 | 2 patterns + 1 lace/embroidery/slogan | no limit | no two busy |

Quiet patterns: colourway with close shades at 1, families at 2, no limit
from 3.

- **Colourway** (levels 1-2, `colourwayOf`): the pattern's own colours,
  their **close shades** (`CLOSE_SHADES` - Brown ↔ Camel, Tan; Cream → Tan,
  White; Navy ↔ Dark Blue...; one way, Black and White have none), and any
  colour family that holds **every** colour in the pattern - the neutral
  families never count for this. Navy + light blue stripes let in other
  blues; pink + white stripes let in only pink, fuchsia and white.
- **Black / white / grey patterns** (levels 1-2): a pattern in only black,
  white and grey (2+ of them, any mix) keeps the **whole outfit** to black,
  white and grey - quiet patterns, lace, embroidery and slogans aside.
- **Colour families** (level 3): every colour in the families of the
  pattern's colours (`patternColourFamilies` in `shared/colorPalettes.json`
  - Light neutrals (White, Cream, Grey, Silver), Dark neutrals (Black,
  Grey, Navy, Brown, Burgundy, Forest Green), Earth and warm neutrals,
  Light warm neutrals, Greens, Blues, Aquas, Reds, Hot pinks and purples,
  Pastels, Warm yellows and oranges, Rust, Metallics). So black comes in
  with brown or navy, but not with pale colours.
- **Blue jeans** (3.6) count as **plain**, even when saved as Simple. A
  black / white / grey pattern gives them a **free pass** at every level.
  Next to any other pattern their blue is always allowed, but if it isn't
  in the colours that pattern allows (colourway, close shades or
  families), the outfit is a misfit and its whole score is capped at 70
  (`jeansPatternMisfit`). This replaced the old "Light and Dark Blue are
  fine on any denim piece" free pass (December 2026), so denim jackets and
  shirts no longer get one. Untagged outers (coats) are left out; a one-colour pattern, Simple, lace, embroidery and
  slogans set no limit (a real pattern still checks their colours).
- **Share a colour** (level 4, `sharesColour`): one exact colour or close
  shade in both patterns, looked at both ways round.
- **No two busy patterns** (levels 4-5): two real patterns with 3+ colours
  each never go together.

Every rule gets stricter as pieces are added - except that a Simple piece
can count as plain once a real pattern it fits is added, so the search can
miss a rare outfit (it never makes a wrong one).

Batches 11 / 12 at colour 3, pattern levels 1-5: 83 / 90 / 118 / 191 / 194
and 27 / 37 / 63 / 85 / 94 outfits.

### 3.8 Season and tag rules

**Seasons never reject an outfit** (since November 2026). Items have no
seasons of their own - clothing has a `fabric` (`shared/fabrics.json`,
"" until known), and fabrics and colour palettes (`shared/colorPalettes.json`
`seasons`) belong to seasons, or none (any time). The saved outfit's four
season flags are worked out in `describeOutfit` by `outfitSeasonFlags`
(`server/services/seasonalityService.js`, numbers in
`server/constants/seasonality.js`). An outfit is in a season unless:

- an item's fabric belongs only to other seasons (linen isn't autumn or
  winter; velvet isn't spring or summer), or a season-named type does
  ("Winter dress", "Winter mini skirt", "Strappy summer dress", "Summer
  dress" - `SEASON_NAMED_SUBTYPES`, flags only);
- its colours only fit palettes of other seasons (a neutral palette, or
  none, never rules a season out);
- its temperature range misses the season's band
  (`SEASON_TEMPERATURE_BANDS`: winter 12° or below, spring and autumn
  8–20°, summer 18° or above).

The flags are only for the Outfits page season buttons and filter. They're
refreshed when an item's fabric, colours, type or subtype changes
(`matchRefreshService.js`). Today doesn't use seasons at all (7.1).

All items must share **at least one** tag (`hasSharedTag` in
`server/services/helpers.js`). An item with no tags shares nothing, so it
never matches automatically. The saved outfit gets exactly the tags every
item has (`computeMatchTags`). For example, `Work, Everyday` + `Everyday`
matches with tags `Everyday`, while `Work` + `Party` doesn't match.

Since 2026-11-26 the photo analysis grades each occasion **typical**
(the item's `tags`), **possible** (`possibleTags`) or no. At
`formalityMixing` 3+ (`POSSIBLE_TAGS_FROM`) an item's possible occasions
count as well as its typical ones. An outfit with a high-low combination
the person's level unlocks also gets that combination's occasions, even
when its pieces share none (3.14).

Outers only count if their subtype is in `TAGGED_OUTERS`
(`server/constants/outerTags.js`: blazers, shacket, fleece, denim and
leather jacket, poncho). These count exactly like a top. Every other outer
(`UNTAGGED_OUTERS`, coats and most jackets) goes over whatever is
underneath, so its tags are ignored. To switch a subtype, move it to the
other list and run `rematchAll.js`.

### 3.9 Temperature rule

`computePresetTemperatureRange` (`server/services/presetTemperatureService.js`)
works out every match's range from its **subtypes** - clothing items have no
range of their own. Temperature **never rejects** an outfit. Full details in
`temperature-ranges.md`.

### 3.10 Outfit scores

`server/services/outfitScoreService.js`, numbers in
`server/constants/scoring.js`. Every match has a whole-number `score` from
0 to 100, **set when the match is created** (and afterwards only changed by
claiming it, 5.3, rejecting it on the Today page, 7.2, or favouriting /
unfavouriting one of its items, 3.11):

| Match | Score |
|---|---|
| Automatic, 2+ items | **45% × pair blend + 45% × colour score + 10% × texture score**, rounded, capped at **90** (`MAX_AUTO_SCORE`) so automatic outfits always rank below user-made ones. Only saved if the pair blend is at least 60 (`MIN_TYPE_SCORE`) and the colour score **and the final score** are at least 65 (`MIN_AUTO_SCORE`, 4.5) |
| Automatic with blue jeans that don't fit its colours (3.6, 3.7) | as above, but **capped at 70** (`JEANS_MISFIT_SCORE_CAP`, `jeansScoreCap`). Still dropped under 65. Favouriting or claiming it set the score as usual, and Today's favourite-item / colour points can lift it above 70 |
| Automatic, single item (a onepiece alone) | **85** (no colour score, never dropped) |
| User-built, or a claimed automatic match (5.3) | **95** |

The texture score can pull an outfit with one fabric throughout below 65,
so the final score is checked too - every saved automatic outfit scores at
least 65.

#### Pair blend

A **pair score** is the matrix baseline plus the user's personal
adjustment (Part 6), plus the **proportion changes** for those two pieces
(3.13), kept between 0 and 100.

**Pair blend** = 70% × average pair score + 30% × lowest pair score - unless
**any pair is below 50** (`MIN_PAIR_SCORE`), in which case the pair blend
*is* that pair's score, so the outfit always fails. Without that, one bad
pair gets diluted: pairs of 90, 90 and 45 would blend to 66 and pass. The
search drops such an outfit the moment the bad pair appears (4.4).

#### Texture score

`server/services/textureScoreService.js`, lists in
`server/constants/proportions.js`. From every piece's fabric (outerwear
included, footwear not): **95** with a great pair (wool or knit with denim,
suede with cotton, leather with knitwear, linen with heavier cotton,
corduroy with smoother fabrics), **75** for fabrics that look different,
**55** for fabrics that look alike (cotton + jersey...), **20** for one
fabric throughout, **70** when fewer than two pieces have a fabric. A
single piece has none.

#### Colour score

`computeColourScore` (the parts come from `colourFit`,
`server/services/colourLevelService.js`, 3.6). A colour on several items
counts once, except for the bright pieces.

**colour score = (colour-count score + palette tier score) / 2
+ bright-colour adjustment + pattern echo adjustment**, kept between 0
and 100. **Black and White on their own** get 85 + the pattern echo at
every level instead (`BLACK_WHITE_SCORE`).

**Colour-count score** (`COLOUR_COUNT_SCORES`) - the outfit's number of
distinct colours, by the mark of the palette it's judged by (3.6) and the
colour level:

| Colours | neutral 1 | 2 | 3 | 4 | 5 | colour 1 | 2 | 3 | 4 | 5 | bright 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 70 | 65 | 60 | 45 | 20 | 70 | 65 | 65 | 45 | 20 | 60 | 60 | 60 | 55 | 50 |
| 2 | 75 | 72 | 68 | 58 | 35 | 70 | 70 | 65 | 60 | 40 | 68 | 70 | 70 | 72 | 75 |
| 3 | 75 | 75 | 72 | 65 | 50 | 65 | 70 | 70 | 70 | 65 | 65 | 68 | 72 | 75 | 78 |
| 4 | 70 | 72 | 72 | 68 | 62 | - | 65 | 70 | 70 | 70 | - | - | 65 | 72 | 75 |
| 5 | - | 65 | 68 | 68 | 66 | - | - | 60 | 65 | 70 | - | - | - | 68 | 72 |
| 6 | - | - | 62 | 66 | 66 | - | - | - | 60 | 60 | - | - | - | 62 | 68 |
| 7+ | - | - | - | 64 | 66 | - | - | - | - | 60 | - | - | - | - | 65 |

`-` is over that cap (3.6), so it never reaches scoring. Quiet outfits
score well at the low levels and poorly at 5; bright ones the other way
round, and at 4-5 two or three bright colours score best (a clash like
Fuchsia + Bright Yellow isn't marked down for being only two colours).

**Palette tier score** (`PALETTE_TIER_SCORES`) - the best tier among the
palettes of that mark the outfit fits. Level 1 is pushed to classic
combinations, level 5 to bold ones:

| Tier | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| classic | 95 | 90 | 80 | 70 | 65 |
| common | 70 | 75 | 85 | 85 | 75 |
| bold | 25 | 45 | 65 | 80 | 90 |

**Bright-colour adjustment** (`BRIGHT_COLOUR_ADJUSTMENTS`), by the number
of **bright pieces**: every `brightColours` colour (Bright Red included)
on every piece counts, so two turquoise pieces are 2:

| Bright pieces | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| 0 | 0 | 0 | 0 | 0 | 0 |
| 1 | 0 | 0 | +3 | +3 | 0 |
| 2 | rejected | rejected | −15 | 0 | 0 |
| 3+ | rejected | rejected | −15 | −10 | 0 |

"Rejected" is part of the colour check (3.6), not a score.

Examples. Navy + Cream + Orange (a bright palette, common) at level 3:
(72 + 85) / 2 + 3 = 81.5. A turquoise top with turquoise trousers and a
navy jumper: rejected at 1-2, (70 + 85) / 2 − 15 = 62.5 at 3 (dropped),
fine at 4 and 5. White + Cream + Tan + Camel at level 1 (neutral,
classic): (70 + 95) / 2 = 82.5.

**Pattern echo adjustment** (`PATTERN_ECHO_ADJUSTMENTS`,
`computePatternEchoAdjustment` in `patternLevelService.js`). Only for an
outfit with a patterned piece. Counts the distinct colours the plain pieces
add that aren't in any patterned piece (a Simple piece counts as plain
here; blue jeans are left out altogether) - plain pieces that only echo the
pattern are rewarded, new colours are penalised. By the user's `pattern`
level:

| New colours | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| 0 | +6 | +5 | +4 | +3 | +2 |
| 1 | 0 | 0 | 0 | −1 | −1 |
| 2+ | 0 | 0 | 0 | −4 | −3 |

At levels 1-3 (`ECHO_BONUS_ONLY_LEVELS`) the pattern rules already keep the
plain pieces to the pattern's colour families, so there's only the bonus,
and a colour in those families counts as matching (camel with a brown
print still gets it).

On two men's test batches (25 and 26 pieces, `compareTest`) levels 1-5
gave 109 / 147 / 192 / 192 / 104 and 44 / 81 / 97 / 97 / 60 outfits.

**Favouriting an outfit sets its stored score to 100; unfavouriting sets
it to 85.** There's no favourite boost anywhere else - favourites are
ranked and sorted by their stored score like every other outfit
(`server/services/matchFavouriteService.js`). Star ratings were removed
on 2026-12-09 - see 3.12.

### 3.11 Favourite clothing items

The heart on a wardrobe clothing item (web and app, not footwear) sets
`Clothes.favourite` through `PUT /clothing/:id`
(`core/hooks/useItemFavourite.js`). The edit form never sends `favourite`
(`dropFields` in `core/wardrobe/itemKinds.js`), so only the heart changes
it.

Since November 2026 a favourite **never changes a saved score**. An outfit
with at least one favourite item gets **+7** only while Today's list is
chosen (`FAVOURITE_ITEM_BONUS` in `server/constants/todayOutfits.js`,
`server/services/todayScoreService.js`) - see 7.1.

The favourite colour families question (and its +4 on Today) was removed
on 2026-12-06 - testers said it didn't do much. A `favouriteColourFamilies`
still stored on an old Preferences document is ignored.

---

### 3.12 Dislike (star ratings removed)

Star ratings were removed on 2026-12-09: the stars, `Match.rating`,
`PUT /match/:id/rating`, `matchRatingService.js` and the
`RATING_SCORES` / `LOW_RATING_*` numbers are gone, and the stored
ratings were cleared from every outfit (scores they had set were left as
they were). In their place:

- **Dislike this outfit** - the first option under the broken heart on
  Today (7.3) and on the mobile outfit screen.
  `POST /match/:id/dislike` (`server/services/dislikeService.js`)
  **always deletes the outfit**, with its Today entries - favourites,
  user-made, worn, planned and today's worn outfit included. No
  "are you sure?" - picking it from the list is the deliberate step.
- A dislike changes **no pair scores** for now. Whether it should teach
  the matching is part of reassessing learning as a whole (to-do).
- Favouriting still sets the score outright (100 / 85 on unfavouriting),
  now in `server/services/matchFavouriteService.js`.
- A rating no longer protects an outfit from automatic rematching
  (`matchProtection.js`).

### 3.13 Proportion and fabric rules

`server/services/proportionRules.js`, lists in
`server/constants/proportions.js`. The photo analysis records four extra
fields on each clothing item: **length** (where it ends: Cropped, Waist,
Hip, Thigh, Knee, Calf, Ankle - tops, outerwear, dresses; skirts and some
dresses get it from their type, `TYPE_LENGTH`), **rise** (Low, Mid, High -
bottoms), **offShoulder** (yes/no) and **sleeves** (Sleeveless, Regular,
Big - tops and dresses; it replaced the yes/no `bigSleeves` on
2026-11-28, prompt v15). A Strappy summer dress is always Sleeveless
(`SLEEVELESS_TYPES`). Items without them (added by hand, or analysed
before they existed) are never blocked or adjusted by them - except that a
dress with no sleeves answer counts as having sleeves (below).

**Blocks** (automatic outfits only - checked pair by pair during the
search, 4.4, and again in `validateOutfit`):

- off the shoulder with any outerwear, or a top over it;
- big sleeves under a cardigan, jumper or hoodie (jackets and coats are fine);
- a top under a dress (`UNDER_DRESS_TOPS` × `DRESSES`) unless the dress
  is sleeveless - which top goes under which dress is the matrix's call
  (2.6);
- a layer underneath that ends lower than the layer over it - tops by
  `TOP_LAYER_RANK` (tees < shirts < knits), jackets under coats, no
  exemption for short jackets;
- a knee or calf length coat with an ankle-length skirt or dress;
- velvet with a knit top;
- one colour and one fabric throughout (whole outfit, checked at the end)
  - only at colour levels 4-5 (`ONE_COLOUR_FABRIC_BLOCK_FROM_LEVEL`). At
  levels 1-3 tonal outfits in one fabric are allowed; the texture score
  still ranks them lower.

An outer outer is never checked against a top it can't see (3.15).

**Pair score changes** (`PROPORTION_ADJUSTMENTS`): cropped top + high rise
+5, + low rise -5; long top + low/mid rise trousers +5; cropped top +
midi/maxi skirt +5; long top + midi/maxi skirt -5; cropped jacket + wide
trousers or a midi/maxi skirt or dress +5; long coat over a cropped top -5.

### 3.14 High-low mixing (formality)

`server/services/highLowService.js`, lists and levels in
`server/constants/highLow.js`. Agreed 2026-11-26 after testing on batches
11-14 and 3. **Automatic outfits only**: outfits people build themselves
are never blocked or warned about.

- **The preference**: `formalityMixing`, 1 Always matched · 2 Mostly
  matched · 3 Some mixing · 4 Mix often · 5 Love high-low.
- **Never-rules** (whatever the level): a dress shirt with a t-shirt, a
  shirt and a t-shirt under a blazer, a hoodie with a fleece, a dress shirt
  with sportswear, a hoodie or sweatshirt with a dress shirt, a dress shirt
  with light or relaxed jeans, evening wear with sportswear; men: a graphic
  hoodie under a blazer, joggers with a blazer; women: a puffer over an
  occasion dress, a dressy top with leggings or joggers.
- **Combinations** (`COMBOS`), each made only from its level and adding
  its occasions: e.g. blazer + dark slim jeans 2, blazer + light or
  relaxed jeans 4, plain tee under a blazer 2, hoodie under a blazer 4
  (women 3), hoodie under a wool coat 2, tailored trousers + hoodie 3,
  puffer over tailoring 5, satin skirt + jumper 2, sequins in the daytime
  3, blazer + plain leggings 4 (gym leggings 5), blazer + joggers 5
  (women), dressy top + jeans and leather jacket over a dress for everyone.
  Jeans count as "dark slim" by cut (slim, skinny, straight, tapered) and
  wash (Dark Blue, Navy, Black, Grey).
- **Where it's checked**: `isStillViable` in the search (every rule
  depends only on which pieces are in, so it only gets stricter as pieces
  are added) and `isValidAutoOutfit` when outfits are refreshed.
- **Dress shirt** (men only): a separate type from Buttondown shirt (now
  the casual shirt) - smooth crisp fabric, stiff collar, made to be tucked
  in. Matched like a Buttondown shirt; the never-rules keep it away from
  t-shirts, hoodies, sportswear and light or relaxed jeans.

A new `formalityMixing` rebuilds every outfit (2.7).

### 3.15 Outer outers (coats and jackets over an outfit)

Agreed 2026-12-07. Lists in `server/constants/outerLayers.js`; rules in
`server/services/outerMatchService.js`, `layerVisibility.js` and
`outerLayerService.js`.

**Outer outers** are the outermost layer, worn over a finished outfit:
Wool coat, Puffer coat, Parka, Duffle coat, Rain coat, Classic trench,
Fur coat, Long leather coat, Spring coat, Lightweight down jacket, Knit
coat, Denim jacket, Leather jacket. Every other outer (blazers, gilet,
bomber, cropped jacket, shacket, fleece, poncho, bolero) is an **inner
outer**, an ordinary piece of the outfit. This list is **separate** from
the tags lists in `outerTags.js` (3.8) - a different question.

- **Never part of the search.** The search (4.4) runs without outer
  outers; every outer outer is then tried over each outfit it found.
- **Never rescues an outfit.** The pieces under an outer outer must be an
  outfit on their own. (The one exception is a piece that must be worn
  with an outer, `REQUIRES_OUTER` - ski pants: that outfit is found
  without one and only kept with an outer over it.)
- **Never two outer outers** in one outfit.
- **A new outer outer** runs no search: it's tried over the user's
  **saved** outfits without one - so an outfit they deleted doesn't come
  back wearing it. In a preference rebuild it goes over the outfits that
  are staying; the new ones get it from their own items' matching.
- **Outfits the user makes** (5.2), or turns into their own with the
  pencil, get the user's outer outers tried over them too
  (`addOutersToOutfit`, run after the response). Their pieces are
  trusted: only the outer outer is judged - against the pieces it can
  see, its pairs averaging at least `MIN_TYPE_SCORE`, and the whole-outfit
  rules only where the user's outfit passes them on its own (where its
  colours already fail, only a neutral outer outer goes; where its
  pattern fails, only a plain one). The result is an ordinary automatic
  outfit with its real score and **`basedOn`** = the user's outfit's id -
  never user-made, so it's only protected once the user favourites,
  wears, plans or edits it.
- **Hidden layers.** An outer outer is judged only against what's directly
  under it: the outermost top (or an inner outer) and the bottom or
  onepiece. A top under another top (`layerOrder`), or under an inner
  outer, is hidden from it: that pair doesn't count towards the pair
  blend, the lowest-pair check or the proportion blocks. So a wool coat
  goes over a vest under a jumper, though wool coat + vest alone is 5.
- **Neutral outer outers.** Plain and only Black, White, Cream or Tan.
  When one is the only reason an outfit fails the colour rules (3.6), it
  still goes: colour score of the pieces under it, whole score capped at
  **`NEUTRAL_OUTER_SCORE_CAP` = 70** (with the jeans cap on top, 3.10).

**Pair scores.** Every jumper or cardigan scores at least 65 with every
outer outer (Hoodie × Duffle coat 61 is deliberate); the full table for
knitwear and bottoms × outer outers was set by hand on 2026-12-07 (woman
and unisex; the men's matrix got the same numbers wherever it has the
same pair). Pairs the user's high-low level decides (3.14) score 70 and
are unlocked by a combination in `constants/highLow.js`: hoodie under a
wool coat or trench (M6, level 2), hoodie under a fur coat (M13, 3), fur
coat with jeans (M14, 3), wool coat or trench with joggers (M15, 4),
puffer with a mini or winter mini skirt (M16, 3).

## Part 4 - Automatic matching (`processMatches`)

File: `server/services/matchService.js`, with `outfitEvaluator.js`,
`matrixService.js`, `outfitScoreService.js`, `styleColorService.js`,
`presetTemperatureService.js`.

### 4.1 Overview

```
item saved
  │
  ▼
processMatches(newItem, wardrobe)            (not awaited; kept alive by waitUntil)
  │  load preferences + personal adjustments + existing match keys
  │  → context: matrix (gender), layering rules (gender), colour rules (colour)
  ▼
buildRolePools                               (rest of wardrobe, by role, max 60 each)
  ▼
for each outfit shape that has a slot for newItem's role:
  findShapeCombinations                      (backtracking search, pruned as it goes)
    each candidate added must pass:
      fits the shape (layering rules) → compatible with every item so far
      → no pair below 50 → pattern → tag → colour
  ▼
score every item-set found                   (scoreItemSet; pair blend below
                                              60, colour or final below 65 dropped)
  ▼
best score first, until 2,000 are kept:
  skip if already saved
  describeOutfit   → temperature (from subtypes) + season flags + tag + descriptive fields
  validateOutfit   → final safety re-check (compatibility, layering, pattern, colour)
  ▼
Match.insertMany in chunks of 5,000, best first   (stops near the Vercel deadline;
                                                     duplicates from overlapping runs skipped)
```

### 4.2 Setup

1. If the item's `type` isn't one of the four roles, stop.
2. Load in parallel:
   - preferences (`getUserMatchingPreferences`) → gender, colour,
     temperature;
   - personal adjustments (`loadUserAdjustments`) → a `Map` of
     `"A B" → adjustment`;
   - the user's existing matches, as sorted-clothing-id keys.
3. `buildMatchingContext` works out, once for the run:
   - `baselineMatrix = getBaselineMatrix(gender)`
   - `layeringRules = getLayeringRules(gender)` (both lists in 3.5)
   - `colorRules = getColorRules(colour)`

### 4.3 Role pools

`buildRolePools` sorts every **other** wardrobe item into `top`, `bottom`,
`onepiece` and `outer` pools - except outer outers, which are put over the
finished outfits afterwards (3.15). Each pool keeps at most
**`MAX_POOL_SIZE_PER_ROLE` = 250** items: the first 250 the database returns.
Items past that are never considered as partners.

### 4.4 The search

For every shape with a slot for the new item's role
(`findShapeCombinations`):

1. **Work out what's still needed.** The new item fills one slot of its
   role. For example, a new top in shape 7 (2 top, 1 bottom, 1 outer) still
   needs 1 top, 1 bottom and 1 outer.
2. **Shape-level early exit** (`fitsShape`). Skip the shape if the new item
   can't fill its slot: it requires layering and the shape has one slot
   for its role, or it requires a top and the shape has none.
3. **Check the new item on its own.** If it fails colour/pattern/tag
   by itself, skip the shape. For example, a single item with 5 colours at
   `min` level fits no palette, and an untagged item has no tag to share.
4. **Backtracking.** Go through the roles in order (top, bottom,
   onepiece, outer), choosing the needed number from each pool, without
   repeats. Each time a candidate is considered:
   1. Stop if the search limits are used up (below).
   2. **Fits the shape** (`fitsShape`), as in step 2.
   3. **Compatibility and lowest pair** (`pairsWithAll`). The candidate
      must be compatible (`isCompatible`) with **every** item already
      chosen, including the new item, and no pair with them may score
      below **`MIN_PAIR_SCORE` = 50** (3.10). One such pair rules it out.
   4. **Pattern + tag + colour.** The items chosen so far plus the
      candidate must still pass all three (`isStillViable`).
   5. If it passes, choose it and carry on.

These checks are **monotonic**: once a partial outfit fails one, adding more
items can never make it pass. So a failing branch is dropped immediately
instead of being built out in full. The pair blend and colour score aren't
monotonic (another item can raise either - e.g. 1 colour → 3 colours at
min goes from 65 to 85), so they're only checked once an outfit is
complete (4.5).

**Search limits**, shared across all shapes in one run:
`MAX_COMBINATIONS_EXPLORED` = 2,000,000 candidate considerations, or
`SEARCH_TIME_LIMIT_MS` = 60 seconds, whichever comes first. When a limit is
hit, the best outfits found so far are still kept. The limits are sized so
matching is **complete** for a ~330-item wardrobe (4x an 83-item test
wardrobe): its worst single item needed ~1.7M considerations, ~5s of
search, ~7s including scoring, and produced ~90,000 outfits. 60s leaves
most of Vercel Hobby's 300s function limit for scoring and saving.

On Vercel the search also stops **`SAVE_RESERVE_MS` = 60 seconds** before
the invocation's real deadline (`getDeadline()` from `@vercel/functions`,
wrapped in `server/utils/functionDeadline.js`), however much of the
function's time the request itself used. Outside Vercel there is no
deadline.

### 4.5 Choosing and finishing outfits

1. **Score** every item-set the moment it's complete (`scoreItemSet`,
   3.10). It's **dropped there and then** if its **pair blend** is below
   **`MIN_TYPE_SCORE` = 60**, or its **colour score** or **final score** is
   below **`MIN_AUTO_SCORE` = 65**. The type bar is a little lower so good
   colours and texture can carry pieces that go together "fine but not
   great" - but not poor pairs, and good pairs can't rescue poor colours. A
   single item has no pairs or colour score and is never dropped. Outfits
   the user builds have no minimum.
2. Go through them **best score first** (equal scores keep the order they
   were found in), until **`MAX_NEW_MATCHES_PER_ITEM` = 2,000** are kept.
   1. Skip it if the same set of clothes is already saved, or already
      kept in this run.
   2. **`describeOutfit(items, { isUserMade: false, temperaturePreference })`**
      - Temperature range, from the subtypes (3.9). Never rejects.
      - Builds the match fields:

        | Field | Value |
        |---|---|
        | `clothes` | item ids |
        | `colors` | union of item colours |
        | `styles` | union of item styles (e.g. `["Plain", "Patterned"]`) |
        | `tags` | tags held by **every** item (`computeMatchTags`) |
        | `min_temp` / `max_temp` | whole numbers, from `computePresetTemperatureRange` |
        | `spring`…`winter` | the season flags (3.8) |

        (`type`, the role counts and `hasOuter` were removed 2026-12-17 -
        nothing read them. Colours, patterns and tags are **stored as
        codes** and read back as names: `context/outfit-storage-plan.md`.)

   3. **`validateOutfit`** re-runs the full compatibility check, the
      layering rules, pattern and colour. By construction this always
      passes. It is kept as a safety net.
   4. The match is given its `score`, `userMade: false`,
      `favourite: false`, `lastWornDate: null`.

**Items that never match automatically.** An item is never matched if its
subtype isn't in the current gender's matrix (for example, it was added
under another gender, or the subtype was renamed), or if it has no tags.

### 4.6 Saving

The kept outfits are saved best first, **`INSERT_CHUNK_SIZE` = 5,000** at
a time (`saveMatchesBestFirst`). Before each chunk, if less than
**`INSERT_STOP_MARGIN_MS` = 15 seconds** of the Vercel deadline is left,
saving stops with a warning in the logs - the best outfits are already
saved. Nothing is ever removed or updated here. Automatic matching only
adds. Each outfit is saved **without the fields still at their default**
(not favourite, never worn, no plans... - `utils/storedMatch.js`,
`context/outfit-storage-plan.md`); reads through Mongoose show the
defaults as before.

**No duplicate outfits.** Every match has a `clothesKey`: a short
fingerprint (16 characters of SHA-256) of its sorted clothing ids
(`server/utils/clothesKey.js`), set
automatically before every save by a hook on the Match model. The index
`{ userId, clothesKey }` is unique, so the same outfit can't be saved twice
even when two matching runs overlap (two quick edits, or several items
added at once). The second copy is rejected by the database and skipped
(`isOnlyDuplicateKeyErrors`); any other save error is still thrown. If a
user builds an outfit at the same moment a run saves it, Build Matches
gets the usual 409 "Match already exists."

---

## Part 5 - Outfits the user builds (Build Matches)

Files: `src/components/matches/createMatch.jsx`, `createMatch` in
`server/controllers/allControllers.js`.

### 5.1 Request

1. The page loads the wardrobe grouped by role. The user can select any
   number of items in any roles. There are **no shape limits** here.
2. Only the clothing ids are sent: `POST /match/matches { clothes: [...] }`.

### 5.2 A new outfit

1. All ids must belong to the user. Otherwise 400.
2. `describeOutfit(items, { isUserMade: true, ... })`:
   - **No compatibility, layering, colour or pattern checks.**
   - The temperature range comes from the subtypes, like any other match.
   - Its season flags are worked out like any other (3.8); they never
     keep it off the Today page.
   - Tags are never a reason to reject it. The outfit gets the tags every
     item shares; with none shared it's saved with no tags.
3. Saved with `userMade: true` and **`score: 95`**.
4. **Learning:** `recordOutfitCreated` adds **+1** to every compatible pair
   in the outfit (Part 6).
5. After the response, the user's outer outers are tried over it (3.15).

### 5.3 Rebuilding an existing outfit

- **Already user-made** → 409 "Match already exists."
- **An automatic match** → the user **claims** it: it becomes
  `userMade: true`, its score changes to **95**, and `recordOutfitClaimed`
  adds **+1** to its pairs. Any favourite-item bonus is dropped (3.11).
  The claimed match is returned. Apart from rejecting it on the Today
  page (7.2) and favourite items (3.11), this is the only time a match's
  score changes after creation.

---

## Part 6 - How the app learns from the user

Files: `server/services/matchScoreService.js`,
`server/services/matchLifecycleService.js`, `updateMatch` in
`server/controllers/allControllers.js`. Numbers in
`server/constants/scoring.js` (`LEARNING_DELTAS`).

### 6.1 What changes a personal adjustment

| Event | Change to every compatible pair in the outfit |
|---|---|
| User builds an outfit (Build Matches) | **+3** |
| User claims an automatic outfit by rebuilding it | **+1** |
| User favourites an outfit | **+3** |
| User unfavourites an outfit | none |
| User marks two items as a mismatch (Today → broken heart → Mismatch, 7.3) | **−5**, to that one pair only |
| ...with "Always mismatch [these] with [those]" ticked (7.3) | that pair then capped at **49** |
| User deletes one or several outfits | none |
| User deletes a clothing item (its outfits are deleted with it) | none |
| Delete-by-piece (`deleteMatchesByPiece`, no route currently) | none |
| Marking as worn, editing a match's range | none |
| Rejecting an outfit on the Today page (7.2) | none - only that match's own score drops |
| Too hot / too cold on the Today page (7.3) | none - only that match's range moves |
| Gender changes | **all** personal adjustments deleted |
| Automatic matching creating an outfit | none |

"Every compatible pair" means every two items in the outfit that could be
matched (3.3). Incompatible pairs in a user-built outfit (e.g. two bottoms,
or two of the same subtype) are skipped and nothing is stored for them.

Favouriting is detected in `updateMatch` when `favourite` actually changes
to true. Unfavouriting doesn't take the points back, so toggling a
favourite off and on again adds another 3.

### 6.2 How adjustments are stored

- `MatchScore` stores the **learned part** (`adjustment`, 6.1) per user
  and subtype pair (names in alphabetical order), only once something has
  changed it. Only a gender change wipes it. (The old quiz part,
  `quizAdjustment`, from the layering question, is no longer read - 2.6.)
- **Pair score = baseline + learned part, kept between 0 and 100.**
- The learned part is **limited when it's saved**, so baseline + it can't
  go past 100 or below 0. A pair at 95 built ten times
  stays at 100, and the first deletion brings it straight down to 99.75 -
  no hidden reserve builds up.

### 6.3 What this does

- **Ranking only.** Adjustments change how future automatic outfits are
  scored, which decides which 100 are saved and how the Today page orders
  them. They **never** decide whether a pair can be matched.
- **Only future matches change.** A match's score is set when it's
  created, so learning never changes existing matches. The new pair
  scores are used the next time `processMatches` runs, when an item is
  added or edited.

---

## Part 7 - Showing and sorting by score

### 7.1 The Today page

Today's list is chosen, ordered and capped **on the server, once a day**
(`createToday` in `allControllers.js`), and every device shows it in that
order. Files: `server/services/todaySelectionService.js` (which outfits),
`server/services/todayScoreService.js` (Today's points),
`server/services/todayRankingService.js` (the order), numbers in
`server/constants/todayOutfits.js`.

**Today's weather.** The client (`core/weather/forecast.js`, web and
mobile) asks our server (`/weather/forecast`), which takes the min and max of
MET Norway's temperatures from **07:30 to 22:30** local time
(`shared/daytimeHours.json`) - the overnight low isn't what anyone dresses for. It's shifted by the weather
offset (sunny / rain) and sent to `/today/create` with the user's
weekday. (The season, `getSeason`, is only shown on the page; older apps
still send `season_today`, which the server ignores.)

**1. Who's in the running** - the weather alone, every outfit the user has
(no season filter):

1. **Tier 1** - either of these:
   - the outfit's `min_temp` and `max_temp` are each close to today's
     daytime min and max: the minimum within **`CLOSE_MATCH_MIN` = 2°**
     and the maximum within **`CLOSE_MATCH_MAX` = 1°** either way (a
     10–20° day takes 8–12° minimums and 19–21° maximums;
     `closeMatchBounds` in `server/services/temperatureService.js`);
   - the outfit's range covers **all** of today's daytime range.
2. **Then one tier per `COVERAGE_STEPS` = 95%, 90%, 85% … 50%**: outfits
   covering at least that much of today's range.
3. Whole tiers join, best first, until at least **`TODAY_OUTFIT_LIMIT` =
   150** are in the running - a tier always joins whole, so the running
   can be far more than 150.

Coverage is measured against the **day's** range, so a narrow outfit
inside a wide day only counts the part of the day it covers (a 14–16°
outfit on a 10–20° day covers 20%).

**2. The notice** (`shared/todayMessages.json`, picked by
`core/today/weatherNotice.js`; saved on `Preferences.todayNotice`), from
the kept list (2026-12-13): **noneFit** when none of it fits today (see
4: a close match or **`GOOD_FIT_COVERAGE` = 90%**+) - shown on the
**first** outfit only; **someFit** when some fit and the rest follow -
shown on the **first outfit that doesn't fit** (each Today entry saves
`fitsToday`). Either clears once the user swipes past its outfit (until
the app restarts). No notice when everything fits or with no outfits (the
empty card). The message suits the weather band - cold below 10°, hot
above 20° (the average of today's min and max). Was: **few** once the 70%
step had to join, **shopping** when even 50% left fewer than 150 - which,
with a limit of 150, fired nearly every day.

**3. Today's score** (`todayScoreOf`) - the saved score plus points that
are never saved:

| Points | When |
|---|---|
| **+ trends** | The outfit is on a current trend, by how much the user follows trends |
| **+7** | Any item is a favourite |

Seasonal points (and the seasonality question behind them) were removed
on 2026-12-06.

The web Today page (only) shows how each outfit's Today score was made
up - saved score, trend, favourite item - from the
`scoreBreakdown` saved on each Today entry when the list is built.

**4. The order** (`rankForToday`, 2026-12-13): **weather first** - the
outfits that **fit today** (`fitsToday`: a tier-1 close match, or
covering at least **`GOOD_FIT_COVERAGE` = 90%** of the day, tights
counting) come before the rest. Within each part, (`rankTodayGroups`)
**every** outfit with today's weekly-preference tag, then every outfit
without it - so: fits + tag, fits, rest + tag, rest - each group sorted
on its own by a weighted total of factors that each run from 0 to 10.
The best **150** are kept in that order, **before** any random nudge.
Switching tag on Today keeps the weather split. (Was: everything in the
running ranked together, whatever its tier - only the tag split it.)

| Factor | Weight |
|---|---|
| Clothing freshness (average of the outfit's clothes) | 0.1 |
| Outfit freshness | 0.2 |
| **Today's score** ÷ 10 | **0.7** |

Freshness is 10 for never worn, rising from 0 (worn today) to 10 after
`FRESHNESS_FULL_DAYS` = 30 days.

**Variety** (`server/services/todayDiversityService.js`), only on the 150
kept and within each tag group - it never changes which outfits are kept,
or lifts an untagged one above a tagged one:

- **Jitter** - each ranking total gets a random nudge of up to
  ±**`RANKING_JITTER` = 0.3**, so the order changes from day to day.
- **Spreading** - within each tag group, the next outfit is the
  highest-ranked one sharing **no clothing item** with the last
  **`SPREAD_LOOKBACK` = 3** outfits placed. If every remaining outfit
  shares something, the one sharing the fewest items goes next.

Recently rejected outfits are then moved out of the top 10 (7.2) -
within the outfits that fit and within the rest, so the ones that fit
stay first.

**Once a day.** `/today/create` does nothing if the user's list was already
built today (and ranked), so a second device gets the same list. Each
Today entry stores its `rank`; `/today/get` returns them in rank order,
with today's notice.

**Worn today.** `/today/get` also returns the most recently worn outfit
since the user's local midnight - from Today on any device or the Outfits
page - and the page opens on it. Marking a different one worn undoes the
first only if this device marked it (it holds the undo snapshot); one
marked elsewhere stays counted. The shoe box does the same with the
footwear's `lastWornDate`.

The page shows one outfit at a time with ‹ / › arrows (wrapping round at
either end), and the "Filter by Tag" panel beside it - it filters the 150
on show. The filter starts on today's weekly-preference tag (click it to
clear), with a "Today's <tag> outfit" subtitle under the panel title.

**Another tag for today (mobile).** (Or a collection - see
context/collections.md: the sheet switches "Tags | Collections", and a
collection builds today's list from its outfits only.) Tapping "<tag> outfit" in the Today
header slides up `TagPicker` - every tag on any of the user's outfits
(`/match/options`). Picking one is for today only (the weekly preferences
don't change); `POST /today/tag` (`changeTodayTag`,
`server/services/todayTagService.js`):

- **At least `TAG_SWITCH_MIN_OUTFITS` = 10** of the outfits on show have
  the tag: the same list is re-ordered as if built for that tag
  (`rankForToday` - tagged first, ranking, jitter, spreading - then
  `keepRejectedOutOfTop`). Nothing joins or leaves.
- **Fewer**: today's list is built again (`buildToday` with the tag and
  `rebuild`), from the weather the app sends. Outfits hidden today stay
  hidden.

The app then fetches `/today/get` and shows only that tag's outfits, with
no wrapping round: past the last is "No more <tag> outfits that fit
today's weather", and with none at all "No <tag> outfits that fit today's
weather" stands in for them. The picked tag is cached for the day on that
device (`todayCache.js`) and is the one the header, "Not appropriate for
[tag]" and the shoe ranking use; other devices keep the weekly tag in
their header but get the new order.

### 7.2 Rejecting an outfit

Files: `server/services/matchRejectionService.js`,
`core/today/outfitRejection.js`, `rejectMatch` and `createToday`
in `allControllers.js`. Numbers in `server/constants/scoring.js`.

- Pressing **›** rejects the outfit being left (`PUT /match/:id/reject`),
  including favourites, the last outfit when it wraps round, and while a tag
  filter is on. ‹ never rejects.
- A rejection counts **at most once per outfit per day**: `rejectedCount`
  +1 and `lastRejectedDate` = now. It **never changes a score** (the
  outfit's or any pair's) - pushing it down Today's list is its only effect. The client sends no
  request once the outfit's `lastRejectedDate` is today; the server ignores
  a repeat anyway.
- **`createToday`** ranks today's list as usual, then
  (`keepRejectedOutOfTop`) moves outfits rejected in the last
  **`REJECTION_COOLDOWN_DAYS` = 3** days out of the top
  **`REJECTED_OUTFIT_TOP_GAP` = 10** places - one rejected on the 2nd is
  held back up to and including the 5th. They aren't left out: each one
  drops to just below the top 10 (in its ranked order), and everything else
  keeps its order. If fewer than 10 outfits weren't rejected recently, the
  rejected ones come straight after those. Today's list is built once a
  day, so an outfit rejected today stays where it is until tomorrow.
- **Marking as worn** an outfit rejected today undoes the rejection
  (count −1, `lastRejectedDate` back to null). The previous
  rejection date isn't kept, which matters little: having just been worn,
  the outfit ranks low on freshness anyway. Switching the worn outfit
  to another one later doesn't re-apply the rejection.
- "Today" is the user's local day: the client sends its local midnight
  (`todayStart` / `today_start`); the server falls back to its own.

### 7.3 The broken heart (dislike, too hot, too cold, mismatch, tights)

Files: `server/services/dislikeService.js`,
`server/services/temperatureFeedbackService.js`,
`server/services/mismatchService.js`, `server/services/mismatchRules.js`,
`server/services/tightsFeedbackService.js`,
`core/hooks/useOutfitFeedback.js` (the screen's logic, web and mobile),
`core/hooks/useMismatchPicker.js` (picking the two items),
`core/hooks/useOutfitMismatch.js` (the mobile outfit screen's broken
heart: Dislike this outfit or Mismatch),
`core/today/outfitFeedback.js`. Numbers in `server/constants/scoring.js`.

There is no delete button on the Today page. The broken heart (left of the
shoe and heart buttons, on web and mobile) opens a screen for the
outfit on show with four options - five when the card says "Wear with
tights" (and one more for "not appropriate for [tag]") - and Cancel.
Dislike, Mismatch and tights come first, the two weather options
underneath. Each one, once saved,
closes the screen and shows the next outfit.

- **Dislike this outfit** (`POST /match/:id/dislike`): the outfit is
  deleted, whatever it is (3.12), and leaves today's list.
- **Too cold to wear this today 🥶** / **Too hot to wear this today 🥵**
  (mobile labels since 2026-12-14; were "Today's weather too cold / too
  hot for this")
  (`PUT /match/:id/temperature-feedback`, `{ feel: "too_hot" | "too_cold" }`
  respectively - the `feel` names are the old labels).
  **Only when the outfit fits today** (its Today row's `fitsToday`):
  one shown although it doesn't fit (nothing else did) is just hidden for
  the day - its range stays and it isn't marked as edited by hand
  (WEATHER-FEEDBACK-FIT, 2026-12-14). Otherwise the outfit's `min_temp` and
  `max_temp` both move **`TEMPERATURE_FEEDBACK_SHIFT` = 1°** - up for
  too_hot / "weather too cold" (so it's suggested on warmer days), down
  for too_cold / "weather too hot". Its
  Today entry is marked `hidden`, so `/today/get` leaves it out for the
  rest of the day (the entry is kept so the list still counts as built).
  It isn't rejected and its score doesn't change.
  The shift counts as an edit by hand, so `rematchAll.js` keeps it.
- **Mismatch** (`POST /match/:id/mismatch`, `{ clothesIds: [a, b] }`): the
  user picks exactly **2** of the outfit's clothing items (shoes aren't
  offered; a two-item outfit starts with both picked). Then:
  1. each item's `mismatchedWith` gets the other's id - automatic
     matching never pairs them again (3.3);
  2. every outfit containing both is deleted, with its Today entries -
     **except favourites, user-built outfits, outfits in a collection and
     planned outfits** (planned added 2026-12-17), which are kept - the
     outfit on show too, which is then just hidden from today's list.
     Worn and hand-edited outfits are deleted: unlike automatic
     rematching (1.8), a mismatch is the user's own call. A deleted
     worn-today outfit loses its undo snapshot, as a delete did;
  3. that subtype pair's personal adjustment drops by
     **`LEARNING_DELTAS.mismatched` = −5**. The outfit's other pairs
     don't change.
  Deleting either item takes it off the other's list (`forgetMismatches`).
  There's no way to undo a mismatch yet.

  **Always mismatch these subtypes** (November 2026). Once two items of
  different subtypes are picked, a tick box under the tiles reads "Always
  mismatch crop tops with waistcoats" (`alwaysMismatchLabel` in
  `core/today/outfitFeedback.js`; unticked by default, and unticked again
  on any new pick). Ticked, the request sends `alwaysForSubtypes: true`
  and, on top of steps 1-3:
  - every outfit with **an item of each subtype** is deleted, with the
    same favourite / user-built rule as step 2
    (`mismatchedSubtypesFilter`);
  - the subtype pair's score drops to at most
    **`MISMATCHED_SUBTYPE_PAIR_SCORE` = 49** (`capSubtypePairScore`) - just
    under `MIN_PAIR_SCORE` (50), so automatic matching stops making the
    pairing. A pair already lower stays where it is;
  - the pair's MatchScore is marked **`blocked`**. While a blocked pair is
    under `MIN_PAIR_SCORE`, two actual items of it only take the proportion
    *penalties* (3.13) - no bonus (cropped top + high rise...) lifts it
    over the gate (`getItemPairScore`, reading `adjustments.blockedPairs`
    from `loadUserAdjustments`). Other pairs under 50 still get bonuses.
  Nothing goes on other items' `mismatchedWith`, so this isn't permanent:
  building an outfit with the pair (+3) lifts it back over the gate, which
  clears `blocked` (`adjustScoresForOutfit` / `isUnblocked`) and its
  bonuses count again.

  **From an outfit card.** The same mismatch is on every outfit's
  expanded card (mobile: the outfit screen, `mobile/src/app/outfit.jsx` →
  `OutfitMismatch.jsx`, whether opened from Outfits or Today). A broken
  heart sits next to the favourite heart in the top corner and goes
  straight to picking the two items; Back closes it. Once saved the card
  closes (mobile: the screen goes back) and the outfit list reloads; on
  mobile, Today drops the deleted outfits too (`markOutfitsRemoved` in
  `outfitHandoff.js`). Both use the same picker, `MismatchPicker.jsx`.
- **Can't wear this with tights** (`PUT /match/:id/tights-feedback`,
  `{ scope: "outfit" | "item" }`), only for an outfit on today's list
  thanks to its tights range. It asks:
  - **Just this outfit**: the match gets `noTights`;
  - **Never with this <skirt / dress / shorts>**: the item's
    `wearWithTights` becomes false and every outfit with it gets
    `tights: false`.
  Nothing is deleted and no score changes. The outfit is hidden from
  today's list - and for the item, so is every other outfit with it
  that's only there thanks to tights. Both can be turned back on: the
  outfit's edit page has a "Can wear with tights" switch, and the item
  form has the tights question. Tights rules: `temperature-ranges.md`
  Part 5.

### 7.4 My Outfits order

The match list (`GET /match/`) is paged **highest score, then newest**
(`HIGHEST_SCORE_FIRST` in `server/services/queryHelpers.js`, backed by
the `{ userId, score, _id }` index on Match). Favourites aren't put
first - favouriting sets their score to 100 (3.10). The clothing list is
still newest first.

### 7.5 Temporary score display

`src/components/general/matchScoreBadge.jsx` shows a small grey "Score N"
on the match cards (`viewMatchesCard.jsx`) and on the Today page's main
outfit (`viewToday.jsx`). It's for testing only - delete the component,
its CSS and its three usages to remove it.

---

## Part 8 - Worked example

*Written before seasons moved to fabrics (November 2026): items no longer
have seasons, and seasons don't decide whether an outfit is made (3.8).
The rest of the example still holds.*

*The colour scores in this example use the min / mid / max tables from
before November 2026; level 3 is the closest to the old mid.*

A woman, colour **mid**, temperature **normal**. Her wardrobe already has:

| Item | Subtype (role) | Colours | Seasons | Tags |
|---|---|---|---|---|
| Cream wideleg trousers | Wide leg trousers (bottom) | Cream | all | Work, Everyday |
| Camel trench coat | Trench coat (outer) | Camel | Spr/Aut/Win | Work, Everyday |
| Brown light cardigan | Light cardigan (top) | Brown | all | Everyday |

**Adding the item.** She types "Cream and gold buttondown shirt". The
suggestions include **Buttondown shirt** (keyword `"buttondown shirt"`),
and she picks it. Clicking Next fills in:

- colours **Cream, Gold** (from the name) → style **Patterned**
- seasons **Spring, Autumn, Winter** and tags **Work, Formal, Date night,
  Everyday** (from the subtype)

She saves. The item passes every check and is stored, and `processMatches`
starts.

**Compatibility.** Buttondown shirt + Wide leg trousers, + Trench coat and
Wide leg trousers + Trench coat are "always" role pairs. Buttondown shirt +
Light cardigan is a top+top pair the woman matrix allows. Cream, Gold,
Brown and Camel all fit inside the mid palette `cream-camel-olive-green`
(`classic`). Only one item (the shirt) is
patterned. Spring, Autumn and Winter are shared by everything, and so is
the **Everyday** tag. Outfits without the cardigan also share **Work**, so
they're tagged `Work, Everyday`. Outfits with the cardigan are tagged
`Everyday` only.

**Scores.** woman matrix:

| Pair | Score |
|---|---|
| Buttondown shirt + Wide leg trousers | 88 |
| Buttondown shirt + Trench coat | 88 |
| Buttondown shirt + Light cardigan | 45 |
| Light cardigan + Wide leg trousers | 84 |
| Light cardigan + Trench coat | 68 |
| Wide leg trousers + Trench coat | 90 |

Colour scores at mid: Cream + Gold fits a `common` palette (85) with 2
colours (65) → (65 + 85) / 2 = **75**. Cream + Gold + Camel only fits
`classic` palettes (80), 3 colours (70) → **75**.

| Shape | Items | Pair blend | Colour score | Score | Result |
|---|---|---|---|---|---|
| 4 (1 top, 1 bottom) | shirt + trousers | 88 | 75 | 0.5 × 88 + 0.5 × 75 ≈ **82** | **saved** |
| 5 (+1 outer) | shirt + trousers + trench | 0.7 × 88.7 + 0.3 × 88 ≈ 88.5 | 75 | **82** | **saved** |
| 6 (2 tops, 1 bottom) | shirt + cardigan + trousers | - | - | - | **dropped** |
| 7 (2 tops, 1 bottom, 1 outer) | shirt + cardigan + trousers + trench | - | - | - | **dropped** |

The shirt + cardigan pair scores 45, below `MIN_PAIR_SCORE` (50), so the
search drops every outfit with both of them the moment the cardigan is
picked - however good the other pairs and colours are.

Both outfits left are within the best 2,000, so both are saved, each with its score.
"View New Matches" polls until they appear.

**Learning.** On the Today page she marks the shirt and trousers in the
2-item outfit as a mismatch. Both outfits contain them, so both are
deleted, and this shirt is never matched with these trousers again.
Buttondown shirt + Wide leg trousers drops from 88 to 83, so her other
shirts and trousers of those subtypes still match, just a little lower. If she favourites the 3-item outfit, its score becomes 100
and its 3 pairs get +3. If she builds shirt + cardigan + trousers
herself, it's saved (user-made outfits have no minimum) and the shirt +
cardigan pair goes up to 48.

---

## Part 9 - Things noticed while documenting

These are behaviours found in the code that may not be intended.

1. **Item names containing a tag word fail to save.** `detectFromName`
   returns the matching **tag objects** (`{ name }`), not tag names
   (`uploadHelpers.jsx`, `detectedTags`). They are merged into `tags`
   alongside strings. Mongoose can't cast an object to a string, so saving
   fails with a 500 "Cast to [string] failed". This affects names such as
   "Work blazer", "Party top", "Beach shorts", "Gym leggings" and "Everyday
   tee". The objects are also invisible on page two (`includes(tag.name)`
   doesn't match an object), so the user can't remove them. Verified
   against Mongoose 9 with a standalone schema.
2. **Duplicate items look like a successful save.** When `createItem` finds
   an item with the same name and type, it responds **200** with
   `{ error, item }`. The client treats that as success: it shows "Item
   created", `justSavedItem.id` is `undefined` (so "View New Matches" opens
   `?item=undefined`), and the image just uploaded to Cloudinary is never
   cleaned up.
3. **The pattern preference isn't used.** `preferences.pattern` is
   calculated by the quiz and required by the quiz gate, but no matching
   code reads it. Everyone gets "max 1 patterned item".
4. **"Patterned" is just "2+ colours".** A colour-block or two-tone item
   counts as patterned. With the substring detection in 1.3, so does
   anything named "Forest green …", "Olive green …" or "Lime green …".
5. **Changing gender** wipes personal adjustments. Existing items whose
   subtypes aren't in the new gender's list stop being matched.
6. **Matching runs after the response is sent.** It's kept alive with
   `waitUntil`, but the client polling (8 × 1 s) can finish before a large
   run has saved its matches, so new matches may only show on a later
   load.
7. **Existing matches keep their old scores.** Scores are set once, so
   matches saved before the colour-score change (palette tiers, favourites,
   bright colours, the 65 checks) keep the score they were given, and
   outfits that would now be dropped stay saved. Only new matches use the
   new rules.

---

## Part 10 - Why it works this way

Decisions made when matching was redesigned (October 2026), so they aren't
undone by accident:

- **Compatibility and score are separate.** Previously one number per pair
  did both, so deleting a few outfits could stop a pair matching at all,
  and pairs started with very different "lives". Now compatibility is a
  fixed yes/no and the score only ranks.
- **Nothing the user does can make a pair of subtypes match or stop
  matching.** Building an outfit with an incompatible pair saves that
  outfit (user-built outfits are never checked) but doesn't teach automatic
  matching to produce it.
- **Mismatch is the one exception, and it's per item** (October 2026): it
  stops two specific clothing items matching, not their subtypes - the
  subtype pair only scores lower (−5).
- **Deleting outfits doesn't change pair scores** (October 2026). The
  −0.1 per deleted outfit hit every pair in it, most of which the user
  didn't mind; Mismatch is the targeted signal instead.
- **No style archetypes.** One matrix per gender. The quiz images now only
  decide colour and pattern.
- **One matrix file per gender, not a separate yes/no file.** Benchmarking
  showed the pair lookup is a small part of matching time (colour checks
  dominate), so a separate file would add maintenance without speeding
  anything up. `null` vs a number encodes the yes/no.
- **The per-pair yes/no decisions** for top+top, outer+outer and
  top+onepiece were made by hand and live only in the matrix files (as
  `null` or a score). A few non-obvious ones:
  - Linen shirt + Short t-shirt is allowed but Linen shirt + Long t-shirt
    isn't - deliberately.
  - Turtleneck jumper + any other jumper, and any jumper + Croptop, never
    match.
  - Romper never pairs with a top. Men's Waistcoat + Romper/Overalls was
    left undecided and defaults to no.
- **A match's score is set at creation.** Matches aren't re-scored
  when the user's adjustments change. The exceptions are claiming an
  automatic outfit (it becomes 95), rejecting it on the Today page
  (−3 per day it's rejected, 7.2) and favourite items (+7, 3.11).
  Re-scoring existing matches isn't ruled out - it just isn't done
  automatically when the pair adjustments change.
- **Favourites only count on Today** (since November 2026) - items +7,
  palettes +4, never saved - so they can't push a poor combination in, and
  favouriting or unfavouriting needs no rescoring.
- **Only the best 2,000 new outfits per item are saved**, rather than
  whichever the search happened to find first.
- **Temperature belongs to matches, not items.** Item ranges were removed;
  a match's range comes from preset groups and points
  (`temperature-ranges.md`).
- **Renames and merges:** Demin jacket → Denim jacket, Short Turtlneck →
  Short turtleneck, Long-tshirt → Long t-shirt, Wideleg trousers → Wide leg
  trousers; Beige → Cream, Lavender → Lilac; Chinos removed for women
  (existing ones become Cropped trousers).

---

## Part 11 - Database scripts

All in `server/scripts/`. Each reads `MONGO` from `server/.env`. Run from
the project root with `node server/scripts/<name>.js`.

| Script | What it does | Safe to run again? |
|---|---|---|
These are the only two kept scripts. A script written for one change is
run once and then deleted.

| Script | What it does | Safe to run again? |
|---|---|---|
| `rematchAll.js` | Deletes every match the user hasn't interacted with (and the Today entries pointing at them), then runs `processMatches` for every clothing item under the current rules. Every outfit the app protects is kept (`matchProtection.js`: favourites, user-made, worn, edited by hand, planned, in a collection), and so are personal score adjustments. `--subtype "<name>"` limits it to outfits with that subtype. Only shows counts unless run with `--confirm`. Rebuilt outfits get new scores and temperature ranges, so run it after changing palettes, scoring, matching rules or `temperatureGroups.js` | Yes |
| `resetToday.js` | Clears every user's Today list so the app builds it again on the next load. Matches, wear history and scores are untouched. Only shows counts unless run with `--confirm` | Yes |

The one-off migrations for the changes in Part 10 (subtype renames, the
score-adjustment reset, colour merges, removing clothing temperatures,
adding `clothesKey`) were run on the database and then deleted. They're in
the git history if one is ever needed again. The Maroon → Burgundy colour
rename (October 2026) was also run once and deleted; it was never committed.
So was the clean-up after women's Waistcoat × Vest / Light jumper were set
to null (October 2026): it deleted every match containing a pair the
user's matrix no longer allows (`isCompatible`), plus their Today entries.
The colour split (26 October 2026) renamed stored colours (Yellow → Bright
Yellow, Pink → Baby Pink, Deep Red → Dark Red) and removed deleted palette
ids from favourites with a one-off script, also deleted. Maroon came back
as its own colour then; items renamed to Burgundy earlier stay Burgundy
unless changed by hand. Also deleted the same day: the scripts that reset
temperature ranges, rescored matches, removed layering violations and moved
favourites to a score of 100.

On 2 November 2026 a one-off script (also deleted, never committed)
re-filled the test account's 122 items from the Gemini photo analysis
(`server/services/itemAnalysisService.js`): every field except the photo
was replaced with the analysis as-is (no corrections), wear history,
favourites and mismatches were reset, and all matches, Today entries,
MatchScore and FootwearScore documents and favourite palettes were deleted
before `rematchAll.js --confirm` rebuilt the outfits.

Also on 2 November 2026, a one-off script (deleted, never committed)
removed the background from all 122 item photos with Cloudinary
(`e_background_removal`, then `e_trim`, at most 1200px): each result
was saved as its own transparent WebP and shown as the item's image, with a
300px WebP thumbnail (`thumbnailUrl` / `thumbnailCloudinaryId`) and the
photo as uploaded kept in `originalImageUrl` / `originalCloudinaryId`.
`services/imageService.js` deletes all three images together.

Also on 2 November 2026, a one-off script (deleted, never committed) moved
the database to fabric-based seasons: every clothing item got `fabric: ""`
(the photo analysis fills it in) and clothes and footwear lost their
spring/summer/autumn/winter fields; outfits lost `favouriteItemBonus` and
had their season flags worked out again (3.8); the test user's
`seasonality` was set to 5. Saved scores still need a full rematch once
the items have fabrics.

Still on 2 November 2026, a one-off script (deleted, never committed)
re-analysed all 122 items with prompt v3 (fabric instead of seasons, full
definitions in `server/constants/analysisDefinitions.js`, stricter tags,
a piece description before the type, the fixed prompt before the photo)
and wrote the answers onto the items as-is, keeping their images,
favourites and wear history. Every match and Today entry was then deleted
and `rematchAll.js --confirm` rebuilt the outfits.

Still on 2 November 2026, after the user corrected the items by hand
(saved as the gold standard in `server/scripts/reports/gold-standard-items.json`,
git-ignored), Maroon was merged into Burgundy: a one-off script (deleted,
never committed) renamed the one Maroon item's colour, without
rematching. In `shared/colorPalettes.json` the Maroon palettes became
Burgundy ones; the three that duplicated a Burgundy palette were deleted
(maroon-olive-green-gold, maroon-teal-gold, maroon-forest-green-camel), two
were folded into theirs (maroon-navy-grey added Light Blue to
burgundy-cream-grey; maroon-black-grey added White and Cream to
burgundy-black-grey) and the rest were renamed burgundy-*. The same day
the women's and unisex subtypes Tube top (a top, copied from
Halter/strappy top) and Maxi dress (a onepiece, copied from Summer dress)
were added. On 3 November 2026 the subtype Warm jumper was renamed Chunky knit jumper (no items had it), and its score with Oversized shirt and Buttondown shirt set to 50 for every gender.

On 14 December 2026 a one-off script, `addPhotoMasks.js` (committed, then
deleted), gave every clothing and footwear item with a photo its clothing
mask (`photoMask`, `server/services/photoMaskService.js`: a 40 x 54 grid
of which parts of the photo are clothing, so the outfit canvas only picks
a piece when the touch is on the clothing itself). It read the photos
through the deployed API, as the laptop can't reach R2. Only `photoMask`
was written - 23 clothing items and 1 footwear item; nothing was rematched.
New photos get their mask when the item is saved.

`evaluateItemAnalysis.js` is kept for now: it re-runs the photo analysis
on a user's saved items and writes a side-by-side report to
`server/scripts/reports/` (git-ignored), changing nothing. It is to become
the backfill script, then be deleted.

---

## Where to change things

| What | Where |
|---|---|
| Subtypes and their default seasons/tags/category | `src/constants/typeOptions.jsx` (+ `shared/subtypesByGender.json`, see `adding-a-subtype.md`) |
| Extra words for subtype suggestions | `SUBTYPE_SYNONYMS` in `uploadHelpers.jsx` |
| Selectable colours / tags | `colorOptions` / `tagOptions` in `src/constants/optionsBank.jsx` |
| Name → colour/season/tag detection | `detectFromName` in `uploadHelpers.jsx` |
| Other words for a colour ("beige" → Cream) | `COLOR_NAME_ALIASES` in `uploadHelpers.jsx` |
| Plain/Patterned rule | the `styles` effect in `addUpdateClothes.jsx` |
| Style quiz questions (the colour and pattern grid, smart and casual...) | `core/constants/styleQuizOptions.js`, steps in `core/styleQuiz/quizSteps.js` |
| Role rules (never / always / decided) | `server/constants/compatibilityRules.js` |
| Which outers are outer outers, neutral coat colours, their score cap | `server/constants/outerLayers.js` |
| Colour level the one colour + one fabric block starts at | `ONE_COLOUR_FABRIC_BLOCK_FROM_LEVEL` in `server/constants/proportions.js` |
| Pair compatibility and baseline scores | `server/constants/matrices/<gender>.js` |
| Tops that need layering / onepieces that need a top | `server/constants/requiresLayering.js` |
| Outfit score blend, lowest pair score, colour-count (per palette mark) / palette tier / bright-piece / Black-and-White / pattern echo scores, single-item / user-made scores, learning steps | `server/constants/scoring.js` |
| The colour rules themselves (bright pieces, Black and White, calmest palette mark, caps) | `server/services/colourLevelService.js` |
| Blue jeans: which pieces count, their blues, the misfit score cap | `server/constants/jeansRules.js`, `server/services/jeansRule.js` (used by `colourLevelService`, `patternLevelService`, `outfitScoreService.jeansScoreCap`) |
| Allowed outfit shapes | `server/constants/outfitShapes.js` |
| Colour palettes, their tiers, marks and levels (1-5), colour caps per mark, bright and quiet colours | `shared/colorPalettes.json` (loaded by `server/utils/colorPalettes.js` and `core/utils/colourPalettes.js`) |
| Pattern list | `shared/patterns.json` (the item form and the analysis read it); definitions for the photo analysis in `server/constants/analysisDefinitions.js` |
| Pattern groups, pair levels, piece limits, colour-rule levels | `server/constants/patternRules.js` (rules in `server/services/patternLevelService.js`) |
| Colour families for the pattern rules | `patternColourFamilies` in `shared/colorPalettes.json` |
| Style grid messages | `STYLE_GRID_MESSAGES` in `core/constants/styleQuizOptions.js` |
| Search limits and best-N | `MAX_POOL_SIZE_PER_ROLE`, `MAX_COMBINATIONS_EXPLORED`, `SEARCH_TIME_LIMIT_MS`, `MAX_NEW_MATCHES_PER_ITEM` in `matchService.js` |
| Lowest pair blend / colour and final score an automatic outfit is saved at, lowest single pair | `MIN_TYPE_SCORE` / `MIN_AUTO_SCORE` / `MIN_PAIR_SCORE` in `server/constants/scoring.js` |
| Time kept for saving / save chunk size | `SAVE_RESERVE_MS`, `INSERT_CHUNK_SIZE`, `INSERT_STOP_MARGIN_MS` in `matchService.js` |
| Default gender when missing | `DEFAULT_GENDER` in `matchScoreService.js` |
| Top layering rules (2.6) | woman / unisex matrices; `UNDER_DRESS_TOPS`, `DRESSES`, `SLEEVELESS_TYPES` in `server/constants/proportions.js` |
| Outfits arranged by hand (Build / Edit outfit and the Plan tab's build, `OutfitBuilder.jsx`: move / resize / layer pieces, `Match.layout`; saving sets `userEdited`) | `shared/outfitLayout.json`, `core/outfits/outfitLayout.js`, `server/services/outfitLayoutService.js` (`PUT /match/:id/layout`), `mobile/src/components/outfits/ArrangeCanvas.jsx`, drawn by `OutfitImages.jsx` |
| Outfit backgrounds and stickers (built into the app; only ids saved - `Match.background`, `sticker:<id>` layout keys) | `mobile/src/components/outfits/decorations.js` (the catalogue - add new ones here; pictures in `mobile/assets/decorations`), `OutfitBackground.jsx`, picked in `OutfitBuilder.jsx` (Clothes / Backgrounds / Stickers); the user's own stickers and backgrounds (Mine chips: stickers cut out on the phone, backgrounds cropped 3:4; kept only on the phone, `my-` / `mybg-<time>` ids) in `mobile/src/platform/myDecorations.js`; ids checked by `outfitLayoutService.js` `cleanBackground` / `decorationId` |
| Words on outfits and turning (layout pieces `text:<id>` with `text` / `font` / `colour`; `r` turn for stickers and words) | fonts + colours `mobile/src/components/outfits/words.js` (ids also in `shared/outfitLayout.json` `fonts` / `textColours` - the server only accepts those), writing them `WordsSheet.jsx`, drawn in `ArrangeCanvas.jsx` (twist to turn, double-tap to edit) and `OutfitImages.jsx`; rules `outfitLayoutService.js` |
| Today page weights, tiers and cap | `server/constants/todayOutfits.js` |
| Today-only points: favourite item | `FAVOURITE_ITEM_BONUS` in `server/constants/todayOutfits.js`, logic in `server/services/todayScoreService.js` (7.1) |
| Season flags: season temperature bands, season-named types | `server/constants/seasonality.js`, logic in `server/services/seasonalityService.js` (3.8) |
| Fabrics and their seasons | `shared/fabrics.json` |
| Palette seasons | `seasons` in `shared/colorPalettes.json` |
| Today's weather messages (noneFit / someFit) | `shared/todayMessages.json` |
| Days a rejected outfit is held back / places it's kept out of | `REJECTION_COOLDOWN_DAYS` / `REJECTED_OUTFIT_TOP_GAP` in `server/constants/scoring.js` |
| Too hot / too cold shift, mismatch penalty | `TEMPERATURE_FEEDBACK_SHIFT`, `LEARNING_DELTAS.mismatched` in `server/constants/scoring.js` (7.3) |
| Favourite score | `FAVOURITE_SCORE` in `src/utils/matchScore.js` |
| Temperature numbers | `server/constants/temperatureGroups.js`, see `temperature-ranges.md` |
| Remove the temporary score display | see 7.5 |
| One-off database updates | `server/scripts/`, see Part 11 |

Tests: `server/specs/` (`matchService`, `matrixService`,
`outfitScoreService`, `outfitEvaluator`, `styleColorService`,
`matchScoreService`, `matchScoreBaseline`, `matchRejectionService`, `seasonalityService`, `todaySelectionService`,
`mismatchRules`, `temperatureFeedbackService`,
`matchRefreshService`, `matchProtection`,
`presetTemperatureService`,
`temperatureService`,
`colorPalettes`). Run them with `cd server && node --test specs/*.spec.js`.
