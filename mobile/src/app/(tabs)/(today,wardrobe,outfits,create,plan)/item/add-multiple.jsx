// "Add multiple" (from the + menu, soft/AddMenu): choose up to 30 photos
// at once; each is cut out and analysed as adding one item does
// (useMultiPhotoAnalysis, a couple at a time - a failed one doesn't stop
// the rest), behind a loading bubble and a note that it might take a while.
// Then a list of them (wardrobe/MultiAddRow): the photo with its name,
// type and colours, and Edit - the same review form as adding one item
// (AnalysedItemReview), whose Save saves that item straight away. A failed
// one says so, with "Fill in manually" (the item form, the photo
// attached). "Save all" saves every analysed item still unsaved as it is,
// skipping failed ones.
//
// The screen has to stay open: leaving with anything unsaved asks first,
// and every unsaved photo is discarded on leaving. Without AI (the user
// opted out) every photo is ready to fill in by hand.

import { useEffect, useState } from "react";
import { router, usePreventRemove } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { useAiConsent } from "@core/hooks/useAiConsent.js";
import { MAX_PHOTOS, useMultiPhotoAnalysis } from "@core/hooks/useMultiPhotoAnalysis.js";
import { useUserGender } from "@core/hooks/useUserGender.js";
import { useWardrobeItemForm } from "@core/hooks/useWardrobeItemForm.js";
import { photoSource } from "@core/images/photoSource.js";
import { WARDROBE_KIND_LIST } from "@core/wardrobe/itemKinds.js";

import { space, type } from "../../../../theme/soft";
import { pickImages } from "../../../../platform/imagePicker";
import { cutOutPhoto } from "../../../../platform/garmentCutout";
import { BubbleCelebration } from "../../../../components/soft";
import { BubbleLoader } from "../../../../components/soft/BubbleLoader";
import { showDialog } from "../../../../components/soft/Dialog";
import { Button, ImageTile, ListRow, Loading, Message, Screen } from "../../../../components/ui";
import { AiConsentPrompt } from "../../../../components/wardrobe/AiConsentPrompt";
import { AnalysedItemReview } from "../../../../components/wardrobe/AnalysedItemReview";
import { markWardrobeChanged } from "../../../../components/wardrobe/itemHandoff";
import { ItemForm } from "../../../../components/wardrobe/ItemForm";
import { MultiAddRow } from "../../../../components/wardrobe/MultiAddRow";
import { PhotoChoice } from "../../../../components/wardrobe/PhotoChoice";

// A panel page (ui/Screen's pageTitle), like Add item.
const TITLE = "Add multiple";
const back = () => router.back();

const shownPhoto = (row) =>
  row.image?.imageKey ? photoSource(row.image.imageKey, 900) : row.photo?.uri ? { uri: row.photo.uri } : null;

