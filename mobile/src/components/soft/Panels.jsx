// The homepage's two milk panels (context/visual-language.md): the top one
// runs up under the status bar and is rounded along its bottom edge; the
// bottom one is its mirror image and fills the rest of the screen. Put
// them in a SoftScreen with `scroll={false}`, `edges={[]}` and
// `panelPage` as its contentStyle, so the atmosphere shows between them
// and in their rounded corners.

import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { boxEdge, radii, shadows, space, surface, topPanelGlow } from "../../theme/soft";

// LOOK-LOG #7 (new): a faint glow of bubble colour on the panel's right
// (topPanelGlow), clipped to the panel's corners, behind its content.
const PanelGlow = () => (
  <View style={styles.glow} pointerEvents="none">
    <Svg width="100%" height="100%">
      <Defs>
        {topPanelGlow.patches.map((patch, i) => (
          <RadialGradient
            key={patch.colour}
            id={`panelGlow${i}`}
            cx={patch.cx}
            cy={patch.cy}
            r={patch.r}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor={patch.colour} stopOpacity={topPanelGlow.strength} />
            <Stop offset="1" stopColor={patch.colour} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      {topPanelGlow.patches.map((patch, i) => (
        <Rect key={patch.colour} width="100%" height="100%" fill={`url(#panelGlow${i})`} />
      ))}
    </Svg>
  </View>
);

// LOOK-LOG #7: `glow` (new) adds PanelGlow - Today only for now.
export const TopPanel = ({ style, glow = false, children }) => {
  const insets = useSafeAreaInsets();

  // LOOK-LOG #2: the space under the status bar was space.pageTop (18).
  return (
    <View
      style={[styles.top, { paddingTop: insets.top + space.sm }, style]}
    >
      {glow ? <PanelGlow /> : null}
      {children}
    </View>
  );
};

export const BottomPanel = ({ style, children }) => (
  <View style={[styles.bottom, style]}>{children}</View>
);

// The page under the panels: no gutter of its own (the panels run edge to
// edge and keep the gutter inside), and the gap the atmosphere shows in.
export const panelPage = {
  paddingHorizontal: 0,
  paddingTop: 0,
  paddingBottom: 0,
  gap: space.sm,
};

const styles = StyleSheet.create({
  // Square at the top, rounded along its bottom edge.
  top: {
    paddingHorizontal: space.gutter,
    paddingBottom: space.sm, // LOOK-LOG #2: was space.md (18)
    gap: space.xs, // LOOK-LOG #2: was space.sm (12)
    backgroundColor: surface.milk,
    borderBottomLeftRadius: radii.milkPanel, // MILK-CORNERS: was radii.topPanel (8)
    borderBottomRightRadius: radii.milkPanel, // MILK-CORNERS: was radii.topPanel (8)
    boxShadow: shadows.topPanel, // LOOK-LOG #3: was ...boxEdge (the soft shadow)
    // LOOK-LOG #3: above the page under it, so its shadow shows.
    zIndex: 1,
  },
  // LOOK-LOG #7 (new): fills the panel, its corners clipped to match.
  glow: {
    ...StyleSheet.absoluteFill,
    borderBottomLeftRadius: radii.milkPanel, // MILK-CORNERS: was radii.topPanel (8)
    borderBottomRightRadius: radii.milkPanel, // MILK-CORNERS: was radii.topPanel (8)
    overflow: "hidden",
  },
  // The mirror image: rounded along its top edge.
  // OVERHAUL #31: no longer a panel - as on Today, the content sits
  // straight on the atmosphere (white cards on it). Was backgroundColor
  // surface.milk, radii.sheet top corners and ...boxEdge.
  bottom: {
    flex: 1,
    paddingHorizontal: space.gutter,
    paddingTop: space.md,
    paddingBottom: space.sm,
    gap: space.sm,
  },
});
