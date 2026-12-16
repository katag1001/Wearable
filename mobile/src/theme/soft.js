// The soft visual language (context/visual-language.md): colours, type,
// spacing, radii, shadows and motion. This is the one place to change how
// the app looks - every colour, font and text size starts here.
// ./tokens.js maps the app's everyday token names onto it.

import { Easing, StyleSheet } from "react-native";

// Ink is a deep plum-grey, never black. Pearl sits behind clothes and
// swatches only: a warm white with no hue, so garments read true.
// LOOK-LOG #3: ink is now a neutral near-black and greys (mock-up C).
export const ink = {
  main: "#1C1C1C", // LOOK-LOG #3: was "#3B3545"
  soft: "#5E5E5E", // LOOK-LOG #3: was "#6A6374"
  muted: "#8E8E8E", // LOOK-LOG #3: was "#A29BAA"
};

export const surface = {
  milk: "#FCFAFB",
  pearl: "#FAF8F6",
  white: "#FFFFFF",
  // Translucent white over the atmosphere (cards, bubbles).
  veil: "rgba(255, 255, 255, 0.62)",
  // LOOK-LOG #3 (new): a plain page with no atmosphere (Today).
  page: "#FFFFFF",
};

// LOOK-LOG #3 (new): a thin dividing line (the tab bar's top edge).
export const lines = {
  hairline: "#E4E1DC",
};
// Each hue has a job: blush = loved/worn, lavender = the app (focus,
// selection), sky = cold, mint = fresh/success, peach = warm.
// Washes fill large areas; mids are for small accents only.
export const wash = {
  blush: "#FBEFF3",
  lavender: "#F3EFFA",
  sky: "#ECF1FA",
  mint: "#EEF6F3",
  peach: "#FBF1EB",
};

export const mid = {
  blush: "#E9B8CB",
  lavender: "#C6B6E6",
  sky: "#AFC3E6",
  mint: "#B5D6CA",
  peach: "#EDC6B2",
};

// Deeper siblings for icon-sized accents that need contrast on the pale
// page (filled stars, the wear heart).
export const deep = {
  blush: "#C27C97",
  lavender: "#8E7BB8",
};

