// BUBBLE-HOST (new): a page's own layer for speech bubbles pointing at
// something on it (AnchoredBubble, Today's FeedbackBubble), in place of a
// Modal. A Modal is a separate window on Android, and its positions never
// quite lined up with the page's (the arrow landed on the dots, or on the
// pencil, depending how it was worked out). Drawn inside the page instead,
// a bubble is placed with measureLayout against the page itself - one set
// of positions, nothing to convert.
//
// BubbleHost wraps the page (it fills it); PageOverlay, anywhere inside,
// draws its children over the whole page, with a backdrop that closes it
// on a tap (and Android's back button). The tab bar isn't covered.
//
// PageOverlay: `anchorRef` - the thing pointed at; `children({ anchor,
// width })` - anchor its { x, y, width, height } on the page, width the
// page's; nothing until both are known. `onClose`.

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Pressable, StyleSheet, View } from "react-native";

import { BubbleHostContext, useBubbleHost } from "./bubbleHostContext";

export const BubbleHost = ({ children }) => {
  const hostRef = useRef(null);
  // What's drawn over the page, by id.
  const [layers, setLayers] = useState({});

  const put = useCallback((id, element) => setLayers((last) => ({ ...last, [id]: element })), []);
  const remove = useCallback(
    (id) =>
      setLayers((last) => {
        const next = { ...last };
        delete next[id];
        return next;
      }),
    []
  );
  const host = useMemo(() => ({ hostRef, put, remove }), [put, remove]);

  return (
    <BubbleHostContext.Provider value={host}>
      <View ref={hostRef} collapsable={false} style={styles.host}>
        {children}
        {Object.entries(layers).map(([id, element]) => (
          <View key={id} style={StyleSheet.absoluteFill} pointerEvents="box-none">
            {element}
          </View>
        ))}
      </View>
    </BubbleHostContext.Provider>
  );
};

export const PageOverlay = ({ anchorRef, onClose, children }) => {
  const host = useBubbleHost();
  const id = useId();
  const [anchor, setAnchor] = useState(null);
  const [width, setWidth] = useState(null);

  // Where the thing is on the page, once.
  useLayoutEffect(() => {
    const thing = anchorRef?.current;
    const page = host?.hostRef.current;

    if (!thing || !page) return;
    thing.measureLayout(
      page,
      (x, y, w, h) => setAnchor({ x, y, width: w, height: h }),
      () => onClose()
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });

    return () => back.remove();
  }, [onClose]);

  const layer = (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      {anchor && width != null ? children({ anchor, width }) : null}
    </View>
  );

  // Drawn by the host - again on every render here, so it stays current.
  useLayoutEffect(() => {
    host?.put(id, layer);
  });

  useEffect(() => () => host?.remove(id), [host, id]);

  return null;
};

const styles = StyleSheet.create({
  host: {
    flex: 1,
  },
});
