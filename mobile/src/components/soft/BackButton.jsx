// The way back from a page: the plain header arrow (IconButton), the same
// in a top panel (PageHeader) and in the stack header
// (app/(tabs)/(today,wardrobe,outfits,create,plan)/_layout.jsx). Goes back
// unless given its own `onPress`.

import { router } from "expo-router";

import { iconSizes, space } from "../../theme/soft";
import { IconButton } from "./IconButton";

// OUTFIT-PANEL: a page with no header bar, the arrow on its own in the
// top-left corner (the item page, the outfit screen): how far down its
// fully open pull-up panel starts, to clear the arrow. (Was
// ItemPullUpView's own BACK_CLEARANCE.)
export const FLOATING_BACK_CLEARANCE = space.xxs + iconSizes.regular + space.sm;

export const BackButton = ({ onPress, label = "Back" }) => (
  <IconButton icon="arrow-left" label={label} onPress={onPress ?? (() => router.back())} />
);
