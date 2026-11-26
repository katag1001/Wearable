// Generate, on the Plan tab - laid out as Build your own (PlanBuilder),
// so the outfit always sits in the same place: the outfits fill the space
// in the middle, one at a time in Today's swipe deck, each with its best
// shoe for the day (or the loader / "No outfits..." in the same spot),
// with the heart and the shoe button top right; underneath, a pull-up
// panel with "By plan | By tag" and the plans or tags to pick from
// (starting on the weekday's tag). Up to 30 outfits for the day's
// weather, only ones with the plan's tags. Swiping never rejects. The
// heart plans the outfit on show with its shoe (and favourites it), then
// `onPlanned()`; the shoe button asks the page to open Change shoes
// (`onChangeShoes({ footwear, outfit, startShoe, onChoose })`). Fills the
// space it's given. Logic: usePlanSuggestions.

import { useRef, useState } from "react";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Animated, StyleSheet, View } from "react-native";

import { usePlanSuggestions } from "@core/hooks/usePlanSuggestions.js";
import { ALL_TAGS, CHOOSE_BY, PLAN_OCCASIONS } from "@core/plan/planOccasions.js";

import { BubbleLoader, PULL_UP_PEEK, PullUpPanel, SoftNote } from "../soft";
import { ActionButton } from "../today/ActionButton";
import { OutfitImages } from "../today/OutfitImages";
import { SwipeDeck } from "../today/SwipeDeck";
import { useOutfitFollowsPanel } from "../today/useOutfitFollowsPanel";
import { Chip, ChipRow, EmptyState, SegmentedControl } from "../ui";
import { space } from "../../theme/soft";

const NO_OUTFIT = { clothes: [] };

export const PlanGenerator = ({ date, dayWeather, onPlanned, onChangeShoes }) => {
  const suggestions = usePlanSuggestions({
    date,
    weather: dayWeather.weather,
    latitude: dayWeather.latitude,
  });
  const { current, shoe } = suggestions;

  const panelOffset = useRef(new Animated.Value(0)).current;
  const [panelHeight, setPanelHeight] = useState(0);

  const follow = useOutfitFollowsPanel({
    match: current?.matchId ?? NO_OUTFIT,
    footwear: shoe,
    panelOffset,
    panelHeight,
  });

  const choices =
    suggestions.chooseBy === "plan" ? PLAN_OCCASIONS.map((plan) => plan.name) : ALL_TAGS;

  const plan = async () => {
    if (await suggestions.planCurrent()) onPlanned();
  };

  const loading = dayWeather.loading || suggestions.loading;

  const middle = () => {
    // Loading another day's (or plan's) outfits: the ones on show stay
    // until the new ones are in, so the page doesn't flash.
    if (loading && !current) {
      return <BubbleLoader text="Finding your outfits" />;
    }

    if (!dayWeather.weather && !current) return null;

    if (!suggestions.choice) {
      return <EmptyState bubble={false} title="Pick a plan to see outfits for the day" />;
    }

    if (!current) {
      return <EmptyState bubble={false} title="No outfits for this that fit the day's weather" />;
    }

    return (
      <SwipeDeck
        enabled={suggestions.canMove}
        cardKey={current.matchId._id}
        onNext={suggestions.goNext}
        onPrev={suggestions.goPrev}
        noun="outfit"
        fill
      >
        {/* Not touchable, so drags land on the card and swipe it. */}
        <View style={styles.fill} pointerEvents="none">
          <OutfitImages match={current.matchId} footwear={shoe} fit imageStyle={styles.photo} />
        </View>
      </SwipeDeck>
    );
  };

  // The buttons wait for the day's own outfits (so an old one can't be
  // planned for the new day).
  const showing = Boolean(current) && !loading;

  return (
    <View style={styles.generator}>
      {/* The outfits - most of the space, where Build your own's is. */}
      <View style={styles.outfitArea}>
        <View style={styles.fill} onLayout={follow.onLayout}>
          <Animated.View style={[styles.fill, follow.style]}>{middle()}</Animated.View>
        </View>

        {/* Top right, as on Build your own: plan it, then its shoes. */}
        {showing ? (
          <View style={styles.actions}>
            <ActionButton
              icon="heart-outline"
              iconSet={MaterialCommunityIcons}
              label="Plan this outfit"
              onPress={plan}
              loading={suggestions.planning}
              small
            />
            {suggestions.footwear.hasFootwear ? (
              <ActionButton
                icon="shoe-sneaker"
                iconSet={MaterialCommunityIcons}
                label="Change shoes"
                onPress={() =>
                  onChangeShoes({
                    footwear: suggestions.footwear,
                    outfit: current,
                    startShoe: shoe,
                    onChoose: suggestions.chooseShoe,
                  })
                }
                small
              />
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Drag its top down to see the outfit bigger. */}
      <PullUpPanel offset={panelOffset} onHeight={setPanelHeight}>
        <View style={styles.controls}>
          <SegmentedControl
            options={CHOOSE_BY}
            value={suggestions.chooseBy}
            onChange={suggestions.changeChooseBy}
          />

          <ChipRow scroll>
            {choices.map((choice) => (
              <Chip
                key={choice}
                label={choice}
                selected={choice === suggestions.choice}
                onPress={() => suggestions.choose(choice)}
              />
            ))}
          </ChipRow>

          <SoftNote text={suggestions.error} />
        </View>
      </PullUpPanel>
    </View>
  );
};

const styles = StyleSheet.create({
  // Clips the outfit as it moves with the panel, so it never reaches over
  // the top panel.
  generator: {
    flex: 1,
    overflow: "hidden",
  },
  fill: {
    flex: 1,
  },
  // As Build your own's: laid out to the panel's tucked-away top.
  outfitArea: {
    flex: 1,
    marginBottom: PULL_UP_PEEK + space.sm,
    marginHorizontal: space.gutter,
    paddingTop: space.sm,
  },
  // The photos have their backgrounds removed; no tile behind them.
  photo: {
    backgroundColor: "transparent",
  },
  actions: {
    position: "absolute",
    top: space.sm,
    right: 0,
    gap: space.xs,
    alignItems: "flex-end",
    // Above the swipe deck's side arrows, as on Today.
    zIndex: 2,
    elevation: 2,
  },
  // Inside the pull-up panel (which draws the card itself).
  controls: {
    gap: space.sm,
    paddingHorizontal: space.gutter,
    paddingBottom: space.sm,
  },
});
