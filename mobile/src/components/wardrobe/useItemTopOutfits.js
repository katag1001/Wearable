// ITEM-STRIP (new file): an item's best outfits for the item page's panel
// strip (ItemOutfitsStrip) - the first few of the Outfits list filtered
// to the item (item/outfits.jsx), which come highest score first
// (GET /match/ - server getAllMatches). One small request, through the
// outfits list's page cache, so coming back shows the last ones straight
// away while they're fetched again.
//
// `itemId` null (footwear - outfits are found by their clothes): none.
// Gives { outfits, more } - `more` when the item has more than are shown.
// Fetched again each time the page comes back into view (an outfit may
// have been deleted or built since).

import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";

import { usePagedCache } from "@core/cache/usePagedCache.js";
import { buildMatchFilterQuery } from "@core/utils/matchQuery.js";
import { withPage } from "@core/utils/pageQuery.js";

// How many outfits the strip shows before "View more".
export const STRIP_OUTFITS = 5;

const fromPage = (data) => ({
  outfits: data?.matches?.slice(0, STRIP_OUTFITS) ?? [],
  more: (data?.filteredTotal ?? 0) > STRIP_OUTFITS,
});

export const useItemTopOutfits = (itemId) => {
  const { fetchPage, getCachedPage } = usePagedCache("matches");
  const query = itemId
    ? withPage(buildMatchFilterQuery({ item: itemId, limit: STRIP_OUTFITS }), 1)
    : null;

  const [result, setResult] = useState(() =>
    query ? fromPage(getCachedPage(query)) : fromPage(null)
  );

  useFocusEffect(
    useCallback(() => {
      if (!query) return undefined;

      let current = true;

      fetchPage(query)
        .then((data) => {
          if (current) setResult(fromPage(data));
        })
        .catch((err) => {
          // The strip just keeps Create outfit (and View more isn't needed
          // to reach them - the list has its own errors).
          console.error("Failed to load the item's outfits:", err);
        });

      return () => {
        current = false;
      };
    }, [query, fetchPage])
  );

  return result;
};
