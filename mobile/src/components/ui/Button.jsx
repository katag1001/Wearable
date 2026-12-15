// The app's one button, as a pill with an uppercase tracked label.
// "soft" (the default) is the main action: the selected lavender with an
// ink label - there are no big dark buttons (context/visual-language.md).
// "secondary" the house white (veil) pill with a light top edge, "text"
// the plain text action (type.textAction, as ui/TextAction) centred on its
// row. Squeezes slightly when pressed; shows the breathing bubble while
// `loading`. `icon`: a Feather icon beside the label (`iconPosition`
// "end" or "start"). `compact`: a shorter pill, for a stack of them in a
// small space (the item page's panel).

import Feather from "@expo/vector-icons/Feather";
import { StyleSheet, Text, View } from "react-native";

import { colors } from "../../theme/tokens";
import {
  danger,
  fonts,
  iconSizes,
  ink,
  loaderSizes,
  radii,
  shadows,
  space,
  surface,
  textSizes,
  type,
} from "../../theme/soft";
import { BubbleLoader } from "../soft/BubbleLoader";
import { PressableScale } from "../soft/PressableScale";

export const Button = ({
  label,
  onPress,
  variant = "soft",
  disabled = false,
  loading = false,
  icon,
  iconPosition = "end",
  compact = false,
  style,
}) => {
  const inactive = disabled || loading;
  const labelStyle = [styles.label, styles[`${variant}Label`]];
  const iconView = icon ? (
    <Feather name={icon} size={iconSizes.small} color={StyleSheet.flatten(labelStyle).color} />
  ) : null;

  return (
    <PressableScale
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={[styles.base, compact && styles.compact, styles[variant], inactive && styles.dimmed, style]}
    >
      {loading ? (
        <BubbleLoader size={loaderSizes.small} fill={false} />
      ) : (
        <View style={styles.content}>
          {iconPosition === "start" ? iconView : null}
          <Text style={labelStyle}>{label}</Text>
          {iconPosition === "end" ? iconView : null}
        </View>
      )}
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  // OVERHAUL #13: every button is a 4-corner block, 46 high (was minHeight
  // 52, radii.pill).
  base: {
    minHeight: 46,
    borderRadius: radii.pill, // PILL: every button is a pill (was radii.button)
    paddingHorizontal: space.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  compact: {
    minHeight: 42,
  },
  // OVERHAUL #13: the main button ("soft", the default) is now white with
  // the card shadow, like Today's Wear (was backgroundColor colors.selected
  // - lavender - and shadows.raised); "secondary" is the ink outline (was
  // surface.veil + shadows.raised).
  soft: {
    backgroundColor: surface.white,
    boxShadow: shadows.outfitCard,
  },
  secondary: {
    borderWidth: 1,
    borderColor: ink.main,
  },
  text: {
    minHeight: 40,
  },
  // LOOK-LOG #3 (new): mock-up C's buttons - a solid near-black block with
  // a white label (Today's Wear), and its outlined twin (Change outfit).
  solid: {
    minHeight: 46,
    borderRadius: radii.pill, // PILL: every button is a pill (was radii.button)
    // LOOK-LOG #14: white with a soft shadow round it (the outfit card's).
    // Was backgroundColor: ink.main - a near-black block.
    backgroundColor: surface.white,
    boxShadow: shadows.outfitCard,
  },
  // DANGER-BUTTON (new): pale red with a red edge (theme danger) - a
  // destructive action (the item page's Delete).
  danger: {
    backgroundColor: danger.fill,
    borderWidth: 1,
    borderColor: danger.edge,
  },
  outline: {
    minHeight: 46,
    borderRadius: radii.pill, // PILL: every button is a pill (was radii.button)
    borderWidth: 1,
    borderColor: ink.main,
  },
  dimmed: {
    opacity: 0.5,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  // Each variant sets its own colour below.
  label: {
    ...type.label,
    textAlign: "center",
  },
  // OVERHAUL #13: Today's button label - Medium 12, sentence case (was
  // type.label: SemiBold 13 capitals, in colors.main).
  secondaryLabel: {
    color: ink.main,
    fontFamily: fonts.medium,
    fontSize: textSizes.xs,
    letterSpacing: 0,
    textTransform: "none",
  },
  softLabel: {
    color: ink.main,
    fontFamily: fonts.medium,
    fontSize: textSizes.xs,
    letterSpacing: 0,
    textTransform: "none",
  },
  textLabel: type.textAction,
  // LOOK-LOG #3 (new).
  solidLabel: {
    color: ink.main, // LOOK-LOG #14: was surface.white
    fontFamily: fonts.medium,
    fontSize: textSizes.md, // was textSizes.xs (12)
    letterSpacing: 0, // OVERHAUL #13: type.label's caps spacing off
    textTransform: "none",
  },
  // DANGER-BUTTON (new): as the secondary label, in red.
  dangerLabel: {
    color: danger.ink,
    fontFamily: fonts.medium,
    fontSize: textSizes.xs,
    letterSpacing: 0,
    textTransform: "none",
  },
  outlineLabel: {
    color: ink.main,
    fontFamily: fonts.medium,
    fontSize: textSizes.xs,
    letterSpacing: 0, // OVERHAUL #13
    textTransform: "none",
  },
});
