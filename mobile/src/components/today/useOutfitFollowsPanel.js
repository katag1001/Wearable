// Keeps an outfit (OutfitImages, fit mode) clear of a PullUpPanel without
// re-laying it out: the outfit's space is laid out once, as if the panel
// were tucked away, and as the panel rises to `openVisible` px showing the
// outfit is shrunk (by as much as fitting it into the space left would)
// and moved up to sit in that space. Driven by the panel's own offset, so
// it follows the finger and the snap; above `openVisible` (a panel that
// opens further) it stays put and the panel covers it.
//
// Returns { onLayout, style }: onLayout for the outfit's space, style for
// an Animated.View around the outfit inside it. `arranged`: the outfit is
// drawn on an arrangement canvas (Build outfit's ArrangeCanvas), however
// it's laid out. OUTFIT-CARD #5: `card`: the outfit's drawn on its card
// (OutfitImages card mode) - sized by the card.
// OUTFIT-SIDE: also `bottomStyle`, for something laid out at the bottom
// of a space as tall as the outfit's (the outfit screen's side icons): it
// moves up with the bottom of the space left showing above the panel.

import { useState } from "react";

import { CANVAS_ASPECT } from "@core/outfits/outfitLayout.js";

import { PULL_UP_PEEK, stopOffset } from "../soft/PullUpPanel";
import { outfitImagesFitWidth } from "./OutfitImages";

export const useOutfitFollowsPanel = ({
  match,
  footwear,
  panelOffset,
  panelHeight,
  openVisible = panelHeight,
  arranged = false,
  card = false,
}) => {
  const [space, setSpace] = useState(null);

  const onLayout = (event) => setSpace(event.nativeEvent.layout);

  const openOffset = stopOffset(openVisible, panelHeight);
  const tuckedOffset = stopOffset(PULL_UP_PEEK, panelHeight);

  if (!space || !panelHeight || tuckedOffset <= openOffset) {
    return { onLayout, style: null, bottomStyle: null };
  }

  const { width, height } = space;
  const openHeight = Math.max(1, height - (openVisible - PULL_UP_PEEK));
  const fitWidth = (h) =>
    arranged
      ? Math.min(width, h / CANVAS_ASPECT)
      : outfitImagesFitWidth(match, width, h, footwear, card);
  const fullWidth = fitWidth(height);
  const openWidth = fitWidth(openHeight);
  const openScale = fullWidth ? Math.min(1, openWidth / fullWidth) : 1;

  const range = {
    inputRange: [openOffset, tuckedOffset],
    extrapolate: "clamp",
  };

  return {
    onLayout,
    // OUTFIT-SIDE (new): the space left's bottom - up by as much as the
    // panel covers of it.
    bottomStyle: {
      transform: [
        {
          translateY: panelOffset.interpolate({
            ...range,
            outputRange: [openHeight - height, 0],
          }),
        },
      ],
    },
    style: {
      transform: [
        {
          translateY: panelOffset.interpolate({
            ...range,
            outputRange: [(openHeight - height) / 2, 0],
          }),
        },
        {
          scale: panelOffset.interpolate({
            ...range,
            outputRange: [openScale, 1],
          }),
        },
      ],
    },
  };
};
