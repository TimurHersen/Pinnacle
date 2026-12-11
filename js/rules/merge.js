/* Merging spare pieces of the wardrobe into a chance at another (js/data/wardrobe.js MERGE says how many go in, the
   chances, and which rarities are kept out). No DOM here: tested in test/rules.test.js.
   The outcome of a merge is settled by the pieces that go in (and the player): the same pieces always give the same
   outcome, so closing the wardrobe mid-merge, a second tap or a second device can never roll again, and the record
   (p.merges, js/rules/inventory.js) is the same wherever it is made. What the player is shown before they confirm is
   worked out by the same functions the merge uses. */
import { MERGE, PRIZE_ITEMS, RARITIES, itemById } from "../data/wardrobe.js";
import { hash36, inventory, outfitsOf, ownedDefs, rngOf, wornBy } from "./inventory.js";

// The pieces that may go into a merge: not worn by any climber, not of a protected rarity, and never the last piece
// of an item (one is always kept: the one worn if any, else the first won). {itemId: [piece]}
export function spares(p, inv = inventory(p)) {
  const worn = wornBy(outfitsOf(p, inv)),
    out = {};
  for (const [d, list] of Object.entries(inv.byDef)) {
    if (MERGE.protect.includes(itemById(d).rarity)) continue;
    const keep = list.find(x => worn[x.id]) || list[0],
      free = list.filter(x => x !== keep && !worn[x.id]);
    if (free.length) out[d] = free;
  }
  return out;
}
// Whether these pieces can be merged: {ok, why?, rarity}
export function mergeCheck(p, ids, inv = inventory(p)) {
  const sp = spares(p, inv),
    free = new Set(
      Object.values(sp)
        .flat()
        .map(x => x.id)
    ),
    rs = new Set(ids.map(id => inv.get(id) && itemById(inv.get(id).d).rarity));
  if (new Set(ids).size !== ids.length) return { ok: false, why: "twice" };
  if (!ids.every(id => free.has(id))) return { ok: false, why: "not spare" };
  if (rs.size > 1) return { ok: false, why: "rarities" };
  if (ids.length !== MERGE.need) return { ok: false, why: "count", rarity: [...rs][0] };
  return { ok: true, rarity: [...rs][0] };
}
const fresh = (pool, owned) => {
  const f = pool.filter(it => !owned.includes(it.id));
  return f.length ? f : pool;
};
// What a merge of this rarity can give, as shown to the player: [{k, p (percent), pool: [item], fresh: n not owned}]
export function mergeOdds(rarity, inDefs, owned) {
  const i = RARITIES.indexOf(rarity);
  return MERGE.outcomes.map(o => {
    const pool =
      o.k === "up"
        ? PRIZE_ITEMS.filter(it => it.rarity === RARITIES[i + 1])
        : o.k === "same"
          ? PRIZE_ITEMS.filter(it => it.rarity === rarity && !inDefs.includes(it.id))
          : [];
    return { k: o.k, p: o.p, pool, fresh: pool.filter(it => !owned.includes(it.id)).length };
  });
}
export const mergeId = ids => "m" + hash36([...ids].sort().join(","));
// The merge: {p (the profile with the merge recorded), rec ({in, out, r, at}), piece (the new piece's id, or null)},
// or {err} when it can't be made. Made twice with the same pieces, the second gives back the first's record and
// changes nothing.
export function doMerge(p, ids, who, now = Date.now()) {
  const id = mergeId(ids);
  if (p?.merges?.[id]) return { p, rec: p.merges[id], piece: p.merges[id].out ? "m:" + id : null, again: true };
  const inv = inventory(p),
    c = mergeCheck(p, ids, inv);
  if (!c.ok) return { err: c.why };
  const rnd = rngOf(id + "|" + (who || "")),
    odds = mergeOdds(
      c.rarity,
      ids.map(x => inv.get(x).d),
      ownedDefs(inv)
    ),
    total = odds.reduce((a, o) => a + o.p, 0);
  let x = rnd() * total,
    o = odds[odds.length - 1];
  for (const q of odds) {
    if (x < q.p) {
      o = q;
      break;
    }
    x -= q.p;
  }
  // (a pool that is empty, as "up" from the top rarity would be, gives nothing)
  const pool = fresh(o.pool, ownedDefs(inv)),
    out = pool.length ? pool[Math.floor(rnd() * pool.length)].id : null,
    rec = { in: [...ids].sort(), out, r: out ? o.k : "none", at: now };
  return { p: { ...p, merges: { ...(p.merges || {}), [id]: rec } }, rec, piece: out ? "m:" + id : null };
}
