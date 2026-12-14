// The broken heart: the whole Today page while open, for the outfit on
// screen. "Dislike this outfit" deletes it, whatever it is; "Too hot" / "too cold" move its range a degree and hide it for
// today; "Mismatch" goes on to picking the two items that don't go
// together; "Can't wear this with tights" (only for an outfit there thanks
// to tights) goes on to choosing this outfit or its skirt, dress or
// shorts; "Not appropriate for [tag]" (only for an outfit with today's
// tag) takes the tag off it. Each moves on to the next outfit once saved. Shown in place of
// the page, like ShoeChooser. Android's back button goes back a step, then
// closes.
// FEEDBACK-BUBBLE: on the phone it opens only as the Mismatch page
// (`startStep="mismatch"`) - the choices are in Today's FeedbackBubble -
// and Android's back button then closes it. The choices step below is
// kept but no longer reached from Today.
// Logic: useOutfitFeedback (shared with the web's popup).

import { useEffect, useRef } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useOutfitFeedback } from "@core/hooks/useOutfitFeedback.js";
import {
  DISLIKE,
  NO_TIGHTS_ITEM,
  NO_TIGHTS_OUTFIT,
  NOT_FOR_TAG,
  TOO_COLD,
  TOO_HOT,
} from "@core/today/outfitFeedback.js";

import { colors } from "../../theme/tokens";
import { space } from "../../theme/soft";
import { MismatchPicker } from "../outfits/MismatchPicker";
import { Atmosphere, SheetHeader } from "../soft";
import { Button } from "../ui";

export const OutfitFeedback = ({ today, onClose, startStep = "choose" }) => {
  const insets = useSafeAreaInsets();
  const feedback = useOutfitFeedback({ today, onClose, startStep });
  const picking = feedback.step === "mismatch";
  const choosingTights = feedback.step === "tights";

  const TITLES = {
    choose: "Not this outfit?",
    mismatch: "Mismatch",
    tights: "Not with tights",
  };

  const close = () => {
    if (!feedback.saving) onClose();
  };

  const back = () => {
    if (feedback.saving) return;

    // FEEDBACK-BUBBLE: opened on a later step, back closes too.
    if (feedback.step === "choose" || feedback.step === startStep) onClose();
    else feedback.backToChoices();
  };

  const backRef = useRef(back);
  backRef.current = back;

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      backRef.current();
      return true;
    });

    return () => subscription.remove();
  }, []);

  return (
    <View
      style={[
        styles.page,
        { paddingTop: insets.top + space.sm, paddingBottom: space.sm },
      ]}
    >
      <Atmosphere />

      <SheetHeader title={TITLES[feedback.step]} onClose={close} />

      {picking ? (
        <MismatchPicker
          clothes={feedback.clothes}
          isSelected={feedback.isSelected}
          onToggle={feedback.toggleItem}
          canConfirm={feedback.canConfirmMismatch}
          alwaysLabel={feedback.alwaysLabel}
          alwaysForSubtypes={feedback.alwaysForSubtypes}
          onToggleAlways={feedback.toggleAlways}
          saving={feedback.saving === "mismatch"}
          onConfirm={feedback.confirmMismatch}
          // MISMATCH-NO-BACK: onBack={back} removed (the picker's Back).
        />
      ) : choosingTights ? (
        <View style={styles.options}>
          <Button
            label="Just this outfit"
            variant="secondary"
            onPress={feedback.noTightsForOutfit}
            loading={feedback.saving === NO_TIGHTS_OUTFIT}
          />
          {feedback.tightsItem ? (
            <Button
              label={`Never with this ${feedback.tightsItem.name}`}
              variant="secondary"
              onPress={feedback.noTightsForItem}
              loading={feedback.saving === NO_TIGHTS_ITEM}
            />
          ) : null}
          <Button label="Back" variant="text" onPress={back} />
        </View>
      ) : (
        <View style={styles.options}>
          <Button
            label="Dislike this outfit"
            variant="secondary"
            onPress={feedback.dislike}
            loading={feedback.saving === DISLIKE}
          />
          <Button label="Mismatch" variant="secondary" onPress={feedback.startMismatch} />
          {feedback.offersTights ? (
            <Button
              label="Can't wear this with tights"
              variant="secondary"
              onPress={feedback.startTights}
            />
          ) : null}
          {feedback.offersTag ? (
            <Button
              label={`Not appropriate for ${feedback.todayTag}`}
              variant="secondary"
              onPress={feedback.notForTag}
              loading={feedback.saving === NOT_FOR_TAG}
            />
          ) : null}
          {/* tooHot moves the range up (warmer days), so today was too cold for it */}
          <Button
            label="Today's weather too cold for this"
            variant="secondary"
            onPress={feedback.tooHot}
            loading={feedback.saving === TOO_HOT}
          />
          <Button
            label="Today's weather too hot for this"
            variant="secondary"
            onPress={feedback.tooCold}
            loading={feedback.saving === TOO_COLD}
          />
          <Button label="Cancel" variant="text" onPress={close} />
        </View>
      )}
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
  options: {
    flex: 1,
    justifyContent: "center",
    gap: space.sm,
  },
});