// "Fill in manually": the full item form with the row's photo - the one
// made, or, if none could be, the photo as picked (saved as taken).
const ManualItem = ({ row, kind, onSaved, onCancel }) => {
  const form = useWardrobeItemForm({
    kind,
    prefill: row.image ? { fields: { ...row.image }, fromAnalysis: false } : null,
    onSaved,
    singlePage: true,
  });

  const { setSelectedImage } = form;
  useEffect(() => {
    if (!row.image && row.photo) setSelectedImage(row.photo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Screen pageTitle={form.title} onBack={onCancel}>
      <ItemForm form={form} onCancel={onCancel} />
    </Screen>
  );
};

export default function AddMultipleScreen() {
  const consent = useAiConsent();
  const useAi = consent.choice === true;
  const gender = useUserGender();
  const flow = useMultiPhotoAnalysis({ useAi, cutOut: cutOutPhoto, gender });

  // Shrinking the chosen photos, before the batch starts.
  const [preparing, setPreparing] = useState(false);
  // The row being edited (its id), and for a failed one the kind chosen.
  const [editingId, setEditingId] = useState(null);
  const [manualKind, setManualKind] = useState(null);
  const [celebrating, setCelebrating] = useState(false);

  const editing = flow.rows.find((row) => row.id === editingId) || null;

  const closeEditor = () => {
    setEditingId(null);
    setManualKind(null);
  };

  // Back from an item's form returns to the list; leaving the list with
  // anything unsaved asks first.
  usePreventRemove(!!editing || flow.hasUnsaved || preparing, ({ repeat }) => {
    if (editing) {
      closeEditor();
      return;
    }

    showDialog("Discard these items?", "Anything you haven't saved will be lost.", [
      { text: "Keep adding", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: repeat },
    ]);
  });

  useEffect(() => {
    if (flow.allSaved) setCelebrating(true);
  }, [flow.allSaved]);

  const choose = async () => {
    setPreparing(true);

    try {
      const { photos, tooMany } = await pickImages({ limit: MAX_PHOTOS });

      if (!photos.length) return;

      if (tooMany) {
        showDialog(`Up to ${MAX_PHOTOS} photos`, `Only the first ${MAX_PHOTOS} photos you chose were added.`);
      }

      flow.start(photos);
    } catch (err) {
      showDialog("Photos", err.message);
    } finally {
      setPreparing(false);
    }
  };

  const savedOne = (id) => (saved) => {
    flow.markSaved(id, saved);
    markWardrobeChanged();
    closeEditor();
  };

  const saveAll = async () => {
    const count = await flow.saveAll();
    if (count) markWardrobeChanged();
  };

  /* -------------------- AI consent -------------------- */

  if (consent.loading) {
    return (
      <Screen pageTitle={TITLE} onBack={back} scroll={false}>
        <Loading />
      </Screen>
    );
  }

  if (consent.showPrompt || consent.showSaved) {
    return (
      <Screen pageTitle={TITLE} onBack={back} centered>
        <AiConsentPrompt consent={consent} />
      </Screen>
    );
  }

  /* -------------------- Working through them -------------------- */

  if (preparing || flow.running) {
    const done = flow.rows.filter((row) => row.status !== "waiting" && row.status !== "working").length;

    return (
      <Screen pageTitle={TITLE} onBack={back} scroll={false}>
        <View style={styles.loading}>
          <BubbleLoader
            text={flow.running ? `Analysing your items · ${done} of ${flow.rows.length}` : "Getting your photos ready"}
            fill={false}
          />
          <Text style={styles.note}>This might take a while. Please keep this screen open.</Text>
        </View>
      </Screen>
    );
  }

  /* -------------------- One item's form -------------------- */

  if (editing && editing.status === "ok") {
    return (
      <Screen pageTitle="Edit item" onBack={closeEditor}>
        <AnalysedItemReview
          // A new form when the kind is switched.
          key={`${editing.id}-${editing.kind}`}
          kind={editing.kind}
          prefill={{ fields: { ...editing.fields, ...editing.image }, fromAnalysis: true }}
          photo={shownPhoto(editing)}
          image={editing.image}
          photoChoice={editing.photoChoice}
          onSaved={savedOne(editing.id)}
          onSwitchKind={(fields) => flow.switchKind(editing.id, fields)}
        />
      </Screen>
    );
  }

  if (editing && manualKind) {
    return (
      <ManualItem
        row={editing}
        kind={manualKind}
        onSaved={savedOne(editing.id)}
        onCancel={() => setManualKind(null)}
      />
    );
  }

  if (editing) {
    return (
      <Screen pageTitle="Fill in manually" onBack={closeEditor}>
        <ImageTile source={shownPhoto(editing)} aspectRatio={4 / 5} resizeMode="contain" />
        <PhotoChoice choice={editing.photoChoice} />
        <Message text={editing.error} />
        <Text style={styles.text}>What is it?</Text>
        <View style={styles.kinds}>
          {WARDROBE_KIND_LIST.map(({ kind, label }) => (
            <Button
              key={kind}
              label={label}
              variant="secondary"
              disabled={editing.photoChoice?.swapping}
              onPress={() => setManualKind(kind)}
              style={styles.kind}
            />
          ))}
        </View>
      </Screen>
    );
  }

  /* -------------------- Choose the photos -------------------- */

  if (!flow.rows.length) {
    return (
      <Screen pageTitle={TITLE} onBack={back} centered>
        <Text style={styles.text}>
          Choose up to {MAX_PHOTOS} photos, each of a single item. We'll work through them all.
        </Text>
        <ListRow label="Choose photos" arrow={false} onPress={choose} />
      </Screen>
    );
  }

  /* -------------------- The list -------------------- */

  return (
    <View style={styles.fill}>
      <Screen pageTitle={TITLE} onBack={back}>
        {flow.rows.map((row) => (
          <MultiAddRow
            key={row.id}
            row={row}
            disabled={flow.savingAll}
            onEdit={() => setEditingId(row.id)}
            onRetry={() => flow.retry(row.id)}
            onRemove={() => flow.remove(row.id)}
          />
        ))}

        {flow.canSaveAll ? <Button label="Save all" onPress={saveAll} loading={flow.savingAll} /> : null}

        {flow.allSaved ? (
          <>
            <Text style={styles.text}>All saved to your wardrobe.</Text>
            <Button label="Done" onPress={back} />
          </>
        ) : null}
      </Screen>

      {celebrating ? <BubbleCelebration onDone={() => setCelebrating(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  loading: {
    flex: 1,
    justifyContent: "center",
    gap: space.md,
  },
  note: {
    ...type.body,
    textAlign: "center",
  },
  text: {
    ...type.body,
    textAlign: "center",
  },
  kinds: {
    flexDirection: "row",
    gap: space.sm,
  },
  kind: {
    flex: 1,
  },
});
