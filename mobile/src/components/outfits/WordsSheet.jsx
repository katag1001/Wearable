// Writing words to put on an outfit (the outfit builder's Words), or
// changing words already on it (double-tap them on the canvas): the text
// (up to MAX_TEXT_LENGTH characters, MAX_TEXT_LINES lines), its font and
// colour (words.js), with a preview. `words`: what it opens with ({ text,
// font, colour }), or null while it's closed. `editing`: it's changing
// words already on the outfit. `onDone(words)` with the result.

import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { MAX_TEXT_LENGTH, MAX_TEXT_LINES } from "@core/outfits/outfitLayout.js";

import { colors } from "../../theme/tokens";
import { ink, lines, radii, space, surface, type } from "../../theme/soft";
import { PressableScale } from "../soft/PressableScale";
import { Button, Sheet, TextField } from "../ui";
import { WORD_COLOURS, WORD_GROUPS, wordFontById, wordTextStyle } from "./words";

const PREVIEW_SIZE = 30;
const FONT_SAMPLE_SIZE = 18;
const DOT_SIZE = 30;

const FONTS = WORD_GROUPS.flatMap((group) => group.items);

export const WordsSheet = ({ words, editing = false, onClose, onDone }) => {
  // The changes made, with the `words` they started from ({ start, ... }).
  const [draft, setDraft] = useState(null);

  // Each time it opens, start from what it's given.
  useEffect(() => {
    if (words) setDraft({ start: words, ...words });
  }, [words]);

  // Just opened (the draft is from before): what it's given. Closing:
  // the last draft, while it slides away.
  const current = words ? (draft?.start === words ? draft : words) : draft;
  const text = current?.text ?? "";
  const ready = text.trim().length > 0;

  const change = (fields) => setDraft((prev) => ({ ...prev, ...fields }));

  // No more than MAX_TEXT_LINES lines.
  const changeText = (next) => {
    if (next.split("\n").length <= MAX_TEXT_LINES) change({ text: next });
  };

  return (
    <Sheet
      visible={Boolean(words)}
      // WORDS-SHEET: no title (was "Change your text" / "Add text"); the
      // button is the big white "solid" pill, centred (was the default
      // pill at its label's width, on the left).
      onClose={onClose}
      footer={
        <View style={styles.footer}>
          <Button
            label={editing ? "Done" : "Add to outfit"}
            variant="solid"
            onPress={() => onDone({ text: text.trim(), font: current.font, colour: current.colour })}
            disabled={!ready}
            style={styles.button}
          />
        </View>
      }
    >
      {current ? (
        <View style={styles.body}>
          <View style={styles.preview}>
            <Text style={wordTextStyle(current, PREVIEW_SIZE)} numberOfLines={MAX_TEXT_LINES}>
              {ready ? text : "Your text"}
            </Text>
          </View>

          <TextField
            placeholder="Monday mood, date night…"
            value={text}
            onChangeText={changeText}
            maxLength={MAX_TEXT_LENGTH}
            multiline
            autoFocus={!editing}
          />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {FONTS.map((font) => {
              const chosen = wordFontById(current.font).id === font.id;

              return (
                <PressableScale
                  key={font.id}
                  onPress={() => change({ font: font.id })}
                  accessibilityRole="button"
                  accessibilityLabel={font.label}
                  accessibilityState={{ selected: chosen }}
                  style={[styles.font, chosen && styles.chosenFont]}
                >
                  <Text style={[styles.fontSample, chosen && styles.chosenFontSample, { fontFamily: font.family }]}>{font.label}</Text>
                </PressableScale>
              );
            })}
          </ScrollView>

          <View style={styles.colours}>
            {WORD_COLOURS.map((colour) => {
              const chosen = current.colour === colour.id;

              return (
                <PressableScale
                  key={colour.id}
                  onPress={() => change({ colour: colour.id })}
                  accessibilityRole="button"
                  accessibilityLabel={colour.label}
                  accessibilityState={{ selected: chosen }}
                  style={[styles.dotRing, chosen && styles.chosenRing]}
                >
                  <View style={[styles.dot, { backgroundColor: colour.colour }]} />
                </PressableScale>
              );
            })}
          </View>
        </View>
      ) : null}
    </Sheet>
  );
};

const styles = StyleSheet.create({
  // WORDS-SHEET: centres the button across the panel.
  footer: {
    flex: 1,
    alignItems: "center",
  },
  // WORDS-SHEET: about the width of Today's Wear / Change outfit pills.
  button: {
    width: "60%",
  },
  body: {
    gap: space.md,
    paddingBottom: space.sm,
  },
  // A soft panel the words show on, so white words still show.
  preview: {
    minHeight: 96,
    borderRadius: radii.tile,
    // OVERHAUL #22: a neutral panel (was accent.wash, lavender). Still
    // tinted so white words show.
    backgroundColor: colors.imageBackground,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: lines.hairline,
    alignItems: "center",
    justifyContent: "center",
    padding: space.sm,
  },
  row: {
    gap: space.xs,
  },
  font: {
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
    // OVERHAUL #22: a 4-corner chip with a hairline (was radii.pill, no
    // edge); chosen = ink (colors.selected) with a white sample.
    borderRadius: radii.button,
    backgroundColor: surface.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: lines.hairline,
  },
  chosenFont: {
    backgroundColor: colors.selected,
    borderColor: colors.selected,
  },
  chosenFontSample: {
    color: colors.selectedLabel,
  },
  fontSample: {
    ...type.body,
    fontSize: FONT_SAMPLE_SIZE,
    lineHeight: undefined,
    color: colors.main,
  },
  colours: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
  },
  dotRing: {
    padding: 3,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: "transparent",
  },
  chosenRing: {
    borderColor: ink.main, // OVERHAUL #22: was accent.deep
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    borderWidth: 1,
    borderColor: lines.hairline, // OVERHAUL #22: was accent.wash
  },
});
