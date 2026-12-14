// An outfit's favourite heart - in an outfit card's corner (small, just
// the heart) and the outfit screen's (regular). With `onMismatch` (the
// outfit screen), the broken heart (mark two of its items as a mismatch)
// straight underneath. With `onEdit` (the outfit screen), a
// pencil under those edits its items (and arranges it). Position it with
// `style`.

// EDIT-BUTTON: MaterialCommunityIcons no longer used here.
import { StyleSheet, View } from "react-native";

import { space } from "../../theme/soft";
import { IconButton } from "../soft/IconButton";
import { ThinIcons } from "../soft/ThinIcons"; // EDIT-BUTTON
import { FavouriteHeart } from "../ui/FavouriteHeart";

export const OutfitHearts = ({ favourite, onFavourite, onMismatch, onEdit, size = "regular", style }) => (
  <View style={[styles.hearts, style]}>
    <FavouriteHeart favourite={favourite} onPress={onFavourite} size={size} />
    {onMismatch ? (
      <IconButton
        icon="heart-broken"
        iconSet={ThinIcons} // EDIT-BUTTON: thin line, as Today (was MaterialCommunityIcons "heart-broken-outline")
        label="Mismatch"
        onPress={onMismatch}
        size={size}
        tone="main" // OVERHAUL #12: was "quiet"
        hitSlop={10}
      />
    ) : null}
    {onEdit ? (
      <IconButton
        icon="pencil"
        iconSet={ThinIcons} // EDIT-BUTTON: thin line, as Today (was MaterialCommunityIcons "pencil-outline")
        label="Edit outfit"
        onPress={onEdit}
        size={size}
        tone="main" // OVERHAUL #12: was "quiet"
        hitSlop={10}
      />
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  hearts: {
    alignItems: "center",
    gap: space.xs,
  },
});
