// What the wardrobe's parts share (js/ui/wardrobe-panel.js, wardrobe-grid.js, merge-panel.js): its state while open,
// small lookups, and the panel's own actions, which the panel puts in ACT when it loads (so the parts can call it
// back without importing it).
import { asset } from "../core/base.js";
import { LS } from "../core/store.js";
import { PRIZE_ITEMS } from "../data/wardrobe.js";
import { CHARS } from "./climber-select.js";

// who is being dressed, the tab, the shelf, the item picked (its card shows), the one being tried on (shown on the
// climber, not put on), and the pieces on the merge bench
export const W = {
  who: "",
  tab: "coll",
  shelf: "all",
  sel: null,
  try: null,
  msel: [],
  timer: 0,
  fr: 0
};
// the panel's actions: fill (draw it all again), paintFig, putOn(piece), takeOff(piece), tryOn(item)
export const ACT = {};
export const icon = d => asset(`assets/clothes/icons/${d}.png`);
export const climbers = () => CHARS.filter(c => !c.soon);
export const nameOfChar = id => climbers().find(c => c.id === id)?.name || id;
// the pieces won since the wardrobe was last closed on this device. Before it was ever opened nothing is new: the
// reward card has already shown each prize, and a first look at a wardrobe of nine "New" tags told nothing (the
// owner's design audit, 2026-12-13)
export const unseen = id => {
  const seen = LS.get("wseen", null);
  return !!seen && !seen[id];
};
export const foundCount = inv => PRIZE_ITEMS.filter(it => inv.byDef[it.id]).length;
