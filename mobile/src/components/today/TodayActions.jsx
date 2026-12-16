// TODAY-ACTIONS (new): Today's three round buttons at the bottom of the
// page (was the long "Wear this outfit" button):
//
// - Wear, in the middle and bigger: a shirt. Wears the outfit; once worn,
//   a filled shirt that goes back to choosing (Change outfit).
// - Switch, on the left: a funnel. A small bubble - Tag or Collection -
//   then `onSwitch(kind)` ("tags" | "collections"): Today opens TagPicker
//   on that one. (Was the header's "[tag] outfit", tapped.) Faded and off
//   while an outfit is worn.
// - Trends, on the right: sparkles, with a "1" badge while the outfit on
//   show has a trend not yet opened (each outfit's own; gone once its
//   bubble's been opened, until the app starts again). The bubble has
//   the trend's picture (if it has one) and words; with no trend, says
//   so. For everyone.
//
// `trend`: the outfit's trend { text, imageKey } or null; `trendKey`:
// what it's seen under (the outfit). `wearing`: a wear being saved;
// `canWear` false: nothing to wear (an empty card). `canSwitch` false:
// Switch off (no weather yet, or a list being changed). `still`: nothing
// does anything (the tour's sample).
// Each button is a tour target: "switch", "wear", "trends".
// Values: todayActions in theme/soft.js.

import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";

import { trendImageSource } from "@core/images/photoSource.js";

import { iconSizes, motion, space, todayActions } from "../../theme/soft";
import { TourTarget } from "../../tour/TourTarget";
import { AnchoredBubble } from "../soft/AnchoredBubble";
import { IconButton } from "../soft/IconButton";
import { ThinIcons } from "../soft/ThinIcons";
import { ListRow } from "../ui/ListRow";

const SWITCH_WIDTH = 220;
const TREND_WIDTH = 280;

