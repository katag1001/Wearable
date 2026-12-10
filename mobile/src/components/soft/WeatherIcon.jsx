// A Feather icon for the day's WMO weather code, in place of the emoji
// core/weather/weatherCodes.js gives the web. Nothing for a missing code.
//
// LOOK-LOG #7: `rainbow` (new) draws the same Feather shape as SVG lines
// filled with the weatherRainbow gradient (a font icon can't take a
// gradient). Without it, unchanged.

import Feather from "@expo/vector-icons/Feather";
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Polyline, Stop } from "react-native-svg";

import { ink, weatherRainbow } from "../../theme/soft";

const iconFor = (code) => {
  if (code <= 2) return "sun";
  if (code <= 48) return "cloud";
  if (code <= 67) return "cloud-rain";
  if (code <= 77) return "cloud-snow";
  if (code <= 82) return "cloud-drizzle";
  if (code <= 86) return "cloud-snow";
  return "cloud-lightning";
};

// LOOK-LOG #7 (new): Feather's own shapes (24 x 24, 2px round lines).
const RAIN_CLOUD = "M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25";
const SHAPES = {
  sun: (
    <>
      <Circle cx="12" cy="12" r="5" />
      <Line x1="12" y1="1" x2="12" y2="3" />
      <Line x1="12" y1="21" x2="12" y2="23" />
      <Line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <Line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <Line x1="1" y1="12" x2="3" y2="12" />
      <Line x1="21" y1="12" x2="23" y2="12" />
      <Line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <Line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </>
  ),
  cloud: <Path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" />,
  "cloud-rain": (
    <>
      <Line x1="16" y1="13" x2="16" y2="21" />
      <Line x1="8" y1="13" x2="8" y2="21" />
      <Line x1="12" y1="15" x2="12" y2="23" />
      <Path d={RAIN_CLOUD} />
    </>
  ),
  "cloud-snow": (
    <>
      <Path d="M20 17.58A5 5 0 0 0 18 8h-1.26A8 8 0 1 0 4 16.25" />
      <Line x1="8" y1="16" x2="8.01" y2="16" />
      <Line x1="8" y1="20" x2="8.01" y2="20" />
      <Line x1="12" y1="18" x2="12.01" y2="18" />
      <Line x1="12" y1="22" x2="12.01" y2="22" />
      <Line x1="16" y1="16" x2="16.01" y2="16" />
      <Line x1="16" y1="20" x2="16.01" y2="20" />
    </>
  ),
  "cloud-drizzle": (
    <>
      <Line x1="8" y1="19" x2="8" y2="21" />
      <Line x1="8" y1="13" x2="8" y2="15" />
      <Line x1="16" y1="19" x2="16" y2="21" />
      <Line x1="16" y1="13" x2="16" y2="15" />
      <Line x1="12" y1="21" x2="12" y2="23" />
      <Line x1="12" y1="15" x2="12" y2="17" />
      <Path d={RAIN_CLOUD} />
    </>
  ),
  "cloud-lightning": (
    <>
      <Path d="M19 16.9A5 5 0 0 0 18 7h-1.26a8 8 0 1 0-11.62 9" />
      <Polyline points="13 11 9 17 15 17 11 23" />
    </>
  ),
};

const RainbowIcon = ({ name, size }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Defs>
      {/* Across the whole icon, not each line's own box - a straight line
          has no width or height to spread a gradient over. */}
      <LinearGradient
        id="weatherRainbow"
        gradientUnits="userSpaceOnUse"
        x1="0"
        y1="0"
        x2="24"
        y2="24"
      >
        {weatherRainbow.map((colour, i) => (
          <Stop key={colour} offset={i / (weatherRainbow.length - 1)} stopColor={colour} />
        ))}
      </LinearGradient>
    </Defs>
    <G
      fill="none"
      stroke="url(#weatherRainbow)"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {SHAPES[name]}
    </G>
  </Svg>
);

export const WeatherIcon = ({ code, size = 20, color = ink.soft, rainbow = false }) => {
  if (typeof code !== "number") return null;

  if (rainbow) return <RainbowIcon name={iconFor(code)} size={size} />;

  return <Feather name={iconFor(code)} size={size} color={color} />;
};
