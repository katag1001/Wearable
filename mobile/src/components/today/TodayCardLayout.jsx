// TODAY-ACTIONS (new): the shape of Today's outfit area, the same whatever
// is in it - the carousel (OutfitPicker), the loading card (LoadingStack),
// an empty card and the tour's sample (SampleOutfit) - so the card is
// exactly the same size in every one and nothing jumps as one replaces
// another:
//
//   the cards     all the room left, a little way down (CARDS_DOWN)
//   the dots      their own fixed row (OutfitDots, or nothing)
//   the buttons   their own fixed row (TodayActions, or nothing)
//
// Under the cards, three equal spaces (GAP): above the dots, between the
// dots and the top of the Wear button, and under the button down to the
// tab bar. They share out the room the notes have at the top (so the
// cards sit evenly with no notes) - the cards keep their size.
//
// A lone card in it (not the carousel): outfitCardStyle's middleCardStyle.

import { StyleSheet, View } from "react-native";

import { outfitDots, space, todayActions } from "../../theme/soft";
import { NOTE_ROOM } from "./TopNoteLine";

// How much lower the cards sit than the top of the area.
const CARDS_DOWN = space.sm;
// Today's page's own padding under this area (index.jsx's body).
const PAGE_BOTTOM = space.md;
// All the room under the cards, less the dots and the buttons: the notes'
// room and the page's gaps (as before - the cards keep their size).
const ROOM = NOTE_ROOM + 3 * space.sm - CARDS_DOWN + PAGE_BOTTOM;
// One of the three equal spaces.
const GAP = ROOM / 3;

export const TodayCardLayout = ({ dots = null, actions = null, children }) => (
  <View style={styles.layout}>
    <View style={styles.cards}>{children}</View>
    <View style={styles.dots}>{dots}</View>
    <View style={styles.actions}>{actions}</View>
  </View>
);

const styles = StyleSheet.create({
  layout: {
    flex: 1,
    gap: space.sm,
    paddingTop: CARDS_DOWN,
  },
  cards: {
    flex: 1,
  },
  // GAP above (with the layout's gap).
  dots: {
    marginTop: GAP - space.sm,
    height: outfitDots.size,
    justifyContent: "center",
  },
  // GAP above (with the layout's gap), and GAP below (with the page's own
  // padding).
  actions: {
    height: todayActions.wearSize,
    justifyContent: "center",
    marginTop: GAP - space.sm,
    marginBottom: GAP - PAGE_BOTTOM,
  },
});
