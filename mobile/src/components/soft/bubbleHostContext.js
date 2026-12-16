// BUBBLE-HOST (new): the context behind BubbleHost - { hostRef, put(id,
// element), remove(id) } - so a PageOverlay anywhere inside the page can
// draw over it. Its own file so BubbleHost.jsx only exports components.

import { createContext, useContext } from "react";

export const BubbleHostContext = createContext(null);

export const useBubbleHost = () => useContext(BubbleHostContext);
