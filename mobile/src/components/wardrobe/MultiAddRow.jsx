// One photo's row on "Add multiple" (app/.../item/add-multiple.jsx), for a
// row of useMultiPhotoAnalysis: the photo, then what was found - name,
// type, and colours (dots then names, as on the item page) - and Edit. A
// failed one says why, with "Fill in manually" (and "Try again" when no
// photo could be made). A saved one just says so. The × removes the row.

import Feather from "@expo/vector-icons/Feather";
import { StyleSheet, Text, View } from "react-native";

import { photoSource } from "@core/images/photoSource.js";

import { houseBox, iconSizes, ink, semantic, space, type } from "../../theme/soft";
import { BubbleLoader } from "../soft/BubbleLoader";
import { PressableScale } from "../soft/PressableScale";
import { Button, ImageTile, Swatch } from "../ui";
import { swatchOf } from "./itemSummary";

const THUMB_WIDTH = 76;

const Colours = ({ colours = [] }) =>
  colours.length ? (
    <View style={styles.colours}>
      {colours.map((name) => {
        const hex = swatchOf(name);
        return hex ? <Swatch key={name} colour={hex} /> : null;
      })}
      <Text style={styles.detail} numberOfLines={1}>
        {colours.join(", ")}
      </Text>
    </View>
  ) : null;

export const MultiAddRow = ({ row, onEdit, onRetry, onRemove, disabled = false }) => {
  const source = row.image?.imageKey
    ? photoSource(row.image.imageKey, THUMB_WIDTH)
    : row.photo?.uri
      ? { uri: row.photo.uri }
      : null;

  const working = row.status === "working" || row.status === "waiting";
  const saved = row.status === "saved";

  return (
    <View style={styles.box}>
      <ImageTile source={source} aspectRatio={4 / 5} resizeMode="contain" style={styles.thumb} />

      <View style={styles.words}>
        {working ? <BubbleLoader text="Analysing…" size={28} fill={false} style={styles.loader} /> : null}

        {row.status === "ok" || saved ? (
          <>
            <Text style={styles.name} numberOfLines={2}>
              {saved ? row.saved.name : row.fields?.name || "Unnamed item"}
            </Text>
            {!saved ? (
              <>
                {row.fields?.subtype ? <Text style={styles.detail}>{row.fields.subtype}</Text> : null}
                <Colours colours={row.fields?.colors} />
              </>
            ) : null}
          </>
        ) : null}

        {row.status === "failed" ? <Text style={styles.name}>Couldn't analyse</Text> : null}
        {row.status === "manual" ? <Text style={styles.name}>Ready to fill in</Text> : null}

        {saved ? <Text style={styles.saved}>Saved</Text> : null}
        {row.error ? <Text style={styles.error}>{row.error}</Text> : null}

        {!working && !saved ? (
          <View style={styles.actions}>
            <Button
              label={row.status === "ok" ? "Edit" : "Fill in manually"}
              variant="secondary"
              compact
              disabled={disabled}
              onPress={onEdit}
            />
            {row.status === "failed" && !row.image ? (
              <Button label="Try again" variant="text" compact disabled={disabled} onPress={onRetry} />
            ) : null}
          </View>
        ) : null}
      </View>

      {!saved && !working ? (
        <PressableScale
          onPress={onRemove}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Remove this photo"
          hitSlop={space.sm}
          style={styles.remove}
        >
          <Feather name="x" size={iconSizes.small} color={ink.muted} />
        </PressableScale>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.sm,
    padding: space.sm,
    ...houseBox,
  },
  thumb: {
    width: THUMB_WIDTH,
  },
  words: {
    flex: 1,
    gap: space.xxs,
  },
  loader: {
    alignSelf: "flex-start",
  },
  name: type.menuLabel,
  detail: {
    ...type.menuText,
    flexShrink: 1,
  },
  colours: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  saved: {
    ...type.caption,
    color: semantic.success,
  },
  error: {
    ...type.caption,
    color: semantic.error,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    marginTop: space.xs,
  },
  remove: {
    padding: space.xxs,
  },
});
