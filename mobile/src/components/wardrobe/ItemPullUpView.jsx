// An existing item laid out like an outfit (outfit.jsx): its photo filling
// the page, and `children` (ItemPanel - its buttons and details) on a
// pull-up panel - it opens part way up, drags down to see the photo on its own, or
// up to see every field. The photo shrinks and moves up as the panel rises
// to part way (usePhotoFollowsPanel). Tap the photo, or the camera in the
// corner, to change it: the new photo is cut out on the phone first
// (PhotoPicker's choosePhoto), with "Use original photo" in the other
// corner to swap.
// There's no Save or Cancel: the screen saves on leaving
// (useSaveItemOnLeave), behind a "Saving…" cover. `scroll={false}` keeps
// the panel's content still (the item's buttons, which fit).
// ITEM-TABS: `expanded` (the Details tab) lets the panel be pulled up
// fully; without it the panel goes no higher than part way. (ITEM-STRIP:
// it used to slide the panel up and down by itself.)
// ITEM-TOP: no stack header (the page hides it) - just the back arrow in
// the photo's top-left corner ("Use original photo" moves under it), so
// the photo runs up to the top of the page, below the status bar with
// some room. The item's name is on the panel (ItemPanel). Fully open, the
// panel stops below the arrow.

import { useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors } from "../../theme/tokens";
import { space } from "../../theme/soft";
import {
  Atmosphere,
  BackButton,
  BubbleLoader,
  FLOATING_BACK_CLEARANCE,
  IconButton,
  PULL_UP_PEEK,
  PullUpPanel,
  PullUpScrollView,
} from "../soft";
import { Button } from "../ui";
import { DEFAULT_PHOTO_ASPECT, ItemPhoto } from "./ItemPhoto";
import { askForPhoto, shownPhotoSource, swapPhoto, swapPhotoLabel } from "./PhotoPicker";
import { usePhotoFollowsPanel } from "./usePhotoFollowsPanel";

// How much of the page the details panel covers part way up (as on the
// outfit screen). Fully open, it reaches the back arrow.
// ITEM-SPACING / ITEM-TABS: taller, for the panel's roomier spacing and
// its tabs (was 0.42, then 0.47).
const PART_WAY = 0.52;

// The panel's stops (below): tucked away, part way, fully open.
const PART_WAY_STOP = 1;

// ITEM-TOP: the room above the photo, below the status bar.
const TOP_ROOM = space.sm;
// ITEM-TOP: how far down the fully open panel starts - below the back
// arrow in the photo's corner (OUTFIT-PANEL: shared, soft/BackButton).
const BACK_CLEARANCE = FLOATING_BACK_CLEARANCE;

export const ItemPullUpView = ({ form, scroll = true, expanded = false, children }) => {
  // ITEM-TOP: was the stack header's height (useHeaderSpace).
  const insets = useSafeAreaInsets();
  const headerSpace = insets.top + TOP_ROOM;
  const [pageHeight, setPageHeight] = useState(0);
  const panelOffset = useRef(new Animated.Value(0)).current;
  const [panelHeight, setPanelHeight] = useState(0);
  const [aspect, setAspect] = useState(DEFAULT_PHOTO_ASPECT);
  const partWay = Math.round(pageHeight * PART_WAY);
  // ITEM-TABS: no sliding on its own any more (ITEM-STRIP slid it fully
  // open with Details and back with a ref's goTo) - with Details the user
  // can pull it up; leaving Details while it's up, PullUpPanel brings it
  // back to part way, its new highest stop.

  const follow = usePhotoFollowsPanel({
    aspect,
    panelOffset,
    panelHeight,
    openVisible: partWay,
  });

  // Cutting a newly chosen photo out on the phone (PhotoPicker).
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const changePhoto = () => askForPhoto(form.setSelectedImage, setPreparingPhoto);
  const swapLabel = swapPhotoLabel(form.selectedImage);

  return (
    <View
      style={[styles.screen, { paddingTop: headerSpace }]}
      onLayout={(event) =>
        setPageHeight(event.nativeEvent.layout.height - headerSpace)
      }
    >
      <Atmosphere />

      {/* The photo, laid out to the panel's tucked-away top. */}
      <View style={styles.photoArea}>
        <View style={styles.fill} onLayout={follow.onLayout}>
          <Animated.View style={[styles.fill, follow.style]}>
            <ItemPhoto
              source={shownPhotoSource(form.selectedImage, form.formData.imageKey)}
              aspect={aspect}
              onAspect={setAspect}
              onPress={changePhoto}
            />
          </Animated.View>
        </View>

        {/* ITEM-TOP: the way back, on its own (was the stack header's). */}
        <View style={styles.cornerBack}>
          <BackButton />
        </View>

        <IconButton
          icon="camera"
          label="Change photo"
          tone="quiet"
          onPress={changePhoto}
          hitSlop={10}
          style={styles.cornerIcon}
        />

        {/* A newly chosen photo: cut-out <-> as taken. */}
        {swapLabel ? (
          <Button
            label={swapLabel}
            variant="secondary"
            onPress={() => form.setSelectedImage(swapPhoto(form.selectedImage))}
            style={styles.cornerSwap}
          />
        ) : null}
      </View>

      {pageHeight > 0 && (
        <PullUpPanel
          // ITEM-SPACING: fully open only with Details showing - the
          // buttons fill the part-way panel, so it stops there (was always
          // [PULL_UP_PEEK, partWay, "full"]).
          stops={expanded ? [PULL_UP_PEEK, partWay, "full"] : [PULL_UP_PEEK, partWay]}
          initialStop={PART_WAY_STOP}
          offset={panelOffset}
          onHeight={setPanelHeight}
          // ITEM-TOP: fully open, below the back arrow (was pageHeight).
          style={{ height: pageHeight - BACK_CLEARANCE }}
          // Part way up, dragging the details moves the panel, so it opens
          // fully from anywhere on it; fully open, they scroll.
          dragContent
        >
          <PullUpScrollView
            style={styles.fill}
            contentContainerStyle={styles.details}
            scrollEnabled={scroll}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </PullUpScrollView>
        </PullUpPanel>
      )}

      {/* Saving on the way out, or cutting out a new photo. */}
      {form.saving || preparingPhoto ? (
        <View style={styles.saving}>
          <BubbleLoader text={form.saving ? "Saving…" : "Preparing photo…"} />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.pageBackground,
  },
  fill: {
    flex: 1,
  },
  // Always laid out to the panel's tucked-away top (just the peek below).
  photoArea: {
    flex: 1,
    marginHorizontal: space.gutter,
    // ITEM-TOP: the room's in TOP_ROOM now (was marginTop space.xs).
    marginBottom: PULL_UP_PEEK + space.sm,
  },
  cornerIcon: {
    position: "absolute",
    top: space.xxs,
    right: space.xxs,
  },
  // ITEM-TOP (new).
  cornerBack: {
    position: "absolute",
    top: space.xxs,
    left: space.xxs,
  },
  // ITEM-TOP: under the back arrow (was top space.xxs).
  cornerSwap: {
    position: "absolute",
    top: BACK_CLEARANCE,
    left: space.xxs,
  },
  details: {
    // ITEM-BOTTOM: at least the panel's showing part (PullUpScrollView pads
    // off what's below the screen), so ItemPanel can put Delete at its
    // bottom.
    flexGrow: 1,
    paddingHorizontal: space.gutter,
    paddingBottom: space.lg,
    gap: space.sm,
  },
  // Over everything, so nothing's changed while it saves.
  saving: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.pageBackground,
    opacity: 0.9,
  },
});
