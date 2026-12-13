// The soft page wrapper: the Atmosphere behind, safe area, the page gutter,
// and (by default) scrolling. `weather` goes to the Atmosphere.
// The soft version of ui/Screen.

import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { space, surface } from "../../theme/soft";
import { Atmosphere } from "./Atmosphere";

// LOOK-LOG #3: `plain` (new) - a plain white page with no Atmosphere
// (Today, mock-up C).
export const SoftScreen = ({
  weather,
  scroll = true,
  edges = ["top"],
  contentStyle,
  plain = false,
  children,
}) => (
  <View style={[styles.screen, plain && styles.plain]}>
    {plain ? null : <Atmosphere weather={weather} />}

    <SafeAreaView style={styles.fill} edges={edges}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {scroll ? (
          <ScrollView
            showsVerticalScrollIndicator={false} // NO-SCROLLBAR
            contentContainerStyle={[styles.content, styles.grow, contentStyle]}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.content, styles.fill, contentStyle]}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  </View>
);

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: surface.milk,
  },
  // LOOK-LOG #3 (new).
  plain: {
    backgroundColor: surface.page,
  },
  fill: {
    flex: 1,
  },
  grow: {
    flexGrow: 1,
  },
  content: {
    paddingHorizontal: space.gutter,
    paddingTop: space.pageTop,
    paddingBottom: space.sm,
    gap: space.sm,
  },
});
