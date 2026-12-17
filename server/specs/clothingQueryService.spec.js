const test = require("node:test");
const assert = require("node:assert/strict");

const {
  parseClothingQuery,
  buildClothingFilter,
  groupSubtypesByType,
} = require("../services/clothingQueryService.js");

const USER = "user-1";

test("buildClothingFilter with no filters returns all of the user's clothes", () => {
  assert.deepEqual(
    buildClothingFilter(USER, parseClothingQuery({ page: "1" })),
    { userId: USER }
  );
});

test("parseClothingQuery ignores an unknown type", () => {
  assert.equal(parseClothingQuery({ type: "hat" }).type, null);
  assert.equal(parseClothingQuery({ type: "outer" }).type, "outer");
});

test("buildClothingFilter combines type, colours and patterns (items have no seasons)", () => {
  const filter = buildClothingFilter(
    USER,
    parseClothingQuery({
      type: "top",
      seasons: "summer,spring",
      colors: "blue,red",
      patterns: "Stripe,Floral",
    })
  );

  assert.deepEqual(filter.$and, [
    { type: "top" },
    { colors: { $in: ["blue", "red"] } },
    { pattern: { $in: ["Stripe", "Floral"] } },
  ]);
});

test("buildClothingFilter searches name, colours and pattern, case-insensitively", () => {
  const filter = buildClothingFilter(
    USER,
    parseClothingQuery({ search: " LINEN " })
  );

  const [search] = filter.$and;
  const [name, colors, pattern] = search.$or;

  assert.ok(name.name.test("White linen shirt"));
  assert.ok(colors.colors.test("linen"));
  assert.ok(pattern.pattern.test("Linen"));
  assert.ok(!name.name.test("Lined jacket"));
});

test("buildClothingFilter keeps items with any chosen tag and any chosen subtype", () => {
  const filter = buildClothingFilter(
    USER,
    parseClothingQuery({
      tags: "Business casual,Party,Old tag",
      subtypes: "Jeans,Hoodie/sweatshirt",
    })
  );

  assert.deepEqual(filter.$and, [
    // A name with no code (ITEM-TAGS) is dropped.
    { tags: { $in: ["Business casual", "Party"] } },
    { subtype: { $in: ["Jeans", "Hoodie/sweatshirt"] } },
  ]);
});

test("groupSubtypesByType lists each owned subtype once, A-Z, under its type", () => {
  const grouped = groupSubtypesByType([
    { type: "top", subtype: "T-shirt" },
    { type: "top", subtype: "Shirt" },
    { type: "top", subtype: "T-shirt" },
    { type: "bottom", subtype: "Jeans" },
    { type: "hat", subtype: "Beanie" },
  ]);

  assert.deepEqual(grouped, {
    top: ["Shirt", "T-shirt"],
    outer: [],
    bottom: ["Jeans"],
    onepiece: [],
  });
});