// A hex colour at `alpha` (0-1) as rgba, so faded versions of a colour
// still come from the one place it's defined.
export const fade = (hex, alpha) => {
  const [r, g, b] = [1, 3, 5].map((start) =>
    parseInt(hex.slice(start, start + 2), 16)
  );

  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

// A hex colour at `alpha` as it looks laid over white, as a solid colour -
// for fills that must read flat whatever is behind them.
export const onWhite = (hex, alpha) =>
  `#${[1, 3, 5]
    .map((start) => {
      const channel = parseInt(hex.slice(start, start + 2), 16);

      return Math.round(channel * alpha + 255 * (1 - alpha))
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;

// Colours by job. Components use these (or ./tokens.js, built on them)
// rather than naming a hue, so recolouring a job happens here only.

// The app's own colour (lavender): what's selected or focused, the main
// button, the active tab, switch tracks, slider thumbs, quiet placeholder
// fills and faint lines.
export const accent = {
  wash: wash.lavender,
  mid: mid.lavender,
  deep: deep.lavender,
};

// LOOK-LOG #3 (new): the tiny bubble-coloured dot under the active tab's
// icon (soft/TabIcon).
export const tabDot = {
  size: 5,
  colour: accent.mid,
};

// LOOK-LOG #3 (new): Today's row of dots under the outfit (today/OutfitDots):
// one per outfit, the one on show a short dark bar.
export const outfitDots = {
  size: 5,
  // LOOK-LOG #15: back to 16 (#6 made it 22 for the rainbow).
  currentWidth: 16,
  gap: 7,
  colour: "#CFCBC5",
  current: ink.main,
  // LOOK-LOG #6 (new): the current outfit's bar is the bubble rainbow,
  // left to right (was the plain `current` colour).
  currentRun: [mid.blush, mid.lavender, mid.sky, mid.mint, mid.peach],
};

// Loved / worn (blush): the wear heart, and Today's round buttons when
// they light up.
export const loved = {
  wash: wash.blush,
  mid: mid.blush,
  deep: deep.blush,
};

// The hearts: a favourite's filled heart (ui/FavouriteHeart), and the
// round wear button once the outfit is worn (today/ActionButton's
// `active`) - filled in the blush mid with a white heart.
export const hearts = {
  favourite: ink.main, // OVERHAUL #5: was mid.blush
  worn: ink.main, // OVERHAUL #10: was mid.blush
  wornIcon: surface.white,
};

// Every temperature slider's track (ui/PointSlider, ui/RangeSlider), cold
// to warm.
export const temperatureRun = [mid.sky, mid.mint, mid.peach];

// The other 1-5 scales' track (formality mixing, trends): the app's own colour,
// flat - cold and warm mean nothing there.
// OVERHAUL #35: ink (was accent.mid x3, lavender). The temperature run
// keeps its colours - it shows cold to warm.
export const scaleRun = [ink.main, ink.main, ink.main];

// The icon circles on the big choice cards (ui/ActionCard).
export const choiceTints = {
  addItem: accent.wash,
  buildOutfit: loved.wash,
  takePhoto: accent.wash,
  choosePhoto: wash.sky,
  // A planned day's three ways in (the Plan tab's dots) - Profile's darker
  // menu shades.
  recommendOutfits: accent.mid,
  buildOwnOutfit: loved.mid,
  searchOutfits: mid.sky,
};

// The Plan tab's date strip (components/plan/DateStrip): the day cells,
// the picked day's fill and the dot under a planned day.
// OVERHAUL #21: the picked day is ink with white words, the planned dot
// ink (white on the picked day), and days get a hairline edge (were
// selected accent.wash, plannedDot accent.deep, no edge).
export const calendarTints = {
  day: surface.white,
  edge: lines.hairline,
  // PLAN-LOOK: the soft lavender of the tab bubble, with dark words and
  // dot on it (were ink.main and surface.white).
  selected: fade(accent.mid, 0.55), // lighter: was accent.mid at full
  selectedText: ink.main,
  // PLAN-LOOK: the app's lavender, like the active tab's dot (was ink.main).
  plannedDot: accent.mid,
};

// The dots on the app's notes (soft/NoteRow): Today's tights note is for
// the cold (sky), trends and plain news are the app's own (accent),
// success is fresh (mint) and errors are rose-clay.
export const noteTints = {
  tights: mid.sky,
  trend: accent.mid,
  // A collection's outfit that doesn't fit today's weather.
  weather: mid.peach,
  info: accent.mid,
  success: mid.mint,
  error: "#9A4E5C",
};

// The dots on Profile's menu boxes (ui/ListRow).
export const menuTints = {
  weekly: mid.sky,
  style: loved.mid,
  settings: accent.mid,
  tour: mid.mint,
  account: mid.peach, // ACCOUNT
};

// The ring around a selected tile (soft/SelectionHalo): one plain colour.
// OVERHAUL #4: ink, not lavender (ring was accent.mid). The tick is an
// ink square with a white check (ui/SelectedTick).
export const selection = {
  ring: ink.main,
  ringWidth: 2,
  tickFill: ink.main,
  tickIcon: surface.white,
  tickEdge: lines.hairline,
};

// The full iridescent run - bubbles.
export const iridescent = [mid.blush, mid.lavender, mid.sky, mid.mint, mid.peach];

// The Atmosphere's colours: the bubble colours as they are.
export const atmosphereColours = mid;

// The Atmosphere's mix: how many of its 12 patches each hue gets, and how
// strongly they show. Mostly sky and lavender, so the page reads soft
// purply-blue, with some mint through it; one faint patch each of blush
// and peach keeps a hint of the rainbow without turning it red.
export const atmosphereMix = {
  sky: { patches: 4, strength: 1.1 },
  lavender: { patches: 3, strength: 0.9 },
  mint: { patches: 3, strength: 0.8 },
  blush: { patches: 1, strength: 0.45 },
  peach: { patches: 1, strength: 0.35 },
};

export const semantic = {
  error: noteTints.error,
  errorWash: wash.blush,
  success: "#52705F",
  successWash: wash.mint,
};

// DANGER-BUTTON (new): a destructive button (ui/Button variant "danger" -
// the item page's Delete): see-through, with its edge, label and trash
// icon in a light red - lighter than the error rose-clay (#9A4E5C, which
// it used first). (Was a pale red fill #F8E1E1, edge #E8B9B9.)
const dangerRed = "#D9686E";

export const danger = {
  fill: "transparent",
  edge: dangerRed,
  ink: dangerRed,
};

// Family names as loaded in app/_layout.jsx.
export const fonts = {
  light: "Inter_300Light",
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  serifItalic: "InstrumentSerif_400Regular_Italic",
};

// Every text size in the app, smallest to largest.
export const textSizes = {
  xxxs: 10, // LOOK-LOG #3: new (tab labels)
  xxs: 11,
  xs: 12,
  sm: 13,
  md: 14,
  base: 15,
  lg: 16,
  xl: 17,
  h6: 18, // LOOK-LOG #2: was 19 (#1 added it)
  h5: 20,
  h4: 22,
  h3: 24,
  h2: 26,
  h1: 30,
};

// Light spaced capitals: Today's tag and season line, text actions and
// chip labels.
const SMALL_CAPS = {
  fontFamily: fonts.light,
  fontSize: textSizes.xxs, // LOOK-LOG #1: was textSizes.xs (12)
  lineHeight: 18,
  letterSpacing: 1.4,
  textTransform: "uppercase",
  color: ink.soft,
};

export const type = {
  // The top line of every tab page (components/soft/PageHeader).
  pageTitle: {
    fontFamily: fonts.light,
    fontSize: textSizes.h4, // LOOK-LOG #2: was textSizes.h5 (20); #1: was textSizes.h2 (26)
    lineHeight: 28, // LOOK-LOG #2: was 26; #1: was 32
    letterSpacing: -0.3,
    color: ink.main,
  },
  // The "(24)" after a page title - much smaller than the title itself.
  pageCount: {
    fontFamily: fonts.light,
    fontSize: textSizes.sm,
    letterSpacing: 0,
    color: ink.muted,
  },
  // Small spaced capitals: field labels, step counts, loading text.
  eyebrow: {
    fontFamily: fonts.light,
    fontSize: textSizes.xxs,
    letterSpacing: 2.4,
    textTransform: "uppercase",
    color: ink.muted,
  },
  // Paragraphs and single lines of explanation.
  body: {
    fontFamily: fonts.regular,
    fontSize: textSizes.base,
    lineHeight: 22,
    color: ink.soft,
  },
  // A bold part inside body text (spread over it).
  emphasis: {
    fontFamily: fonts.semibold,
    color: ink.main,
  },
  // Small print: slider values, scale ends, group names in tag lists,
  // placeholders and a section's line of description.
  caption: {
    fontFamily: fonts.regular,
    fontSize: textSizes.sm,
    lineHeight: 19,
    color: ink.soft,
  },
  // A day's number in the Plan tab's date strip (plan/DateStrip).
  calendarDay: {
    fontFamily: fonts.regular,
    fontSize: textSizes.xl,
    lineHeight: 22,
    color: ink.soft,
  },
  // What's typed into a text field.
  input: {
    fontFamily: fonts.regular,
    fontSize: textSizes.base,
    color: ink.main,
  },
  // Pill button labels (ui/Button).
  label: {
    fontFamily: fonts.semibold,
    fontSize: textSizes.sm,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: ink.main,
  },
  // A small secondary action drawn as plain text, like Today's tappable
  // tag line: Skip, Change, Show all, Cancel, Back, Log out (ui/TextAction).
  textAction: SMALL_CAPS,
  // The title of a stacked screen (ui/Screen) and a style quiz question:
  // the same size as Today's "Hey Katy" (pageTitle).
  screenTitle: {
    fontFamily: fonts.light,
    fontSize: textSizes.h4, // LOOK-LOG #2: was textSizes.h5 (20); #1: was textSizes.h2 (26)
    lineHeight: 28, // LOOK-LOG #2: was 26; #1: was 32
    letterSpacing: -0.3,
    color: ink.main,
  },
  // Sheets and Today's full-page choosers (shoes, feedback).
  // OVERHAUL #15: titles below a page title are Today's headline size, 18
  // (sheetTitle was h3 24 / 30, cardTitle h4 22 / 28, menuTitle and
  // sectionTitle h5 20 / 26), so a page title (22) is always the largest.
  sheetTitle: {
    fontFamily: fonts.light,
    fontSize: textSizes.h6,
    lineHeight: 24,
    color: ink.main,
  },
  // Empty states.
  cardTitle: {
    fontFamily: fonts.light,
    fontSize: textSizes.h6, // OVERHAUL #15
    lineHeight: 24,
    color: ink.main,
  },
  // The title of a page opened from another (Profile, Settings, Add
  // item...) - in its top panel or the stack header - smaller than a tab
  // page's. Then each box's name and the small-caps line under it.
  menuTitle: {
    fontFamily: fonts.light,
    fontSize: textSizes.h6, // OVERHAUL #15
    lineHeight: 24,
    color: ink.main,
  },
  menuLabel: {
    fontFamily: fonts.light,
    fontSize: textSizes.lg,
    lineHeight: 22,
    color: ink.main,
  },
  // BUBBLE-SHAPE (new): a speech-bubble menu's row (ListRow boxed={false} -
  // the + menu, Today's broken heart) - menuLabel in the regular weight,
  // so it reads black rather than grey.
  bubbleMenuLabel: {
    fontFamily: fonts.regular,
    fontSize: textSizes.lg,
    lineHeight: 22,
    color: ink.main,
  },
  menuText: {
    ...SMALL_CAPS,
    fontSize: textSizes.xxs,
    lineHeight: 16,
    letterSpacing: 1.2,
  },
  // A heading over prose (ui/SectionTitle - Settings' sections). Light,
  // like every large line.
  sectionTitle: {
    fontFamily: fonts.light,
    fontSize: textSizes.h6, // OVERHAUL #15
    lineHeight: 24,
    color: ink.main,
  },
  // Today: the weekday and temperature, and the tag and season under them.
  todayHeadline: {
    fontFamily: fonts.light,
    fontSize: textSizes.h6, // LOOK-LOG #1: was textSizes.h5 (20)
    lineHeight: 24, // LOOK-LOG #2: was 25; #1: was 26
    color: ink.main,
  },
  todaySubline: SMALL_CAPS,
  // WARDROBE-MERGE #4 (new): the Clothes | Outfits tabs (soft/PageTabs) -
  // Today's headline size; their colour comes from pageTabs.
  pageTab: {
    fontFamily: fonts.light,
    fontSize: textSizes.h6,
    lineHeight: 24,
  },
  // Chip and segment labels: Today's season line, a size smaller.
  chipLabel: {
    ...SMALL_CAPS,
    fontSize: textSizes.xxs,
    lineHeight: 16,
  },
  // A line in a note (soft/NoteRow). Regular rather than light, so it
  // reads clearly on the translucent white.
  note: {
    fontFamily: fonts.regular,
    fontSize: textSizes.sm,
    lineHeight: 17,
    color: ink.main,
  },
  // The tab bar's labels (their colour comes from the tab bar's tint).
  // Inter sits taller than the system font the bar is sized for; a fixed
  // line lifts it clear.
  tabLabel: {
    fontFamily: fonts.regular, // LOOK-LOG #3: was fonts.medium
    fontSize: textSizes.xxxs, // LOOK-LOG #3: was textSizes.xxs (11)
    letterSpacing: 1, // LOOK-LOG #3: was 0.3
    textTransform: "uppercase", // LOOK-LOG #3: new
    lineHeight: 14,
  },
};

// The app's one spacing scale, plus the page's side margin.
export const space = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 18,
  lg: 24,
  xl: 32,
  xxl: 48,
  // The page's side margin, and the space above its first line (under the
  // safe area).
  gutter: 24,
  pageTop: 18,
  // GRID-SPACING (new): the clothes / outfits / collections card grids sit
  // a little closer to the screen's edge than the page (was gutter, 24)
  // and closer together (was sm, 12).
  gridGutter: 8, // GRID-EDGE: almost touching the screen edge (was 18)
  cardGap: 6, // GRID-EDGE: was 10
};

// OVERHAUL #16: the old big corners squared off at the root, so every
// field, tile, card, sheet and dialog follows (were input 14, tile 20,
// card 28, sheet 36). pill stays for round things (dots, thumbs, swatches).
export const radii = {
  input: 4,
  tile: 8,
  card: 8,
  sheet: 8,
  pill: 999,
  // LOOK-LOG #3 (new): the top milk panel's bottom corners (was sheet, 36)
  // and the squarer buttons (ui/Button's solid and outline).
  topPanel: 8,
  // MILK-CORNERS (new): the top milk panel's bottom corners, a touch
  // rounder than the cards (topPanel, which the cards share).
  milkPanel: 12,
  button: 4,
};

// Plain icons (soft/IconButton): headers, close crosses and the icons in a
// photo's corner are regular; arrows in boxes, a note's cross and the
// hearts on a card are small; a tick's check and a chip's icon are tiny.
// Large stands in for a photo (the tour's sample outfit).
export const iconSizes = {
  large: 72,
  // A quiet picture on an empty spot (Build outfit's hanger).
  medium: 44,
  regular: 24,
  small: 18,
  tiny: 14,
};

// The breathing bubble (soft/BubbleLoader) when it isn't filling a page:
// inside a button or on a photo still loading (small), or in a list's
// footer, a row or a sheet (medium).
export const loaderSizes = {
  small: 28,
  medium: 40,
};

// Squircle corners on iOS (ignored on Android).
export const continuous = { borderCurve: "continuous" };

// OVERHAUL #14: neutral black shadows, the strength of the card shadow
// (were plum: SOFT "0px 8px 24px rgba(46, 40, 56, 0.06)", LIFTED
// "0px 16px 40px rgba(46, 40, 56, 0.08)"). Every soft/raised/boxEdge
// shadow follows.
const SOFT = "0px 4px 16px rgba(0, 0, 0, 0.10)"; // SHADOW-UP: was 0.08
const LIFTED = "0px 10px 28px rgba(0, 0, 0, 0.14)"; // SHADOW-UP: was 0.12
const TAB_ICON = `0px 4px 14px ${fade(accent.mid, 0.35)}`;

// Nothing is outlined - no borders, rims or inset lines anywhere, so every
// fill reaches its edge. Things stand out by their drop shadow alone.
export const shadows = {
  soft: SOFT,
  // Cast upwards, by the tab bar.
  // TAB-SHADOW: the top milk panel's shadow (topPanel), cast upwards.
  // Was "0px -6px 24px rgba(46, 40, 56, 0.05)" (SHADOW-UP: was 0.04).
  tabBar: "0px -6px 22px rgba(0, 0, 0, 0.12)",
  // The accent glow under the active tab icon.
  tabIcon: TAB_ICON,
  // Raised: buttons and every box (house boxes, outfit and item cards,
  // tiles).
  raised: SOFT,
  // A text field while typing in it: a soft accent glow, no ring.
  focus: `0px 8px 22px ${fade(accent.mid, 0.45)}`,
  // A slider's thumb: lifted.
  thumb: LIFTED,
  // The active tab's bubble: the accent glow.
  tabBubble: TAB_ICON,
  // The round select tick on an outfit card.
  tick: SOFT,
  // LOOK-LOG #3 (new): the top milk panel, lifted off the white page (it
  // used boxEdge, the soft shadow).
  topPanel: "0px 6px 22px rgba(0, 0, 0, 0.12)", // SHADOW-UP: was 0.10
  // LOOK-LOG #5 (new): Today's outfit card, and the cards peeking out
  // under it (today/OutfitStack).
  outfitCard: "0px 4px 16px rgba(0, 0, 0, 0.10)", // SHADOW-UP: was 0.08
  // OVERHAUL #9 (new): a pull-up panel, cast upwards (it used boxEdge,
  // the plum soft shadow).
  pullUp: "0px -6px 22px rgba(0, 0, 0, 0.12)", // SHADOW-UP: was 0.10
};

// LOOK-LOG #7 (new): a faint glow of bubble colour in the top milk panel's
// right-hand side (soft/Panels TopPanel `glow`): soft round patches, each
// at most `strength` at its centre, fading to nothing.
export const topPanelGlow = {
  strength: 0.35,
  // LOOK-LOG #8: more purply - lavender now leads (bigger, plus a second
  // deeper-lavender patch), sky and blush smaller hints at its edges. #7
  // was: lavender 88%/18% r42%, sky 70%/70% r38%, blush 100%/85% r30%.
  patches: [
    { colour: mid.lavender, cx: "86%", cy: "22%", r: "50%" },
    { colour: deep.lavender, cx: "96%", cy: "40%", r: "30%" },
    { colour: mid.sky, cx: "66%", cy: "80%", r: "26%" },
    { colour: mid.blush, cx: "100%", cy: "95%", r: "22%" },
  ],
};

// LOOK-LOG #7 (new): the rainbow weather icon (soft/WeatherIcon `rainbow`),
// top left to bottom right - deeper than the bubble mids so a thin line
// still shows on the milk.
export const weatherRainbow = [deep.blush, deep.lavender, "#7E9CCF", "#7FB5A1"];

// CARD-CORNER (new): the one corner every item and outfit card shares -
// the grids (gridCard), Today's outfit card and its stack (outfitStack),
// the outfit on its card (outfit screen, Plan, Build outfit), the item
// page's photo and the item tiles (ImageTile, Build outfit's tiles, the
// filter's items). Change it here and they all change together.
export const cardCorner = 6;

// Today's outfit card (today/outfitCardStyle): white with a thin edge.
// TODAY-ACTIONS: the card stack it sat on is gone (Today's cards are a
// carousel, outfitCarousel below) - with its inset 9, peek 7, the stack's
// shadow (outfitCard) and behindShadow (stackCard). The card's shadow is
// outfitCarousel's.
export const outfitStack = {
  fill: surface.white,
  edge: lines.hairline,
  radius: cardCorner, // CARD-CORNER: was radii.topPanel (8)
  padding: space.sm,
};

// CAROUSEL (new): Today's outfits as a row of cards
// (today/OutfitCarousel): `peek` of the previous and next card shows at
// each screen edge, `gap` between cards; a drag past `swipeShare` of a
// card moves on; `shadow` round each card (today/outfitCardStyle - every
// Today card). All the cards are the same height (sideScale, which made
// the side ones 0.92 as tall, is gone).
export const outfitCarousel = {
  peek: 30,
  gap: 12,
  swipeShare: 0.25,
  shadow: "0px 6px 22px rgba(0, 0, 0, 0.18)",
};

// TODAY-ACTIONS (new): the three round buttons at the bottom of
// Today (today/TodayActions) - Switch, Wear (bigger, in the middle) and
// Trends - white circles with the outfit card's shadow and a thin-line
// icon; Trends' badge (a new trend on the outfit) a small dot with "1".
export const todayActions = {
  fill: surface.white,
  shadow: shadows.outfitCard,
  icon: ink.main,
  wearSize: 68,
  wearIcon: 32,
  sideSize: 50,
  sideIcon: 22,
  gap: space.lg,
  badge: {
    size: 18,
    // How far it hangs over the circle's top right.
    offset: -2,
    fill: deep.lavender,
    text: surface.white,
    fontFamily: fonts.medium,
    fontSize: textSizes.xxs,
  },
  // The trend bubble's picture: across the bubble, 3:2, rounded like the
  // tiles, a pale fill while it loads.
  trendImage: {
    aspectRatio: 3 / 2,
    radius: radii.tile,
    fill: surface.pearl,
  },
  // The trend bubble's words.
  trendTitle: {
    fontFamily: fonts.medium,
    fontSize: textSizes.sm,
    color: ink.main,
  },
  trendText: {
    fontFamily: fonts.regular,
    fontSize: textSizes.sm,
    lineHeight: 18,
    color: ink.soft,
  },
};

// CARD-ICON-DISC (new): the white circle (no shadow) behind the broken
// heart and pencil on Today's card - unseen on the white card, it shows
// them up over an outfit's background.
export const cardIconDisc = {
  fill: surface.white,
  radius: radii.pill,
  padding: space.xs,
};

// WARDROBE-MERGE #2 (new): the cards in every grid (clothes, outfits,
// collections, the + card) - Today's outfit card: white, a hairline edge,
// squarer corners. ui/cardBox used surface.veil, radii.card (28) and
// shadows.raised.
export const gridCard = {
  fill: surface.white,
  edge: lines.hairline,
  radius: cardCorner, // CARD-CORNER / GRID-CORNERS: a touch squarer (was radii.topPanel, 8)
  shadow: shadows.outfitCard,
};

// WARDROBE-MERGE #3 (new): chips (ui/Chip) - small rectangles with a
// hairline edge; selected, filled ink. They were white pills (radii.pill)
// turning lilac (colors.selected) when selected.
export const chipLook = {
  radius: radii.button,
  fill: surface.white,
  edge: lines.hairline,
  selectedFill: ink.main,
  selectedLabel: surface.white,
};

// WARDROBE-MERGE #4 (new): the Clothes | Outfits tabs across the top of
// the Wardrobe page (soft/PageTabs) and the small All outfits |
// Collections switch under them.
export const pageTabs = {
  active: ink.main,
  inactive: ink.muted,
  underline: ink.main,
  underlineWidth: 2,
  smallUnderlineWidth: 1,
  edge: lines.hairline,
};

// The edge of the panels (Today's tabs, pull-up panels, sheets, dialogs)
// and text fields: the soft shadow, no border. Spread it into a style;
// change it here to change them all.
export const boxEdge = {
  boxShadow: SOFT,
};

// The house box (context/visual-language.md): every note, Profile's menu
// boxes, the choice cards, the weekly day boxes and the selection bar. Translucent white,
// rounded, the soft shadow, no border. Spread it
// into a style; change it here to change them all.
// OVERHAUL #17: the house box is now the white card (gridCard) - white, a
// hairline edge, 8 corners, the card shadow. Was radii.tile (20),
// surface.veil (translucent white) and shadows.raised, no edge.
export const houseBox = {
  borderRadius: gridCard.radius,
  ...continuous,
  backgroundColor: gridCard.fill,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: gridCard.edge,
  boxShadow: gridCard.shadow,
};

// The app tour's speech bubble (src/tour/TourOverlay): nothing dims behind
// it, so a deeper shadow than the boxes' - a close one to define its edge
// and a wide soft one to lift it.
// OVERHAUL #28: neutral (was plum rgba(46, 40, 56, 0.12)).
const BUBBLE_EDGE = "0px 1px 4px rgba(0, 0, 0, 0.14)"; // SHADOW-UP: was 0.12

export const tourBubble = {
  fill: surface.milk,
  // BUBBLE-SHAPE: the arrow is drawn in `fill` too (soft/BubbleShape), so
  // card and arrow are one shape. `arrow` (was solid white, used for it)
  // is no longer read.
  arrow: surface.white,
  // The same close shadow round the arrow's edge.
  arrowShadow: BUBBLE_EDGE,
  shadow: `${BUBBLE_EDGE}, 0px 12px 32px rgba(255, 255, 255, 0.12)`,
};

// The + tab's pop-up menu (soft/AddMenu): the same speech bubble as the
// tour's. Give it its own values here to style it apart.
export const addMenuBubble = tourBubble;

export const motion = {
  press: 200,
  panel: 320,
  screen: 450,
  easing: Easing.out(Easing.cubic),
  pressedScale: 0.97,
};

// How the weather leans the atmosphere patches (on top of atmosphereMix):
// cold days lean sky, warm days a touch warmer (blush and peach), never
// red. Mild (or no weather yet) sits in between.
const MOODS = {
  cold: { blush: 0.8, lavender: 1, sky: 1.15, mint: 0.9, peach: 0.7 },
  mild: { blush: 1, lavender: 1, sky: 1, mint: 1, peach: 1 },
  warm: { blush: 1.15, lavender: 1, sky: 0.85, mint: 0.9, peach: 1.15 },
};

export const atmosphereMood = (weather) => {
  if (!weather || typeof weather.max !== "number") return MOODS.mild;

  const average = (weather.min + weather.max) / 2;

  if (average < 10) return MOODS.cold;
  if (average > 18) return MOODS.warm;
  return MOODS.mild;
};
