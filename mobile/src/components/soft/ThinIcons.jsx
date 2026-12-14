// EDIT-BUTTON (new): thin-line icons, drawn with react-native-svg so the
// line can be thinner than the icon fonts allow (their outlines are fixed).
// Shaped like an @expo/vector-icons set - { name, size, color } - so it
// goes straight into IconButton's `iconSet`. Shapes from Lucide (ISC
// licence), drawn on a 24 x 24 grid. Today's card corner: the broken heart
// and the pencil.

import Svg, { Path } from "react-native-svg";

// The line's thickness on the 24 grid (Lucide's own is 2).
const STROKE = 1.4;

const PATHS = {
  "heart-broken": [
    "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z",
    "m12 13-1-1 2-2-3-3 2-2",
  ],
  pencil: [
    "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z",
    "m15 5 4 4",
  ],
};

export const ThinIcons = ({ name, size, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {(PATHS[name] ?? []).map((d) => (
      <Path
        key={d}
        d={d}
        stroke={color}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ))}
  </Svg>
);
