// server/services/layerVisibility.js
//
// Which pieces an outer outer actually sits on. Pure - no DB access.
//
// An outer outer (constants/outerLayers.js) is only judged against what's
// directly under it: the outermost top - or an inner outer such as a
// blazer or gilet - and the bottom or onepiece. A top covered by another
// top (a vest under a jumper) or by an inner outer never meets the coat,
// so the pair "coat + covered top" is HIDDEN: it doesn't count towards the
// score (outfitScoreService.computePairBlend), the lowest-pair check or the
// proportion blocks (outerMatchService.js, outfitEvaluator.validateOutfit).
// The covered top is still judged against everything else as usual.
//
// Which of two tops is underneath comes from proportionRules.layerOrder;
// when the order isn't known, neither top counts as covered.

const { OUTER_OUTERS } = require("../constants/outerLayers.js");
const { layerOrder } = require("./proportionRules.js");

const OUTER_OUTER_SET = new Set(OUTER_OUTERS);

const isOuterOuter = (item) => item?.type === "outer" && OUTER_OUTER_SET.has(item.subtype);
const hasOuterOuter = (items) => items.some(isOuterOuter);
const withoutOuterOuters = (items) => items.filter((item) => !isOuterOuter(item));
const isInnerOuter = (item) => item?.type === "outer" && !OUTER_OUTER_SET.has(item.subtype);

// The tops an outer outer can't see: every top when there's an inner outer,
// else the top under another top.
function coveredTops(items) {
  const covered = new Set();

  if (!hasOuterOuter(items)) return covered;

  const tops = items.filter((item) => item.type === "top");

  if (items.some(isInnerOuter)) {
    tops.forEach((top) => covered.add(top));
    return covered;
  }

  for (let i = 0; i < tops.length; i += 1) {
    for (let j = i + 1; j < tops.length; j += 1) {
      const order = layerOrder(tops[i], tops[j]);
      if (order) covered.add(order[0]);
    }
  }

  return covered;
}

// True for an outer outer + a top it can't see.
const isHiddenPair = (a, b, covered) =>
  (isOuterOuter(a) && covered.has(b)) || (isOuterOuter(b) && covered.has(a));

// Every pair in the outfit except the hidden ones: [[a, b], ...].
function visiblePairs(items) {
  const covered = coveredTops(items);
  const pairs = [];

  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      if (!isHiddenPair(items[i], items[j], covered)) pairs.push([items[i], items[j]]);
    }
  }

  return pairs;
}

module.exports = {
  isOuterOuter,
  hasOuterOuter,
  withoutOuterOuters,
  isInnerOuter,
  coveredTops,
  isHiddenPair,
  visiblePairs,
};
