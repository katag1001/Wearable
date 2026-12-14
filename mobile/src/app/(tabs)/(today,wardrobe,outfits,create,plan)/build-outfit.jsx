// Build an outfit by hand. The body - the outfit to arrange and the
// pull-up panel of clothes - is components/outfits/OutfitBuilder, shared
// with the Plan tab's Build your own (plan-build.jsx). This screen adds the
// header: the back arrow, the title and a plain + icon to save it (as
// Wardrobe's and Outfits' + are), and what saving does.
// Shoes (one pair, optional) are saved as the shoes Today shows first with
// it, and on its card in Outfits. Building an outfit that already exists
// just adds the shoes to it.
// ?edit=1 (the pencil - on the outfit screen, Today's card and Plan's
// Generate; EDIT-BUTTON added the last two): "Edit outfit" - the outfit handed
// over (takeOutfitToEdit) starts picked, with its first pair of shoes and
// its own arrangement, and the header's + is a tick, faded until
// something's changed (the arrangement included). Saving goes back to the
// screen it came from, which switches to what the edit became, and tells Today
// and the Outfits list; leaving with a change asks first.
// ?start=<id>&startKind=clothing|footwear (an item page's Create outfit):
// a new outfit with that item (or pair of shoes) already picked.
// Logic: useCreateMatch (shared with the web's Build Outfits page).

import { useEffect, useState } from "react";
import { router, Stack, useLocalSearchParams, usePreventRemove } from "expo-router";
import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useCreateMatch } from "@core/hooks/useCreateMatch.js";

import { colors } from "../../../theme/tokens";
import { iconSizes, space } from "../../../theme/soft";
import { markOutfitsChanged } from "../../../components/outfits/outfitsChanged";
import {
  markOutfitEditResult,
  markOutfitReplaced,
  markOutfitsRemoved,
  takeOutfitToEdit,
} from "../../../components/outfits/outfitHandoff";
import { OutfitBuilder } from "../../../components/outfits/OutfitBuilder";
import { Atmosphere, BubbleLoader, IconButton, useHeaderSpace } from "../../../components/soft";
import { showDialog } from "../../../components/soft/Dialog";

// The header's save button: a plain +, faded until the outfit has an
// item (editing: a tick, faded until something's changed too); the
// breathing bubble while it saves.
const SaveButton = ({ onPress, disabled, saving, editing }) =>
  saving ? (
    <BubbleLoader size={iconSizes.regular} fill={false} />
  ) : (
    <IconButton
      icon={editing ? "check" : "plus"}
      label={editing ? "Save changes" : "Save this outfit"}
      onPress={onPress}
      disabled={disabled}
    />
  );

// A saved edit, handed back: the outfit screen switches to what it
// became, Today swaps it in (or drops it), the Outfits list refreshes.
const handBackEdit = (editingId, { edited, shoe }) => {
  const { match, deletedId, today } = edited;

  markOutfitEditResult(match, shoe);
  if (deletedId) markOutfitsRemoved([deletedId]);
  if (today) markOutfitReplaced(today.fromId, match, today.onList);
  // Only its shoes (or arrangement) changed: the same outfit, updated.
  if (!today && String(match._id) === String(editingId)) {
    markOutfitReplaced(editingId, match, true);
  }
  markOutfitsChanged();
};

export default function BuildOutfitScreen() {
  const { edit, start, startKind } = useLocalSearchParams();
  // Editing: the outfit handed over (once - opened with none, it builds).
  const [editing] = useState(() => (edit === "1" ? takeOutfitToEdit() : null));
  // An item page's Create outfit: the item to start with.
  const [startWith] = useState(() =>
    typeof start === "string" && start
      ? { id: start, kind: startKind === "footwear" ? "footwear" : "clothing" }
      : null
  );
  const builder = useCreateMatch({ editing, startWith });
  // Set once a saved edit may leave without asking.
  const [editSaved, setEditSaved] = useState(false);
  // The header is transparent: start below it.
  const headerSpace = useHeaderSpace();

  const { result } = builder;
  const empty = builder.selectedItems.length === 0;

  // Editing: the back arrow, Android's back button and swiping back ask
  // before letting a change go.
  usePreventRemove(!!editing && builder.changed && !editSaved, ({ repeat }) => {
    showDialog("Discard changes?", "Your changes to this outfit aren't saved.", [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: repeat },
    ]);
  });

  // A saved edit goes straight back, once it may leave.
  useEffect(() => {
    if (editSaved) router.back();
  }, [editSaved]);

  // Show the outcome of a submit once.
  useEffect(() => {
    if (!result) return;

    if (result.ok && result.edited) {
      handBackEdit(editing._id, result);
      setEditSaved(true);
      return;
    }

    if (result.ok) {
      markOutfitsChanged();
    }

    const okButtons = [
      { text: "Build another", onPress: builder.clearResult },
      { text: "See outfits", onPress: () => router.back() },
    ];

    showDialog(
      result.title,
      result.message,
      result.ok ? okButtons : [{ text: "OK", onPress: builder.clearResult }]
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  return (
    <SafeAreaView
      style={[styles.screen, { paddingTop: headerSpace }]}
      // PANEL-BOTTOM: no edges, so the clothes panel sits right on the tab
      // bar (which already keeps clear of the phone's bottom edge), as on
      // Plan's Build your own. Was edges={["bottom"]} - a gap under it.
      edges={[]}
    >
      <Atmosphere />

      <Stack.Screen
        options={{
          title: editing ? "Edit outfit" : "Build outfit",
          headerRight: () => (
            <SaveButton
              onPress={builder.submit}
              disabled={empty || (!!editing && !builder.changed)}
              saving={builder.submitting}
              editing={!!editing}
            />
          ),
        }}
      />

      <OutfitBuilder builder={builder} outfitAreaStyle={styles.outfitArea} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.pageBackground,
  },
  // The outfit sits straight on the page, under the header.
  outfitArea: {
    marginTop: space.xs,
    paddingTop: space.md,
  },
});
