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
export const SLOTS = ["back", "top", "shoes", "waist", "face", "head"];

export const ITEMS = [
  { id: "cone", name: "Traffic cone hat", slot: "head", rarity: "common" },
  { id: "explorer", name: "Explorer hat", slot: "head", rarity: "common" },
  { id: "party", name: "Party hat", slot: "head", rarity: "common" },
  { id: "slippers", name: "Penguin slippers", slot: "shoes", rarity: "common", soft: true },
  { id: "disguise", name: "Disguise glasses", slot: "face", rarity: "common" },
  { id: "earmuffs", name: "Woolly earmuffs", slot: "head", rarity: "common" },
  { id: "viking", name: "Viking helmet", slot: "head", rarity: "rare" },
  { id: "propeller", name: "Propeller cap", slot: "head", rarity: "rare" },
  { id: "flamingo", name: "Flamingo ring", slot: "waist", rarity: "rare", soft: true },
  { id: "beard", name: "Giant frozen beard", slot: "face", rarity: "rare", soon: true },
  { id: "disco", name: "Disco backpack", slot: "back", rarity: "epic", soft: true },
  { id: "puffer", name: "Golden puffer", slot: "top", rarity: "epic", soft: true },
  { id: "cape", name: "Royal cape", slot: "back", rarity: "epic", soft: true },
  { id: "banana", name: "Banana hat", slot: "head", rarity: "legendary" },
  // The costume is a hood and a suit drawn as one piece: it takes the head and top slots together.
  { id: "chicken", name: "Chicken costume", slot: "top", also: "head", rarity: "legendary", soft: true, soon: true }
];

// The pieces that can be won now: one marked soon is still being drawn on a climber, so it isn't in the draw or the
// wardrobe yet (art/tools/clothes.py says which).
export const PRIZE_ITEMS = ITEMS.filter(it => !it.soon);

export const itemById = id => ITEMS.find(it => it.id === id);
