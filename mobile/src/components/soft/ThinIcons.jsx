// EDIT-BUTTON (new): thin-line icons, drawn with react-native-svg so the
// line can be thinner than the icon fonts allow (their outlines are fixed).
// Shaped like an @expo/vector-icons set - { name, size, color } - so it
// goes straight into IconButton's `iconSet`. Shapes from Lucide (ISC
// licence), drawn on a 24 x 24 grid. Today's card corner: the broken heart
// and the pencil. MENU-ICONS: the broken heart menu's thumbs down, sun and
// snowflake too; the + menu's camera, photos and shirt (ADD-MENU-ICONS).

import Svg, { Path } from "react-native-svg";

// The line's thickness on the 24 grid (Lucide's own is 2).
const STROKE = 1.4;

const PATHS = {
  // THIN-HEART: the favourite heart, outline and (heart-filled) filled.
  heart: ["M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"],
  "heart-filled": ["M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"],
  "heart-broken": [
    "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z",
    "m12 13-1-1 2-2-3-3 2-2",
  ],
  "thumbs-down": [
    "M17 14V2",
    "M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z",
  ],
  sun: [
    "M16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0",
    "M12 2v2",
    "M12 20v2",
    "m4.93 4.93 1.41 1.41",
    "m17.66 17.66 1.41 1.41",
    "M2 12h2",
    "M20 12h2",
    "m6.34 17.66-1.41 1.41",
    "m19.07 4.93-1.41 1.41",
  ],
  snowflake: [
    "M2 12h20",
    "M12 2v20",
    "m20 16-4-4 4-4",
    "m4 8 4 4-4 4",
    "m16 4-4 4-4-4",
    "m8 20 4-4 4 4",
  ],
  camera: [
    "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z",
    "M15 13a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
  ],
  images: [
    "M18 22H4a2 2 0 0 1-2-2V6",
    "m22 13-1.296-1.296a2.41 2.41 0 0 0-3.408 0L11 18",
    "M14 8a2 2 0 1 1-4 0a2 2 0 1 1 4 0",
    "M8 2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z",
  ],
  shirt: [
    "M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z",
  ],
  pencil: [
    "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z",
    "m15 5 4 4",
  ],
};

// THIN-HEART: these are filled with the colour as well as outlined.
const FILLED = new Set(["heart-filled"]);

export const ThinIcons = ({ name, size, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {(PATHS[name] ?? []).map((d) => (
      <Path
        key={d}
        d={d}
        stroke={color}
        fill={FILLED.has(name) ? color : "none"} // THIN-HEART
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ))}
  </Svg>
);