// One white circle with its icon.
const RoundButton = ({ icon, size, iconSize, label, onPress, disabled, children, buttonRef }) => (
  <View ref={buttonRef} collapsable={false}>
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={8}
      style={({ pressed }) => [
        styles.round,
        { width: size, height: size, borderRadius: size / 2 },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <ThinIcons name={icon} size={iconSize} color={todayActions.icon} />
    </Pressable>
    {children}
  </View>
);

const rowIcon = (name) => <ThinIcons name={name} size={iconSizes.regular} color={todayActions.icon} />;

export const TodayActions = ({
  worn = false,
  wearing = false,
  canWear = true,
  onWear,
  onChangeOutfit,
  canSwitch = true,
  onSwitch,
  trend = null,
  trendKey = null,
  still = false,
}) => {
  // The trends already opened (by outfit), this session.
  const [seen, setSeen] = useState(() => new Set());
  // The bubble open: "switch" | "trend", or null.
  const [bubble, setBubble] = useState(null);
  const switchRef = useRef(null);
  const trendRef = useRef(null);
  // 1 while choosing, 0 once worn - Switch fades out (and back).
  const choosing = useRef(new Animated.Value(worn ? 0 : 1)).current;

  useEffect(() => {
    Animated.timing(choosing, {
      toValue: worn ? 0 : 1,
      duration: motion.panel,
      easing: motion.easing,
      useNativeDriver: true,
    }).start();
  }, [worn, choosing]);

  const openTrend = () => {
    setBubble("trend");
    if (trend) setSeen((last) => new Set(last).add(trendKey));
  };

  const close = () => setBubble(null);

  const switchTo = (kind) => {
    close();
    onSwitch(kind);
  };

  const fresh = Boolean(trend) && !seen.has(trendKey);
  const picture = trendImageSource(trend?.imageKey);

  return (
    <View style={styles.row} pointerEvents={still ? "none" : "auto"}>
      <Animated.View style={{ opacity: choosing }} pointerEvents={worn ? "none" : "auto"}>
        <TourTarget name="switch">
          <RoundButton
            buttonRef={switchRef}
            icon="funnel"
            size={todayActions.sideSize}
            iconSize={todayActions.sideIcon}
            label="Switch today's outfits to a tag or collection"
            onPress={() => setBubble("switch")}
            disabled={!canSwitch}
          />
        </TourTarget>
      </Animated.View>

      <TourTarget name="wear">
        <RoundButton
          icon={worn ? "shirt-filled" : "shirt"}
          size={todayActions.wearSize}
          iconSize={todayActions.wearIcon}
          label={worn ? "Change outfit" : "Wear this outfit"}
          onPress={worn ? onChangeOutfit : onWear}
          disabled={wearing || (!worn && !canWear)}
        />
      </TourTarget>

      <TourTarget name="trends">
        <RoundButton
          buttonRef={trendRef}
          icon="sparkles"
          size={todayActions.sideSize}
          iconSize={todayActions.sideIcon}
          label={fresh ? "Trends - 1 new" : "Trends"}
          onPress={openTrend}
        >
          {fresh ? (
            <View style={styles.badge} pointerEvents="none">
              <Text style={styles.badgeText}>1</Text>
            </View>
          ) : null}
        </RoundButton>
      </TourTarget>

      {bubble === "switch" ? (
        <AnchoredBubble anchorRef={switchRef} width={SWITCH_WIDTH} onClose={close}>
          <ListRow
            label="Tag"
            arrow={false}
            boxed={false}
            onPress={() => switchTo("tags")}
            leading={rowIcon("tag")}
          />
          <ListRow
            label="Collection"
            arrow={false}
            boxed={false}
            onPress={() => switchTo("collections")}
            leading={rowIcon("layers")}
          />
        </AnchoredBubble>
      ) : null}

      {bubble === "trend" ? (
        <AnchoredBubble anchorRef={trendRef} width={TREND_WIDTH} onClose={close}>
          <View style={styles.trend}>
            <View style={styles.trendHead}>
              <ThinIcons name="sparkles" size={iconSizes.small} color={todayActions.icon} />
              <Text style={[todayActions.trendTitle, styles.trendTitle]}>
                {trend ? "On trend" : "Trends"}
              </Text>
              {/* The way out (a tap outside closes it too). */}
              <IconButton icon="x" label="Close" size="small" tone="quiet" onPress={close} />
            </View>
            {picture ? (
              <Image
                source={picture}
                contentFit="cover"
                transition={motion.press}
                accessibilityIgnoresInvertColors
                style={styles.trendImage}
              />
            ) : null}
            <Text style={todayActions.trendText}>
              {trend?.text ?? "Nothing in this outfit is on a trend right now."}
            </Text>
          </View>
        </AnchoredBubble>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: todayActions.gap,
  },
  round: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: todayActions.fill,
    boxShadow: todayActions.shadow,
  },
  pressed: {
    opacity: 0.6,
  },
  disabled: {
    opacity: 0.4,
  },
  // Over the Trends circle's top right.
  badge: {
    position: "absolute",
    top: todayActions.badge.offset,
    right: todayActions.badge.offset,
    minWidth: todayActions.badge.size,
    height: todayActions.badge.size,
    borderRadius: todayActions.badge.size / 2,
    paddingHorizontal: space.xxs,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: todayActions.badge.fill,
  },
  badgeText: {
    color: todayActions.badge.text,
    fontFamily: todayActions.badge.fontFamily,
    fontSize: todayActions.badge.fontSize,
    lineHeight: todayActions.badge.size,
  },
  trend: {
    padding: space.xs,
    gap: space.xs,
  },
  trendHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  // Takes the row's room, so the cross sits at its right.
  trendTitle: {
    flex: 1,
  },
  trendImage: {
    width: "100%",
    aspectRatio: todayActions.trendImage.aspectRatio,
    borderRadius: todayActions.trendImage.radius,
    backgroundColor: todayActions.trendImage.fill,
  },
});
