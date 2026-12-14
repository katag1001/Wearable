// core/wardrobe/footwearGroups.js
//
// SHOE-GROUPS (new file): the chips the Shoes tab of Build / Edit outfit
// (and the Plan tab's Build your own) browses shoes by - All, then a few
// kinds made of footwear subtypes (shared/footwearByGender.json), like
// clothingGroups.js for clothes. Only for browsing: every shoe keeps its
// subtype. All is first and shows every shoe, so a subtype missing from
// the groups is never lost. Every group always shows; one with nothing in
// it just shows nothing. Pure.

export const ALL_SHOES = "all";

const TRAINERS = ["Smart trainers", "Casual trainers"];

const BOOTS = [
  "Boots", "Ankle boots", "Knee-high boots", "Heeled boots", "Snow boots",
  "Walking boots",
];

const SANDALS = ["Sandals", "Heeled sandals", "Flipflops"];

const HEELS = ["Heels"];

/*
 * The groups for a gender ("man", "woman", "unisex"), in order:
 * [{ key, label, subtypes }] - `subtypes` null for All. Heels only for
 * women and unisex; men's flat smart shoes are "Smart shoes".
 */
export const footwearGroupsFor = (gender = "unisex") => {
  const isMan = gender === "man";

  return [
    { key: ALL_SHOES, label: "All", subtypes: null },
    { key: "trainers", label: "Trainers", subtypes: TRAINERS },
    { key: "boots", label: "Boots", subtypes: BOOTS },
    { key: "sandals", label: "Sandals", subtypes: SANDALS },
    ...(isMan ? [] : [{ key: "heels", label: "Heels", subtypes: HEELS }]),
    isMan
      ? { key: "smart", label: "Smart shoes", subtypes: ["Loafers", "Formal shoes"] }
      : { key: "flats", label: "Flats & loafers", subtypes: ["Ballerinas", "Loafers", "Formal shoes"] },
  ];
};

// Whether a shoe ({ subtype }) is in the group.
export const isInFootwearGroup = (shoe, group) =>
  !group?.subtypes || group.subtypes.includes(shoe.subtype);
