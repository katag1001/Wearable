// The outfit screen's broken heart, in place of the screen's content:
// first "Dislike this outfit" (deletes it, whatever it is -
// server/services/dislikeService.js) or "Mismatch", which goes on to
// picking the two items that don't go together and does what Mismatch on
// Today does (server/services/mismatchService.js). Either calls
// `onRemoved(deletedMatchIds)` once saved. Back, the back arrow in its top
// panel or Android's back button goes back a step from the item picker,
// otherwise closes. The choice looks like Today's (today/OutfitFeedback).
// Logic: useOutfitMismatch.

import { useEffect, useRef, useState } from "react";
import { BackHandler, StyleSheet, View } from "react-native";

import { useOutfitMismatch } from "@core/hooks/useOutfitMismatch.js";

import { space } from "../../theme/soft";
import { Button, Message, Screen } from "../ui";
import { MismatchPicker } from "./MismatchPicker";

const TITLES = {
  choose: "Not this outfit?",
  mismatch: "Mismatch",
};

export const OutfitMismatch = ({ match, onClose, onRemoved }) => {
  const [error, setError] = useState(null);
  const mismatch = useOutfitMismatch({ match, onRemoved, onError: setError });

  const back = () => {
    if (mismatch.saving) return;

    if (mismatch.step === "mismatch") mismatch.backToChoices();
    else onClose();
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
    <Screen
      pageTitle={TITLES[mismatch.step]}
      onBack={back}
      scroll={false}
      contentStyle={styles.content}
    >
      <Message text={error} />
      {mismatch.step === "mismatch" ? (
        <MismatchPicker
          clothes={mismatch.clothes}
          isSelected={mismatch.isSelected}
          onToggle={mismatch.toggleItem}
          canConfirm={mismatch.canConfirm}
          alwaysLabel={mismatch.alwaysLabel}
          alwaysForSubtypes={mismatch.alwaysForSubtypes}
          onToggleAlways={mismatch.toggleAlways}
          saving={mismatch.saving === "mismatch"}
          onConfirm={mismatch.confirm}
          // MISMATCH-NO-BACK: onBack={back} removed (the picker's Back).
        />
      ) : (
        <View style={styles.options}>
          <Button
            label="Dislike this outfit"
            variant="secondary"
            onPress={mismatch.dislike}
            loading={mismatch.saving === "dislike"}
          />
          <Button
            label="Mismatch"
            variant="secondary"
            onPress={mismatch.startMismatch}
            disabled={!!mismatch.saving}
          />
          <Button label="Back" variant="text" onPress={back} />
        </View>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    gap: space.md,
  },
  options: {
    flex: 1,
    justifyContent: "center",
    gap: space.sm,
  },
});
