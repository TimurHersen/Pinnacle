// The summit prizes: fifteen pieces of clothing a climber can win from the claw machine and wear. Purely cosmetic.
// Each piece has a slot (one piece per slot is worn at a time), a rarity, and whether it is soft: a soft piece
// (a cape, a suit) bends with the body, so it has a drawn layer for every clip; a rigid one (a hat) is a single
// layer that follows the head. The names are shown through tt(), so each has a Turkish line in js/lang/tr.js.

// Whether summits give prizes (and the wardrobe shows): on. A page opened with ?noprizes in its address has them off,
// to test the summit without the claw machine.
export const PRIZES_ON = !(typeof location !== "undefined" && /[?&]noprizes\b/.test(location.search));

export const RARITIES = ["common", "rare", "epic", "legendary"];

// How likely each rarity is from a plain summit, in percent. A better climb shifts the odds up (js/rules/wardrobe.js).
export const ODDS = { common: 55, rare: 28, epic: 13, legendary: 4 };

// Capsule and light colour of each rarity, for the claw machine and the reveal.
export const RARITY_COLOR = { common: "#e8e8ee", rare: "#3c82dc", epic: "#9a46d2", legendary: "#f0b428" };

// The order slots are drawn in, back to front, over the climber: the cape and backpack go behind the body's
// outline, a hat over everything.
export const SLOTS = ["back", "top", "shoes", "waist", "face", "head", "pet"];

// (desc: one line on the piece, shown when it is picked in the wardrobe)
export const ITEMS = [
  {
    id: "cone",
    name: "Traffic cone hat",
    desc: "Found on a road far below. Now it guards your head.",
    slot: "head",
    rarity: "common"
  },
  {
    id: "explorer",
    name: "Explorer hat",
    desc: "Wide brim, stiff crown, ready for any map.",
    slot: "head",
    rarity: "common"
  },
  {
    id: "party",
    name: "Party hat",
    desc: "For every summit worth celebrating. That's all of them.",
    slot: "head",
    rarity: "common"
  },
  {
    id: "slippers",
    name: "Penguin slippers",
    desc: "Warm, soft and waddly. Not made for ice.",
    slot: "shoes",
    rarity: "common",
    soft: true,
    soon: true
  },
  { id: "disguise", name: "Disguise glasses", desc: "Nobody will ever know it's you.", slot: "face", rarity: "common" },
  {
    id: "earmuffs",
    name: "Woolly earmuffs",
    desc: "Keeps the wind out and the quiet in.",
    slot: "head",
    rarity: "common"
  },
  { id: "viking", name: "Viking helmet", desc: "Horns up for the steepest pitches.", slot: "head", rarity: "rare" },
  { id: "propeller", name: "Propeller cap", desc: "It won't lift you, but it will try.", slot: "head", rarity: "rare" },
  {
    id: "flamingo",
    name: "Flamingo ring",
    desc: "A pool float that thinks it's a climber.",
    slot: "waist",
    rarity: "rare",
    soft: true,
    soon: true
  },
  {
    id: "beard",
    name: "Giant frozen beard",
    desc: "Grown on the coldest ridge in the range.",
    slot: "face",
    rarity: "rare",
    soon: true
  },
  {
    id: "disco",
    name: "Disco backpack",
    desc: "Every camp becomes a dance floor.",
    slot: "back",
    rarity: "epic",
    soft: true,
    soon: true
  },
  {
    id: "puffer",
    name: "Golden puffer",
    desc: "Shines brighter than the summit sun.",
    slot: "top",
    rarity: "epic",
    soft: true,
    soon: true
  },
  {
    id: "cape",
    name: "Royal cape",
    desc: "For the climber who arrives in style.",
    slot: "back",
    rarity: "epic",
    soft: true,
    soon: true
  },
  { id: "banana", name: "Banana hat", desc: "The rarest peel on the mountain.", slot: "head", rarity: "legendary" },
  // The costume is a hood and a suit drawn as one piece: it takes the head and top slots together.
  {
    id: "chicken",
    name: "Chicken costume",
    desc: "Bravery, in feather form.",
    slot: "top",
    also: "head",
    rarity: "legendary",
    soft: true,
    soon: true
  },
  // A companion's piece is worn by the companion, not the climber: only a climber who has that companion can put it
  // on (COMPANIONS). Drawn on Ash's head by js/scene/ash.js; at: where her head point goes on its picture.
  {
    id: "nemes",
    name: "Princess nemes",
    desc: "A royal headdress, sized for a cat.",
    slot: "pet",
    pet: "ash",
    rarity: "epic",
    at: [6, 7]
  }
];
// Which climbers carry a companion, and who: Ember has Ash, her cat, on her shoulder.
export const COMPANIONS = { redcat: "ash" };
// Whether a climber can wear a piece: every climber can wear every piece of their own; a companion's piece only on a
// climber who has that companion.
export const fits = (it, climber) => !!it && (!it.pet || COMPANIONS[climber] === it.pet);

// The pieces that can be won now: one marked soon is still being drawn on a climber, so it isn't in the draw or the
// wardrobe yet (art/tools/clothes-small.py draws them). The slippers, flamingo ring, disco backpack, golden puffer and
// royal cape wait for the small Onyx and Ember (owner, 2026-12-17: hidden until they show on the climbers).
export const PRIZE_ITEMS = ITEMS.filter(it => !it.soon);

export const itemById = id => ITEMS.find(it => it.id === id);

// Merging spare pieces (js/rules/merge.js): `need` spare pieces of one rarity go in and one outcome comes out, with
// these chances in percent (they must add up to 100; the wardrobe shows them as they are here, and the merge rolls
// from them). "up": a piece one rarity higher; "same": a different piece of the same rarity; "none": nothing, the
// pieces are used up. Either piece is one the player doesn't own yet when there is one. Only spare pieces go in:
// never the last of an item, never one a climber wears, never one of the protected rarities. Chosen by the owner
// (2026-12-11): three spare pieces, 60 / 25 / 15.
export const MERGE = {
  need: 3,
  outcomes: [
    { k: "up", p: 60 },
    { k: "same", p: 25 },
    { k: "none", p: 15 }
  ],
  protect: ["legendary"]
};
// The wardrobe's shelves: each slot under the name the player sees (a costume shows on its main slot's shelf).
export const SHELVES = [
  { slot: "head", name: "Hats" },
  { slot: "face", name: "Face" },
  { slot: "top", name: "Tops" },
  { slot: "back", name: "Backs" },
  { slot: "waist", name: "Waist" },
  { slot: "shoes", name: "Shoes" },
  { slot: "pet", name: "Companion" }
];
