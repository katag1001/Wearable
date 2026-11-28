// server/constants/analysisPrompt.js
//
// The wording sent to Gemini when a new item's photo is analysed - the
// rules for each field. services/analysisPrompt.js puts it together with
// the lists and their definitions (constants/analysisDefinitions.js,
// shared/colors.json, shared/fabrics.json) and the answer's schema. Change
// PROMPT_VERSION (constants/itemAnalysis.js) after editing.

const INTRODUCTION = `You are cataloguing one piece from a person's own wardrobe, from a photo, for an outfit-matching app. The photo comes after these instructions. Fill in every field of the answer. If the piece is shown on a plain light grey background, that background is not part of it.`;

const ITEM_COUNT = `itemCount - "one" for a single garment or pair of shoes (worn, hung or laid flat - ignore the person, hanger and background); "multiple" for two or more separate items shown as equal subjects (a person wearing a whole outfit counts as "multiple" unless one piece is clearly the focus); "none" for no clothing or footwear. Fill in the other fields either way.`;

// Written before the type: describing the shape first helps the choice
// (and shows why when it's wrong).
const PIECE_DESCRIPTION = `pieceDescription - before choosing its type, describe the piece in one line: what it is, where it ends (hip, thigh, knee, ankle), its neckline and sleeves or straps, its fit and its fabric. E.g. "button-front collared shirt ending at the hip, long sleeves, crisp cotton". Look at how a laid-flat piece would sit on a body: a top has a neckline, sleeves or straps; a skirt or trousers have a waistband.`;

const KIND_AND_SUBTYPE = `kind - "clothing" or "footwear".
subtype - the type from the lists below that matches your pieceDescription (for footwear, from the footwear list). Read each type's definition and pick the one that fits best; where two are close, the definitions say how to tell them apart. Jumpers and cardigans always have long sleeves - a short-sleeved or sleeveless knit is not a jumper or cardigan.`;

const PATTERN = `pattern - one from the list below, by its definition. For footwear, "Plain" unless the shoe is clearly printed. Where two look alike, size decides: a pin stripe is fine and a bold stripe wide; a small dot or floral is small and close-set, a bold one large; a check is small and regular, a plaid large or multi-coloured, and houndstooth is the jagged check. Name the animal print by its animal.`;

const FABRIC = `fabric - the piece's main fabric, from the list below, judged by how it looks: its surface, weave or knit, sheen, drape and creasing. Choose the fabric most of the piece is made of, not trims or linings. If you can't tell, answer "Not sure". Satin / silky needs a clear sheen or a fluid drape - don't choose it for a matte dark piece.`;

// Where the piece ends, where it sits, off the shoulder and sleeves - used by
// the proportion rules (services/proportionRules.js).
const LENGTH = `length - tops, outerwear, dresses, jumpsuits and playsuits: where the piece ends on the body when worn. Cropped (above the natural waist), Waist, Hip, Thigh, Knee, Calf (below the knee), Ankle. Use the same end point you gave in pieceDescription. For bottoms and footwear, "Not applicable".`;

const RISE = `rise - trousers, jeans, shorts and skirts only: where the waistband sits. Low (on the hips, below the belly button), Mid (around the belly button), High (at or above the natural waist). For anything else, "Not applicable".`;

const OFF_SHOULDER = `offShoulder - true only if the neckline sits below the shoulders and leaves them bare (bardot, off-the-shoulder, one-shoulder). A wide neckline that still sits on the shoulders is false. Always false for bottoms and footwear.`;

const SLEEVES = `sleeves - tops, dresses, jumpsuits and playsuits: Sleeveless (no sleeves at all - straps, a halter, strapless or a sleeveless cut), Big (big, full sleeves: puffed, balloon, bishop, billowy, bell or flutter) or Regular (any other sleeves, short or long - fitted or slightly loose). For bottoms, outerwear and footwear, "Not applicable".`;

// Colours: names only (lighting causes most colour mistakes, so long
// definitions don't help), except the two Gemini mixes up.
const COLOURS = `colors - the piece's colours from this list, main colour first. Add a second or third only for a separate part of the design (a print, stripes, a contrasting panel or trim). Shadows, sheen, creases and fading are the same colour. Denim: light wash is Light Blue, mid or dark wash is Dark Blue.`;

const COLOUR_NOTES = {
  "Dark Red": "deep red with no purple - brick, crimson, oxblood",
  "Burgundy": "dark red with a clear purple tint - wine, plum",
};

// Graded (2026-11-26): "typical" become the item's tags, "possible" its
// possibleTags - which count for people who mix more (services/occasionTagService.js).
const OCCASIONS = `occasions - one answer for EVERY occasion below:
- "typical": this piece is a natural, everyday choice for it - something people there commonly wear, that you'd suggest without a second thought.
- "possible": it can work there with the right styling or for some people - dressed up with smarter pieces, dressed down on purpose, or for someone with a relaxed or fashion-forward style - but most people wouldn't reach for it.
- "no": it doesn't suit it, it's clearly too dressy or too casual for the setting, or you're unsure.
Judge the piece in the photo, not its category: two pieces of the same type can suit different occasions. Most pieces are typical for a handful of occasions and possible for a few more, not most of them. At least one must be typical.
Each occasion has its setting, pieces that fit it and pieces that don't - these are examples to judge by, not complete lists.`;

// From the user's own corrections in testing.
const OCCASION_EXAMPLES = [
  "A simple cami or crop top is typical for Comfy casual - with an easy skirt or trousers it's a relaxed outfit.",
  "A slouchy knit, worn with drawstring linen, is typical for Comfy casual and only possible for Elevated everyday.",
  "A cami worn with wide-leg jeans is typical for Elevated everyday and only possible for Smart casual.",
  "A halter top is typical for Errands.",
];

const NAMES = `name - a short name, 2 to 4 words, in sentence case: the main colour, at most one stand-out detail, and the everyday word for the piece. E.g. "Cream linen trousers", "Navy striped jumper", "Black ankle boots". No brands.
specificName - a longer name, 3 to 6 words, that adds one more detail to tell it apart from similar pieces (fabric, neckline, sleeves, fit, trim). E.g. "Cream drawstring linen trousers". It must differ from name.`;

// The follow-up question when no occasion was answered true.
const CLOSEST_OCCASION = `None of the occasions were answered typical for the piece in this photo, but every piece needs at least one. Which single occasion below suits it best? The photo comes after this list.`;

module.exports = {
  INTRODUCTION,
  ITEM_COUNT,
  PIECE_DESCRIPTION,
  KIND_AND_SUBTYPE,
  PATTERN,
  FABRIC,
  LENGTH,
  RISE,
  OFF_SHOULDER,
  SLEEVES,
  COLOURS,
  COLOUR_NOTES,
  OCCASIONS,
  OCCASION_EXAMPLES,
  NAMES,
  CLOSEST_OCCASION,
};
