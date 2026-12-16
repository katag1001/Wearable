// The app tour's steps, in order. Each speech bubble points at the
// element registered under its `target` (useTourTarget / TourTarget):
// Today's sample outfit and its buttons, then the tabs. TODAY-ACTIONS: the
// round buttons under the card (Wear, Switch, Trends) - Switch was the
// header's tag line (target "tag").

export const TOUR_STEPS = [
  {
    target: "outfit",
    title: "Today's outfit",
    text: "Every day you'll get shown an outfit here. If you don't love it, swipe through to find the perfect look.",
  },
  {
    target: "wear",
    title: "Wear it",
    // LOOK-LOG #3: was "Tap the heart to choose this outfit today. ..."
    // TODAY-ACTIONS: was "Tap Wear this outfit to choose it for today. ..."
    text: "Tap the shirt to wear this outfit today. This way we can always recommend you new pieces and you can keep track of what you've worn.",
  },
  {
    target: "mismatch",
    title: "Not right",
    text: "If you get recommended something you don't love, or just isn't right for today, tap here to report it so that we can improve your recommendations for next time.",
  },
  {
    // TODAY-ACTIONS: was target "tag", "Change the tag" - "...just tap
    // the tag at the top to change it around...".
    target: "switch",
    title: "Switch it up",
    text: "If you set a schedule, you'll get recommended outfits that fit that perfectly. If you want something different today, tap here to switch to another tag or one of your collections. Perfect when you need a spontaneous date outfit.",
  },
  {
    // TODAY-ACTIONS (new).
    target: "trends",
    title: "Trends",
    text: "When an outfit is on a current trend, a little 1 pops up here. Tap to see what's in right now.",
  },
  {
    // EDIT-BUTTON: was target "shoes", "Change shoes" - "If you love the
    // outfit but the shoes aren't quite right, you can always change them
    // here."
    target: "edit",
    title: "Edit",
    text: "If you love the outfit but something isn't quite right, like the shoes, tap the pencil to swap any piece.",
  },
  {
    target: "tab-wardrobe",
    title: "Your wardrobe",
    // WARDROBE-MERGE #13: was "Sort, add and favourite all your lovely
    // clothes here.", then a "tab-outfits" step ("Your outfits": "Take a
    // look through here to find the perfect styles for you. Build your own
    // outfits or favourite what you love.") - that tab is gone.
    text: "All your lovely clothes and outfits live here - switch between them at the top. Add pieces, build your own outfits and favourite what you love.",
  },
  {
    target: "tab-plan",
    title: "Plan ahead",
    text: "Pick a day along the top to plan what you'll wear, with the weather for that day. Build your own or let us suggest one. On the day, your planned outfit is ready and waiting on Today.",
  },
  {
    target: "tab-create",
    title: "Add",
    text: "Time to start adding all your favourite pieces!",
  },
];
