// Change shoes: the whole Today page while open, with the outfit's shoes
// one at a time, best first, swiped like the outfits (next lowers the
// pairing of the shoe being left). Shown in place of the page, not in a
// Modal or over it: swiping didn't work inside a Modal. `onChoose(shoe)`
// may return a promise (saving the worn outfit's shoes); it closes unless
// that resolves false. Choosing is the heart, as when choosing an outfit;
// `wearing`: it wears them (the worn outfit's shoes), otherwise it picks
// them for the outfit on show. `chooseLabel` is the heart's label.
// Logic: useShoeChooser (shared with the web's popup).

import { useEffect, useRef, useState } from "react";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Image } from "expo-image";
import { BackHandler, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useShoeChooser } from "@core/hooks/useShoeChooser.js";
import { photoSource } from "@core/images/photoSource.js";

import { colors } from "../../theme/tokens";
import { space } from "../../theme/soft";
import { Atmosphere, SheetHeader } from "../soft";
import { Loading } from "../ui";
import { ActionButton, ActionRow } from "./ActionButton";
import { SwipeDeck } from "./SwipeDeck";
import { OutfitDots } from "./OutfitDots"; // OVERHAUL #32

const shoePhoto = (shoe) => photoSource(shoe?.imageKey, 800);

export const ShoeChooser = ({
  footwear,
  outfit,
  startShoe,
  chooseLabel,
  wearing = false,
  onChoose,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { shoes, current, index, goNext, goPrev } = useShoeChooser({
    footwear,
    outfit,
    startShoe,
  });

  // The shoes either side, loaded ahead so a swipe lands on a ready photo.
  useEffect(() => {
    const count = shoes.length;

    if (count <= 1) return;

    const neighbours = [shoes[(index + 1) % count], shoes[(index - 1 + count) % count]]
      .map(shoePhoto)
      .filter(Boolean);

    if (neighbours.length) {
      Image.prefetch(neighbours.map((photo) => photo.uri), { headers: neighbours[0].headers }).catch(() => {});
    }
    // Once per shoe shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, shoes.length]);

  const [saving, setSaving] = useState(false);

  const close = () => {
    if (!saving) onClose();
  };

  // Android's back button closes the panel, as it would a Modal.
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      closeRef.current();
      return true;
    });

    return () => subscription.remove();
  }, []);

  const choose = async () => {
    setSaving(true);
    const done = await onChoose(current);
    setSaving(false);

    if (done !== false) onClose();
  };

  return (
    <View
      style={[
        styles.page,
        {
          paddingTop: insets.top + space.sm,
          paddingBottom: space.sm,
        },
      ]}
    >
      <Atmosphere />

      <SheetHeader title={"Change shoes"} onClose={close} />

      {current ? (
        <SwipeDeck
          enabled={shoes.length > 1}
          onNext={goNext}
          onPrev={goPrev}
          noun="shoes"
          fill
          // OVERHAUL #32: dots under it instead of side arrows, like Today.
          arrows={false}
        >
          {/* Not touchable, so drags land on the card and swipe it. */}
          <View style={styles.photo}>
            {/* recyclingKey blanks it on a new shoe, so the old one
                never shows on the incoming card. */}
            <Image
              source={shoePhoto(current)}
              recyclingKey={current._id}
              style={styles.image}
              contentFit="contain"
              transition={150}
              accessibilityLabel={current.name}
            />
          </View>
        </SwipeDeck>
      ) : (
        <Loading text="Loading footwear…" />
      )}

      {/* OVERHAUL #32 (new): Today's dots for the shoes. */}
      {current ? (
        <OutfitDots count={shoes.length} index={index} onNext={goNext} onPrev={goPrev} />
      ) : null}

      {/* The same heart as choosing an outfit, whether it wears them now
          (the worn outfit) or picks them for the outfit on show. */}
      <ActionRow>
        <ActionButton
          icon="heart-outline"
          iconSet={MaterialCommunityIcons}
          label={chooseLabel}
          onPress={current ? choose : undefined}
          loading={saving}
        />
      </ActionRow>
    </View>
  );
};

const styles = StyleSheet.create({
  page: {
    flex: 1,
    gap: space.md,
    paddingHorizontal: space.lg,
    backgroundColor: colors.pageBackground,
  },
  photo: {
    flex: 1,
    pointerEvents: "none",
  },
  image: {
    flex: 1,
    width: "100%",
  },
});
