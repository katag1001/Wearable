// One outfit in the list, for the two-column grid: its items laid out the
// way they're worn (tops over bottoms, as on Today) in a card (ui/cardBox),
// with a heart to favourite it. The broken heart (mismatch), temperature,
// seasons and tags are on the outfit screen. Tap to open the
// outfit screen; long-press to select (then taps select too). Card
// actions: useMatchCard (shared with the web).
//
// `width` is the column's width. The card's height follows from it and
// the outfit (outfitCardHeight), so the grid can place cards before they
// draw.
//
// OUTFIT-CARD #4: an arranged outfit (Match.layout - Build outfit) fills
// its card edge to edge: the card is its canvas, background and all, the
// heart on top - exactly what Build outfit showed. Was the canvas inside
// the card's padding (cardBox), white round it.

import { StyleSheet } from "react-native";

import { useMatchCard } from "@core/hooks/useMatchCard.js";
import { CANVAS_ASPECT, isArranged } from "@core/outfits/outfitLayout.js";

// WARDROBE-MERGE #2: the halo used radii.card (28).
import { gridCard } from "../../theme/soft";
import { PressableScale, SelectionHalo } from "../soft";
import { OutfitImages, outfitImagesHeight } from "../today/OutfitImages";
import { SelectedTick } from "../ui";
import {
  CARD_PADDING,
  cardBox,
  cardContentWidth,
  cardHeart,
} from "../ui/cardBox";
import { OutfitHearts } from "./OutfitHearts";

// The outfit's first shoe, shown with its clothes (the server's
// `cardShoe`), or none.
const cardShoe = (match) => (match.cardShoe?.imageKey ? match.cardShoe : null);

// OUTFIT-CARD #4: an arranged outfit's card is just its canvas.
export const outfitCardHeight = (match, width) =>
  isArranged(match)
    ? Math.floor(width) * CANVAS_ASPECT
    : CARD_PADDING.top +
      outfitImagesHeight(match, cardContentWidth(width), cardShoe(match)) +
      CARD_PADDING.bottom;

export const OutfitCard = ({
  match,
  width,
  selected,
  selectMode,
  onEdit,
  onToggleSelect,
  onFavouriteToggle,
  onChanged,
  onError,
}) => {
  const card = useMatchCard({ match, onChanged, onFavouriteToggle, onError });
  // OUTFIT-CARD #4: edge to edge (no padding) when arranged.
  const arranged = isArranged(match);

  return (
    <PressableScale
      onPress={() => (selectMode ? onToggleSelect(match._id) : onEdit(match))}
      onLongPress={() => onToggleSelect(match._id)}
      accessibilityRole="button"
      accessibilityLabel="Outfit"
      accessibilityHint={selectMode ? "Selects the outfit" : "Opens the outfit"}
      accessibilityState={{ selected }}
      style={[
        styles.card,
        arranged && styles.edgeToEdge,
        { width, height: outfitCardHeight(match, width) },
      ]}
    >
      <OutfitImages
        match={match}
        footwear={cardShoe(match)}
        width={arranged ? width : cardContentWidth(width)}
        imageSize={300}
        imageStyle={styles.photo}
      />

      {/* Just the heart - the broken heart is on the outfit screen. */}
      <OutfitHearts
        favourite={match.favourite}
        onFavourite={card.toggleFavourite}
        size="small"
        style={cardHeart}
      />

      {selected ? <SelectionHalo radius={gridCard.radius} /> : null}

      {selectMode && <SelectedTick checked={selected} />}
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  card: cardBox,
  // OUTFIT-CARD #4 (new).
  // (Each side spelled out: cardBox sets them one by one, and those win
  // over a plain `padding`.)
  edgeToEdge: {
    paddingTop: 0,
    paddingHorizontal: 0,
    paddingBottom: 0,
  },
  photo: {
    backgroundColor: "transparent",
  },
});
