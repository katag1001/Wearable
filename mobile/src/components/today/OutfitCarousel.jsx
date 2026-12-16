// CAROUSEL (new): Today's outfits as a row of cards - the current card in
// the middle with a sliver of the previous and next showing at the
// screen's edges. Dragging moves the whole row with the finger; letting
// go slides the next card into the middle (or springs back). Tapping a
// peeking card slides to it. (Was a card on a small stack, flown off with
// a Tinder-style swipe - OutfitStack + SwipeDeck.)
//
// `items`: the cards, each { offset, key, item } - offset 0 the current
// one, -1 / 1 the peeking ones, -2 / 2 off screen (drawn ahead, so their
// photos have loaded before they slide in); a side with no card has none.
// `renderCard(item, isCurrent)` draws one card - the same build for all
// of them, so a card reaching the middle is never rebuilt (its photos
// would reload); the peeking ones take no taps of their own.
// `cardKey`: the current card's key. `bleed`: the page's side padding, so
// the peeking cards reach the screen's edges. `enabled` false (one card,
// or the worn outfit): no swiping, the side cards fade away.
// `controlRef` (optional): gets { next(), prev() } - the same slide as a
// swipe, for the dots (OutfitDots' screen reader actions).
//
// No snapping back: the row never jumps back to the middle after a swipe
// (the jump and the cards' swap could land a frame apart - a flash). Each
// card has a place on an endless track instead (`pos` + its offset), and
// the row stays where it stopped, the new current card already there.
//
// Nothing here ever changes the cards' size: the outfit photos re-lay
// themselves out whenever their card does (OutfitImages' fit) - animated,
// that's very jumpy.
// Values: outfitCarousel in theme/soft.js.

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { Animated, PanResponder, Pressable, StyleSheet, View } from "react-native";

import { motion, outfitCarousel } from "../../theme/soft";

// A drag only becomes a swipe once it's clearly sideways.
const DRAG_START = 10;
// A flick this fast (px/ms) counts, however short.
const SWIPE_VELOCITY = 0.5;
// Dragging towards a side with no card moves this much of the finger.
const EDGE_PULL = 0.3;

