// TODAY-LOADING (new file): Today's card stack while the outfits load - the
// same stack and front card as OutfitPicker (OutfitStack, outfitCardStyle),
// empty, with the breathing bubble and its words on the front card. So the
// page has its shape straight away and the outfit just fills the card.
// Was BubbleLoader alone, straight on the page.

import { StyleSheet, View } from "react-native";

import { space } from "../../theme/soft";
import { BubbleLoader } from "../soft/BubbleLoader";
import { OutfitStack, outfitCardStyle } from "./OutfitStack";

export const LoadingStack = ({ text }) => (
  <View style={styles.page}>
    <OutfitStack>
      <View style={styles.card}>
        <BubbleLoader text={text} />
      </View>
    </OutfitStack>
  </View>
);

const styles = StyleSheet.create({
  // OutfitPicker's `picker`.
  page: {
    flex: 1,
    gap: space.sm,
  },
  card: {
    flex: 1,
    ...outfitCardStyle,
  },
});
