/* The wardrobe's pieces as things a player owns one by one, and what each climber wears. No DOM here: tested in
   test/rules.test.js.

   A piece's definition (js/data/wardrobe.js: the Explorer hat) is not a piece owned: a player who has won the
   Explorer hat twice owns two of them, and each is one thing with its own id that one climber at a time can wear.
   The pieces are never stored as a list that could be copied or lost; they are worked out from the record that only
   ever grows, so two devices merged (js/rules/profile.js) can neither duplicate a piece nor bring a used one back:
     - p.prized {summitKey: itemId}: each summit's prize; the piece is "s:<summitKey>".
     - p.wardrobe {itemId: n}: how many of each were ever won. Above the summits counted in p.prized (pieces won before
       the summits were keyed) the rest are "l:<itemId>:<i>".
     - p.merges {mergeId: {in: [pieceIds], out: itemId|null, r, at}}: each merge (js/rules/merge.js), replayed in
       order: its pieces are used up and its result, if any, is "m:<mergeId>". A merge whose pieces were already used
       by an earlier one (two devices merging the same piece offline) does nothing.
   What each climber wears is p.outfits {climber: [pieceIds]} (when each was last changed: p.outfitAt), checked
   against what is owned: a piece used up or unknown, or one the climber can't wear (a companion's piece on a
   climber without that companion), is dropped, a piece on two climbers stays with the one changed
   last, and one piece per slot (a costume taking two). */
import { fits, itemById } from "../data/wardrobe.js";

// a short stable hash of a string, in base 36
export function hash36(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
// numbers in [0, 1) from a seed string, the same every time for the same seed
export function rngOf(seed) {
  let a = parseInt(hash36(seed), 36) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The pieces a profile owns now: {items: [{id, d (the item), src, at?}], byDef: {itemId: [piece]}, merges: the merges
// that took effect, in order}.
export function inventory(p) {
  const all = new Map(),
    won = {};
  for (const [k, d] of Object.entries(p?.prized || {}))
    if (itemById(d)) {
      all.set("s:" + k, { id: "s:" + k, d, src: "summit" });
      won[d] = (won[d] || 0) + 1;
    }
  for (const [d, n] of Object.entries(p?.wardrobe || {}))
    if (itemById(d)) for (let i = won[d] || 0; i < n; i++) all.set(`l:${d}:${i}`, { id: `l:${d}:${i}`, d, src: "old" });
  const merges = [];
  for (const [id, m] of Object.entries(p?.merges || {}).sort(
    ([a, x], [b, y]) => (x.at || 0) - (y.at || 0) || (a < b ? -1 : 1)
  )) {
    const ins = Array.isArray(m?.in) ? m.in : [];
    if (!ins.length || !ins.every(x => all.has(x))) continue;
    for (const x of ins) all.delete(x);
    if (m.out && itemById(m.out)) all.set("m:" + id, { id: "m:" + id, d: m.out, src: "merge", at: m.at });
    merges.push({ id, ...m });
  }
  const items = [...all.values()],
    byDef = {};
  for (const it of items) (byDef[it.d] = byDef[it.d] || []).push(it);
  return { items, byDef, merges, has: id => all.has(id), get: id => all.get(id) };
}
// the items owned, each once (what the team record and the summit draw go by)
export const ownedDefs = inv => Object.keys(inv.byDef);

const slotsOf = d => {
  const it = itemById(d);
  return it ? [it.slot, ...(it.also ? [it.also] : [])] : [];
};
// Every climber's outfit, checked against what is owned (see the top of this file).
export function outfitsOf(p, inv = inventory(p)) {
  const O = p?.outfits && typeof p.outfits === "object" ? p.outfits : {},
    at = p?.outfitAt || {},
    taken = new Set(),
    out = {};
  for (const c of Object.keys(O).sort((a, b) => (at[b] || 0) - (at[a] || 0) || (a < b ? -1 : 1))) {
    const slots = new Set(),
      keep = [];
    for (const id of [...(Array.isArray(O[c]) ? O[c] : [])].reverse()) {
      const it = inv.get(id);
      if (!it || taken.has(id) || !fits(itemById(it.d), c)) continue;
      const s = slotsOf(it.d);
      if (s.some(x => slots.has(x))) continue;
      s.forEach(x => slots.add(x));
      taken.add(id);
      keep.unshift(id);
    }
    out[c] = keep;
  }
  return out;
}
// who wears each piece: {pieceId: climber}
export function wornBy(outfits) {
  const w = {};
  for (const [c, ids] of Object.entries(outfits)) for (const id of ids) w[id] = c;
  return w;
}
// the items a climber wears (for drawing them, and the team record)
export const wearDefs = (p, c, inv = inventory(p)) => (outfitsOf(p, inv)[c] || []).map(id => inv.get(id).d);

// A piece put on a climber: in place of whatever they wore in its slots, and off whoever wore it before. Returns
// {p (the profile changed), from (the climber it was taken from, if any)}, or null if the piece isn't owned.
export function equip(p, c, id, now = Date.now()) {
  const inv = inventory(p),
    it = inv.get(id);
  if (!it || !c || !fits(itemById(it.d), c)) return null;
  const O = outfitsOf(p, inv),
    from = Object.keys(O).find(k => k !== c && O[k].includes(id)) || null,
    s = new Set(slotsOf(it.d)),
    mine = (O[c] || []).filter(x => x !== id && !slotsOf(inv.get(x).d).some(z => s.has(z)));
  const outfits = { ...O, [c]: [...mine, id] },
    outfitAt = { ...(p.outfitAt || {}), [c]: now };
  if (from) {
    outfits[from] = O[from].filter(x => x !== id);
    outfitAt[from] = now - 1;
  }
  return { p: { ...p, outfits, outfitAt }, from };
}
export function unequip(p, c, id, now = Date.now()) {
  const O = outfitsOf(p);
  return {
    ...p,
    outfits: { ...O, [c]: (O[c] || []).filter(x => x !== id) },
    outfitAt: { ...(p.outfitAt || {}), [c]: now }
  };
}
// Before outfits were kept per climber, a player had one list of items worn (p.wear): it becomes the outfit of the
// climber they play, each item as one of their pieces of it not worn by another climber.
export function adoptWear(p, c, now = Date.now()) {
  if (p?.outfits || !Array.isArray(p?.wear) || !p.wear.length || !c) return p;
  const inv = inventory(p),
    ids = [];
  for (const d of p.wear) {
    const it = (inv.byDef[d] || []).find(x => !ids.includes(x.id));
    if (it) ids.push(it.id);
  }
  return { ...p, outfits: { [c]: ids }, outfitAt: { [c]: now } };
}
