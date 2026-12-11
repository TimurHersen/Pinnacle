// What the wardrobe's parts share (js/ui/wardrobe-panel.js, wardrobe-grid.js, merge-panel.js): its state while open,
// small lookups, and the panel's own actions, which the panel puts in ACT when it loads (so the parts can call it
// back without importing it).
import { asset } from "../core/base.js";
import { LS } from "../core/store.js";
import { PRIZE_ITEMS } from "../data/wardrobe.js";
import { CHARS } from "./climber-select.js";

// who is being dressed, the tab, the shelf, filter and sort, the item picked (shown on the climber before it's put
// on), and the pieces on the merge bench
export const W = {
  who: "",
  tab: "coll",
  shelf: "all",
  filter: "all",
  sort: "rarity",
  sel: null,
  msel: [],
  timer: 0,
  fr: 0
};
// the panel's actions: fill (draw it all again), paintFig, putOn(piece), takeOff(piece)
export const ACT = {};
export const icon = d => asset(`assets/clothes/icons/${d}.png`);
export const climbers = () => CHARS.filter(c => !c.soon);
export const nameOfChar = id => climbers().find(c => c.id === id)?.name || id;
// the pieces the player hasn't looked at yet (kept on this device only)
export const unseen = id => !(LS.get("wseen", null) || {})[id];
export const foundCount = inv => PRIZE_ITEMS.filter(it => inv.byDef[it.id]).length;
