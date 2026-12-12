// Generate's page body (app/.../plan-generate.jsx) - laid out as Build
// your own, so the outfit always sits in the same place: the outfits fill
// the space in the middle, one at a time in Today's swipe deck, each with
// its best shoe for the day (or the loader / "No outfits..." in the same
// spot), with the shoe button top right; underneath, a pull-up panel with
// "By plan | By tag | By collection" and the plans, tags or collections to
// pick from (a collection's outfits outside the day's weather come last,
// with a note saying so - context/collections.md). Swiping never rejects. `suggestions` is the screen's usePlanSuggestions (the screen's
// + plans the outfit on show); the shoe button asks the screen to open
// Change shoes (`onChangeShoes({ footwear, outfit, startShoe, onChoose })`).
// Fills the space it's given.

import { useRef, useState } from "react";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Animated, StyleSheet, View } from "react-native";

import { useCollections } from "@core/hooks/useCollections.js";
import { ALL_TAGS, CHOOSE_BY, PLAN_OCCASIONS } from "@core/plan/planOccasions.js";

import { BubbleLoader, PULL_UP_PEEK, PullUpPanel, SoftNote } from "../soft";
import { ActionButton } from "../today/ActionButton";
import { OutfitImages } from "../today/OutfitImages";
import { SwipeDeck } from "../today/SwipeDeck";
import { OutfitDots } from "../today/OutfitDots"; // OVERHAUL #32
import { useOutfitFollowsPanel } from "../today/useOutfitFollowsPanel";
import { Chip, ChipRow, EmptyState, SegmentedControl } from "../ui";
import { space } from "../../theme/soft";

const NO_OUTFIT = { clothes: [] };

export const PlanGenerator = ({ suggestions, dayWeather, onChangeShoes }) => {
  const { current, shoe } = suggestions;

  const panelOffset = useRef(new Animated.Value(0)).current;
  const [panelHeight, setPanelHeight] = useState(0);

  const follow = useOutfitFollowsPanel({
    match: current?.matchId ?? NO_OUTFIT,
    footwear: shoe,
    panelOffset,
    panelHeight,
    card: true, // OUTFIT-CARD #7
  });

  const collections = useCollections();
  const byCollection = suggestions.chooseBy === "collection";

  // [{ key, label }]: a plan's or tag's name, or a collection's id + name.
  const choices = byCollection
    ? collections.collections.map((collection) => ({ key: collection._id, label: collection.name }))
    : (suggestions.chooseBy === "plan" ? PLAN_OCCASIONS.map((plan) => plan.name) : ALL_TAGS).map(
        (name) => ({ key: name, label: name })
      );

  const loading = dayWeather.loading || suggestions.loading;

  const middle = () => {
    // Loading another day's (or plan's) outfits: the ones on show stay
    // until the new ones are in, so the page doesn't flash.
    if (loading && !current) {
      return <BubbleLoader text="Finding your outfits" />;
    }

    if (!dayWeather.weather && !current) return null;

    if (!suggestions.choice) {
      if (byCollection && collections.loaded && !collections.collections.length) {
        return (
          <EmptyState
            bubble={false}
            title="No collections yet"
            text="Put outfits in a collection from their page, or on the Outfits tab."
          />
        );
      }

      return (
        <EmptyState
          bubble={false}
          title={byCollection ? "Pick a collection to see its outfits" : "Pick a plan to see outfits for the day"}
        />
      );
    }

    if (!current) {
      return (
        <EmptyState
          bubble={false}
          title={byCollection ? "No outfits in this collection yet" : "No outfits for this that fit the day's weather"}
        />
      );
    }

    // OVERHAUL #32: Today's dots under the deck instead of its side arrows
    // (was the SwipeDeck alone, with arrows).
    return (
      <View style={[styles.fill, styles.withDots]}>
        <SwipeDeck
          enabled={suggestions.canMove}
          cardKey={current.matchId._id}
          onNext={suggestions.goNext}
          onPrev={suggestions.goPrev}
          noun="outfit"
          fill
          arrows={false}
        >
          {/* Not touchable, so drags land on the card and swipe it. */}
          <View style={styles.fill} pointerEvents="none">
            {/* OUTFIT-CARD #7: on its card (was without `card`). */}
            <OutfitImages match={current.matchId} footwear={shoe} fit card imageStyle={styles.photo} />
          </View>
        </SwipeDeck>
        <OutfitDots
          count={suggestions.outfits.length}
          index={suggestions.outfits.indexOf(current)}
          onNext={suggestions.goNext}
          onPrev={suggestions.goPrev}
        />
      </View>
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

        {/* Top right: change the outfit's shoes. */}
        {showing ? (
          <View style={styles.actions}>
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
                key={choice.key}
                label={choice.label}
                selected={choice.key === suggestions.choice}
                onPress={() => suggestions.choose(choice.key)}
              />
            ))}
          </ChipRow>

          {/* A collection's outfit that doesn't fit the day. */}
          <SoftNote
            text={showing && current.outsideWeather ? "This one's outside the day's weather." : null}
            type="info"
          />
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
  // OVERHAUL #32 (new): room between the deck and its dots.
  withDots: {
    gap: space.sm,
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
