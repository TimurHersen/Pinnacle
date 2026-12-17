// The summit prize: each climber on the rope wins one piece of clothing (js/data/wardrobe.js) every time the team
// reaches a summit. The prizes are drawn once, when the summit is reached, and kept on the round (round.prize), so a
// reload or the other player's device shows the same ones and nothing is drawn twice; each player's profile keeps
// what they won (p.wardrobe) and, by the summit's key, that this summit's prize was taken (p.prized), so it's only
// ever added once. No DOM here: tested in test/rules.test.js.
import { PRIZE_ITEMS, ODDS, RARITIES, fits, itemById } from "../data/wardrobe.js";
import { S, memberIds } from "../core/base.js";
import { ascentStars } from "./route.js";

// The odds of each rarity for a climb: a three-star ascent moves a share of the common odds up the scale, and the
// summit that completes a map is never common.
export function oddsFor(stars, mapDone) {
  const o = { ...ODDS };
  if (stars >= 3) {
    o.common -= 20;
    o.rare += 8;
    o.epic += 7;
    o.legendary += 5;
  } else if (stars === 2) {
    o.common -= 8;
    o.rare += 4;
    o.epic += 3;
    o.legendary += 1;
  }
  if (mapDone) o.common = 0;
  return o;
}

// One prize from the odds, for a player who owns `got`: a piece they don't have yet if there is one of the drawn
// rarity, else one of the next rarity down or up that has one; only when they own everything is it a duplicate.
// `rnd` is a function giving numbers in [0, 1). `climber`: who they climb as; a companion's piece (Ash's) is only in
// the draw for a climber who has that companion (owner, 2026-12-12: Ash's pieces go to Ember players only).
export function drawPrize(odds, got, rnd, climber) {
  const ITEMS = PRIZE_ITEMS.filter(it => !it.pet || fits(it, climber));
  const total = RARITIES.reduce((a, r) => a + Math.max(0, odds[r] || 0), 0);
  let x = rnd() * total,
    rarity = RARITIES[0];
  for (const r of RARITIES) {
    const w = Math.max(0, odds[r] || 0);
    if (x < w) {
      rarity = r;
      break;
    }
    x -= w;
  }
  const have = new Set(got || []),
    i0 = RARITIES.indexOf(rarity),
    // (the drawn rarity first, then the nearest ones, lower before higher at the same distance)
    tryOrder = RARITIES.map((r, i) => [r, Math.abs(i - i0) * 2 + (i > i0 ? 1 : 0)])
      .filter(([r]) => odds[r] > 0 || r === rarity)
      .sort((a, b) => a[1] - b[1])
      .map(([r]) => r);
  for (const r of tryOrder) {
    const fresh = ITEMS.filter(it => it.rarity === r && !have.has(it.id));
    if (fresh.length) return { id: fresh[Math.floor(rnd() * fresh.length)].id, rarity: r };
  }
  // (a duplicate of the drawn rarity, or of the nearest one that has a piece this climber can wear: with pieces still
  // being drawn, a rarity can hold none for them)
  const r = tryOrder.find(r => ITEMS.some(it => it.rarity === r)) || rarity,
    pool = ITEMS.filter(it => it.rarity === r);
  return { id: pool[Math.floor(rnd() * pool.length)].id, rarity: r, dup: 1 };
}

// The prizes of a summit for every member: { uid: {id, rarity, dup?} }. members: { uid: {got: [ids]} }.
export function drawPrizes(ids, members, stars, mapDone, rnd = Math.random) {
  const odds = oddsFor(stars, mapDone),
    out = {};
  for (const id of ids) out[id] = drawPrize(odds, members?.[id]?.got, rnd, members?.[id]?.char);
  return out;
}

// A summit's prize, drawn once when the team reaches it (T: server time, the ceremony's start), kept on the round.
// Its key is the summit's, as the profile counts summits (the team and the expedition).
export function newPrize(t, T, rnd = Math.random) {
  const e = t.exp,
    run = e.run || {};
  return {
    key: `${t.code || S.code}:${e.n}`,
    t0: T,
    items: drawPrizes(memberIds(t), t.members, ascentStars(run), run.mapDone != null, rnd)
  };
}

// A player's collection: { itemId: number won }.
export const wardrobeOf = p => (p && p.wardrobe && typeof p.wardrobe === "object" ? p.wardrobe : {});
export const ownedIds = p => Object.keys(wardrobeOf(p)).filter(id => itemById(id));

// Takes this summit's prize into a profile, once: returns the profile changed (or the same one if it was taken).
export function takePrize(p, key, prize) {
  if (!prize || !itemById(prize.id)) return p;
  const prized = { ...(p.prized || {}) };
  if (prized[key]) return p;
  prized[key] = prize.id;
  const w = { ...wardrobeOf(p) };
  w[prize.id] = (w[prize.id] || 0) + 1;
  return { ...p, wardrobe: w, prized };
}

// Two devices' collections merged (as the profile is): the larger count of each piece, every summit's prize and
// every merge kept (js/rules/inventory.js works out the pieces from them), and each climber's outfit as it was
// changed last.
export function mergeWardrobe(a, b) {
  const w = { ...wardrobeOf(a) };
  for (const [k, v] of Object.entries(wardrobeOf(b))) w[k] = Math.max(w[k] || 0, v);
  const outfits = { ...(a?.outfits || {}) },
    outfitAt = { ...(a?.outfitAt || {}) };
  for (const [c, ids] of Object.entries(b?.outfits || {}))
    if ((b.outfitAt?.[c] || 0) >= (outfitAt[c] || 0)) {
      outfits[c] = ids;
      outfitAt[c] = b.outfitAt?.[c] || 0;
    }
  const o = {
    wardrobe: w,
    prized: { ...(a?.prized || {}), ...(b?.prized || {}) },
    merges: { ...(a?.merges || {}), ...(b?.merges || {}) }
  };
  return a?.outfits || b?.outfits ? { ...o, outfits, outfitAt } : o;
}

// What may be worn: pieces owned, one per slot (a costume that takes two slots takes both), the later choice winning.
export function fitWear(list, owned) {
  const have = new Set(owned),
    taken = new Set(),
    out = [];
  for (const id of [...(list || [])].reverse()) {
    const it = itemById(id);
    if (!it || !have.has(id) || out.includes(id)) continue;
    const slots = [it.slot, ...(it.also ? [it.also] : [])];
    if (slots.some(s => taken.has(s))) continue;
    slots.forEach(s => taken.add(s));
    out.unshift(id);
  }
  return out;
}