export const OutfitCarousel = ({
  enabled,
  items,
  cardKey,
  onNext,
  onPrev,
  renderCard,
  bleed = 0,
  controlRef,
}) => {
  const [width, setWidth] = useState(0);
  // The current card's place on the track: +1 per next, -1 per previous.
  const [pos, setPos] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const animating = useRef(false);
  const fallback = useRef(null);

  const { peek, gap, swipeShare } = outfitCarousel;
  const inset = peek + gap;
  const cardWidth = Math.max(0, width - 2 * inset);
  const step = cardWidth + gap;
  // Where the row sits with the current card in the middle.
  const home = -pos * step;

  // 1 with swiping off: the side cards fade away; 0 back. Eased both ways,
  // so Wear and Change outfit glide.
  const spread = useRef(new Animated.Value(enabled ? 0 : 1)).current;

  // The pan handlers are made once, so they read the latest values here.
  const latest = useRef({});
  latest.current = {
    enabled,
    onNext,
    onPrev,
    step,
    pos,
    home,
    hasPrev: items.some((entry) => entry.offset === -1),
    hasNext: items.some((entry) => entry.offset === 1),
  };

  // direction -1: the row moves left, to the next card. 1: the previous.
  const swipe = (direction) => {
    const l = latest.current;

    if (animating.current || !l.enabled) return;
    if ((direction < 0 && !l.hasNext) || (direction > 0 && !l.hasPrev)) return;
    animating.current = true;

    const from = l.pos;
    const to = from - direction;

    Animated.timing(x, {
      toValue: -to * l.step,
      duration: motion.panel,
      easing: motion.easing,
      useNativeDriver: true,
    }).start(() => {
      // The row stays put; the track moves on one place along with the
      // outfit (one render, so the card in the middle stays the same).
      setPos(to);
      if (direction < 0) l.onNext();
      else l.onPrev();

      // In case the outfit doesn't change: back where it was.
      fallback.current = setTimeout(() => {
        setPos(from);
        x.setValue(-from * latest.current.step);
        animating.current = false;
      }, 300);
    });
  };

  const swipeRef = useRef(swipe);
  swipeRef.current = swipe;

  useImperativeHandle(controlRef, () => ({
    next: () => swipeRef.current(-1),
    prev: () => swipeRef.current(1),
  }));

  // The new outfit is in: free to swipe again.
  useLayoutEffect(() => {
    clearTimeout(fallback.current);
    animating.current = false;
  }, [cardKey]);

  // The width changed (the first layout): the row to the current card.
  useLayoutEffect(() => {
    if (!animating.current) x.setValue(home);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  useEffect(() => () => clearTimeout(fallback.current), []);

  useEffect(() => {
    Animated.timing(spread, {
      toValue: enabled ? 0 : 1,
      duration: motion.panel,
      easing: motion.easing,
      useNativeDriver: true,
    }).start();
  }, [enabled, spread]);

  const sideOpacity = spread.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

  const settle = () =>
    Animated.timing(x, {
      toValue: latest.current.home,
      duration: motion.press,
      easing: motion.easing,
      useNativeDriver: true,
    }).start();

  const isSideways = (_, { dx, dy }) =>
    latest.current.enabled &&
    !animating.current &&
    Math.abs(dx) > DRAG_START &&
    Math.abs(dx) > Math.abs(dy) * 1.5;

  // Claimed in the capture phase too, so a drag starting on the photos or
  // a button still swipes.
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: isSideways,
      onMoveShouldSetPanResponderCapture: isSideways,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, { dx }) => {
        const l = latest.current;
        const blocked = (dx < 0 && !l.hasNext) || (dx > 0 && !l.hasPrev);

        x.setValue(l.home + (blocked ? dx * EDGE_PULL : dx));
      },
      onPanResponderRelease: (_, { dx, vx }) => {
        const l = latest.current;
        const far = l.step * swipeShare;

        if ((dx < -far || vx < -SWIPE_VELOCITY) && l.hasNext) swipeRef.current(-1);
        else if ((dx > far || vx > SWIPE_VELOCITY) && l.hasPrev) swipeRef.current(1);
        else settle();
      },
      onPanResponderTerminate: settle,
    })
  ).current;

  // offset: the card's place from the current one (-2 to 2).
  const slot = (entry, offset) => {
    const place = pos + offset;
    const current = offset === 0;

    // Keyed by outfit and place: the next card keeps its key as it becomes
    // the current one, and with two outfits the previous and next (the
    // same outfit) still differ.
    return (
      <View
        key={`${entry.key}@${place}`}
        style={[styles.slot, { left: inset + place * step, width: cardWidth }]}
      >
        <Pressable
          onPress={() => swipe(offset > 0 ? -1 : 1)}
          disabled={current || !enabled}
          accessible={enabled && Math.abs(offset) === 1}
          accessibilityRole="button"
          accessibilityLabel={offset > 0 ? "Next outfit" : "Previous outfit"}
          style={styles.fill}
        >
          <Animated.View
            pointerEvents={current ? "box-none" : "none"}
            style={[styles.fill, current ? null : { opacity: sideOpacity }]}
          >
            {renderCard(entry.item, current)}
          </Animated.View>
        </Pressable>
      </View>
    );
  };

  return (
    <View
      style={[styles.carousel, { marginHorizontal: -bleed }]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      {...pan.panHandlers}
    >
      {width > 0 ? (
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: x }] }]}>
          {/* All of them even with swiping off, so the side cards can fade. */}
          {items.map((entry) => slot(entry, entry.offset))}
        </Animated.View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  carousel: {
    flex: 1,
  },
  slot: {
    position: "absolute",
    top: 0,
    bottom: 0,
  },
  fill: {
    flex: 1,
  },
});
