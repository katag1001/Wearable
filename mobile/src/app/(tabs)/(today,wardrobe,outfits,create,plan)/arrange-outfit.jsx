// Arrange an outfit by hand: its pieces (and the shoes shown with it) as
// cut-outs on a canvas, to move, resize and layer (components/outfits/
// ArrangeCanvas). Opened from the outfit screen's arrange icon, with the
// outfit handed over (outfitHandoff handOverOutfitToArrange). It starts
// from the outfit's saved arrangement, or the automatic rows.
// The header's tick saves it (PUT /match/:id/layout - which marks the
// outfit as changed by hand, so rematching leaves it alone); "Back to
// rows" undoes the arrangement (stickers too). Saved, it shows that way
// everywhere the outfit does (OutfitImages). Its stickers and background
// show and its stickers move like the clothes; they're added and taken off
// in the outfit builder. Leaving with a change asks first.

import { useEffect, useState } from "react";
import { router, Stack, usePreventRemove } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { saveMatchLayout } from "@core/api/matches.js";
import { getErrorMessage } from "@core/api/errors.js";
import {
  CANVAS_ASPECT,
  defaultLayout,
  hasLayout,
  toSavedLayout,
} from "@core/outfits/outfitLayout.js";

import { colors } from "../../../theme/tokens";
import { iconSizes, space, type } from "../../../theme/soft";
import { Atmosphere, BubbleLoader, IconButton, useHeaderSpace } from "../../../components/soft";
import { Button, Message } from "../../../components/ui";
import { showDialog } from "../../../components/soft/Dialog";
import { ArrangeCanvas } from "../../../components/outfits/ArrangeCanvas";
import { OutfitBackground } from "../../../components/outfits/OutfitBackground";
import { backgroundById, outfitPieces } from "../../../components/outfits/decorations";
import {
  markOutfitEdited,
  markOutfitEditResult,
  takeOutfitToArrange,
} from "../../../components/outfits/outfitHandoff";
import { markOutfitsChanged } from "../../../components/outfits/outfitsChanged";

const SaveButton = ({ onPress, disabled, saving }) =>
  saving ? (
    <BubbleLoader size={iconSizes.regular} fill={false} />
  ) : (
    <IconButton icon="check" label="Save arrangement" onPress={onPress} disabled={disabled} />
  );

export default function ArrangeOutfitScreen() {
  // { match, footwear }, once - opened with none, it goes back.
  const [handedOver] = useState(() => takeOutfitToArrange());
  const match = handedOver?.match ?? null;
  const footwear = handedOver?.footwear ?? null;

  const [pieces, setPieces] = useState(() => (match ? outfitPieces(match, footwear) : []));
  // "Back to rows" pressed, with nothing moved since: saving clears it.
  const [toRows, setToRows] = useState(false);
  const [changed, setChanged] = useState(false);
  const [selectedKey, setSelectedKey] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);
  // The space the canvas has, once measured.
  const [area, setArea] = useState(null);

  const headerSpace = useHeaderSpace();

  useEffect(() => {
    if (!match) router.back();
  }, [match]);

  useEffect(() => {
    if (saved) router.back();
  }, [saved]);

  usePreventRemove(changed && !saved, ({ repeat }) => {
    showDialog("Discard changes?", "Your arrangement isn't saved.", [
      { text: "Keep arranging", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: repeat },
    ]);
  });

  if (!match) return null;

  // `next`: the pieces, or a function of the current ones (so a tap's
  // layering never undoes a drag that landed just before it).
  const update = (next) => {
    setPieces(next);
    setToRows(false);
    setChanged(true);
  };

  const moveTo = (key, front) =>
    update((current) => {
      const piece = current.find((entry) => entry.key === key);

      if (!piece) return current;

      const rest = current.filter((entry) => entry.key !== key);

      return front ? [...rest, piece] : [piece, ...rest];
    });

  const sendToBack = () => {
    if (selectedKey) moveTo(selectedKey, false);
  };

  const backToRows = () => {
    const clothes = (match.clothes || []).filter((item) => item?.imageKey);
    setPieces(defaultLayout(clothes, footwear?.imageKey ? footwear : null));
    setSelectedKey(null);
    setToRows(true);
    setChanged(hasLayout(match) || changed);
  };

  const save = async () => {
    setSaving(true);
    setError(null);

    try {
      const result = await saveMatchLayout(match._id, toRows ? null : toSavedLayout(pieces));
      const fields = { layout: result.layout ?? null, userEdited: true };

      markOutfitEditResult({ ...match, ...fields }, footwear);
      markOutfitEdited(match._id, fields);
      markOutfitsChanged();
      setSaved(true);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save the arrangement"));
      setSaving(false);
    }
  };

  // The canvas: as big as fits the space, keeping its shape.
  const canvasWidth = area
    ? Math.floor(Math.min(area.width, area.height / CANVAS_ASPECT))
    : 0;

  return (
    <SafeAreaView style={[styles.screen, { paddingTop: headerSpace }]} edges={["bottom"]}>
      <Atmosphere />

      <Stack.Screen
        options={{
          title: "Arrange outfit",
          headerRight: () => (
            <SaveButton onPress={save} disabled={!changed} saving={saving} />
          ),
        }}
      />

      <Text style={styles.hint}>
        Touch to bring to the front · drag to move · pinch to resize · twist to turn stickers and words
      </Text>

      <View
        style={styles.canvasSpace}
        onLayout={(event) => setArea(event.nativeEvent.layout)}
      >
        {/* The background fills the outfit's whole space, behind it. */}
        <OutfitBackground background={backgroundById(match.background)} />
        {canvasWidth > 0 ? (
          <ArrangeCanvas
            pieces={pieces}
            width={canvasWidth}
            selectedKey={selectedKey}
            onSelect={setSelectedKey}
            onChange={update}
          />
        ) : null}
      </View>

      <Message text={error} />

      <View style={styles.actions}>
        <Button
          label="Send to back"
          variant="secondary"
          onPress={sendToBack}
          disabled={!selectedKey}
        />
        <Button label="Back to rows" variant="text" onPress={backToRows} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.pageBackground,
  },
  hint: {
    ...type.caption,
    textAlign: "center",
    marginTop: space.xs,
    marginHorizontal: space.gutter,
  },
  canvasSpace: {
    flex: 1,
    marginHorizontal: space.gutter,
    marginVertical: space.sm,
    justifyContent: "center",
  },
  actions: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.gutter,
    paddingBottom: space.sm,
  },
});
