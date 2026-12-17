const test = require("node:test");
const assert = require("node:assert/strict");

const {
  isManualEdit,
  isProtectedMatch,
  PROTECTION_FIELDS,
  UNPROTECTED_MATCH_FILTER,
  USER_EDIT_FIELDS,
} = require("../services/matchProtection.js");

test("a planned outfit is protected, and the filter leaves it out", () => {
  assert.equal(isProtectedMatch({ plannedFor: [{ date: "2026-11-14", footwear: null }] }), true);
  assert.equal(isProtectedMatch({ plannedFor: [] }), false);
  assert.deepEqual(UNPROTECTED_MATCH_FILTER["plannedFor.0"], { $exists: false });
});

// One way to be protected per field in PROTECTION_FIELDS.
const PROTECTED_BY = {
  favourite: { favourite: true },
  userMade: { userMade: true },
  userEdited: { userEdited: true },
  lastWornDate: { lastWornDate: new Date() },
  timesWorn: { timesWorn: 1 },
  plannedFor: { plannedFor: [{ date: "2026-12-20", footwear: null }] },
  collections: { collections: ["c1"] },
};

test("each protection field on its own protects an outfit, and nothing else does", () => {
  assert.deepEqual(Object.keys(PROTECTED_BY).sort(), [...PROTECTION_FIELDS].sort());

  for (const [field, values] of Object.entries(PROTECTED_BY)) {
    assert.equal(isProtectedMatch(values), true, field);
  }

  assert.equal(isProtectedMatch({}), false);
  assert.equal(
    isProtectedMatch({ favourite: false, userMade: false, userEdited: false, lastWornDate: null, timesWorn: 0, plannedFor: [], collections: [] }),
    false
  );
});

test("the database filter checks exactly the protection fields", () => {
  const filterFields = Object.keys(UNPROTECTED_MATCH_FILTER).map((key) => key.replace(".0", ""));
  assert.deepEqual(filterFields.sort(), [...PROTECTION_FIELDS].sort());
});

test("the item refresh loads every protection field (planned / collection outfits were deleted on rematch)", async (t) => {
  const { Match } = require("../models/AllModels.js");
  const { refreshMatchesForItem } = require("../services/matchRefreshService.js");
  let selected = "";
  t.mock.method(Match, "find", () => ({ select: async (fields) => ((selected = fields), []) }));

  await refreshMatchesForItem({ _id: "item", userId: "user" }, ["colors"]);

  const fields = selected.split(" ");
  PROTECTION_FIELDS.forEach((field) => assert.ok(fields.includes(field), field));
});

const outfit = { min_temp: 10, max_temp: 18, tags: ["Everyday", "Work"], spring: true, noTights: false, favourite: false };

test("isManualEdit is true when an edit-page value changes", () => {
  assert.equal(isManualEdit(outfit, { min_temp: 11 }), true);
  assert.equal(isManualEdit(outfit, { tags: ["Everyday"] }), true);
  assert.equal(isManualEdit(outfit, { noTights: true }), true);
});

test("isManualEdit is false for an untouched save, reordered tags, or favouriting", () => {
  assert.equal(isManualEdit(outfit, { min_temp: 10, max_temp: 18, spring: true }), false);
  assert.equal(isManualEdit(outfit, { tags: ["Work", "Everyday"] }), false);
  assert.equal(isManualEdit(outfit, { favourite: true, lastWornDate: new Date() }), false);
});

test("USER_EDIT_FIELDS leaves out favouriting and wearing", () => {
  assert.equal(USER_EDIT_FIELDS.includes("favourite"), false);
  assert.equal(USER_EDIT_FIELDS.includes("lastWornDate"), false);
  assert.equal(USER_EDIT_FIELDS.includes("min_temp"), true);
});
