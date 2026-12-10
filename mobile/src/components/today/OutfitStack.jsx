// LOOK-LOG #5 (new file): Today's outfit as a card on a small stack of
// cards (mock-up "Stack 2"). Two parts, because the front card has to sit
// inside the swipe deck to fly off with a swipe:
// - OutfitStack: the space for the stack, with the two blank cards peeking
//   out under the front one (only while `stacked` - there are other
//   outfits to swipe to). The front card goes inside it.
// - outfitCardStyle: the front card's own look (white, a thin edge, the
//   soft shadow), for whatever holds the outfit inside the deck.
// Values: outfitStack in theme/soft.js.

import { StyleSheet, View } from "react-native";

import { outfitStack } from "../../theme/soft";

const BEHIND = 2;
// The room under the front card for the peeking cards.
const PEEK_ROOM = BEHIND * outfitStack.peek;

export const OutfitStack = ({ stacked = true, children }) => (
  <View style={[styles.stack, stacked && styles.room]}>
    {stacked
      ? // Back to front, so the nearer card draws on top.
        Array.from({ length: BEHIND }, (_, i) => {
          const depth = BEHIND - i;
          return (
            <View
              key={depth}
              pointerEvents="none"
              style={[
                styles.behind,
                {
                  left: depth * outfitStack.inset,
                  right: depth * outfitStack.inset,
                  top: depth * outfitStack.inset,
                  bottom: PEEK_ROOM - depth * outfitStack.peek,
                },
              ]}
            />
          );
        })
      : null}
    {children}
  </View>
);

export const outfitCardStyle = {
  backgroundColor: outfitStack.fill,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: outfitStack.edge,
  borderRadius: outfitStack.radius,
  boxShadow: outfitStack.shadow,
  padding: outfitStack.padding,
};

const styles = StyleSheet.create({
  stack: {
    flex: 1,
  },
  room: {
    paddingBottom: PEEK_ROOM,
  },
  behind: {
    position: "absolute",
    backgroundColor: outfitStack.fill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: outfitStack.edge,
    borderRadius: outfitStack.radius,
    boxShadow: outfitStack.behindShadow,
  },
});
