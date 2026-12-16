// TODAY-LOADING: Today's card while the outfits load - the carousel's
// middle card, in the same place and size (TodayCardLayout), empty, with
// the breathing bubble and its words on it. So the page has its shape
// straight away and the outfit just fills the card. TODAY-ACTIONS: was the
// card on the old stack (OutfitStack).

import { View } from "react-native";

import { BubbleLoader } from "../soft/BubbleLoader";
import { middleCardStyle } from "./outfitCardStyle";
import { TodayCardLayout } from "./TodayCardLayout";

export const LoadingStack = ({ text }) => (
  <TodayCardLayout>
    <View style={middleCardStyle}>
      <BubbleLoader text={text} />
    </View>
  </TodayCardLayout>
);
