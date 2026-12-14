// The summit prize's timeline: which stage of the delivery is showing at a moment, worked out from the moments on the
// round's prize (round.prize, see js/rules/wardrobe.js), all in server time (now() in js/core/base.js), so every
// device shows the same stage and a reload picks up where it was.
//   t0    the prize drawn: the map's bird sets off with the bundle (js/scene/delivery.js)
//   open  {uid: t} each climber's untying of the bundle (both untie it together)
//   pick  {uid: {as, t}} what each climber did with their piece once it was shown: "wear" or "bag"
// No DOM here: tested in test/rules.test.js. (Until 2026-12-05 it was a summit cache, and before that a claw machine;
// their moments, coin and drop, are no longer read.)

// how long each stage lasts, in seconds: the bird's flight until the box has landed and settled (js/scene/delivery-flight.js TOUCH, plus its hop), the burst of the prizes out
// of it, the longest the pair is given to choose what to do with their pieces (whoever hasn't chosen by then keeps
// theirs in the bag), and the pieces flying to their climbers before the summit's card
export const PRIZE = { land: 4.9, reveal: 2.4, choose: 25, leave: 1.8 };

// The stage at server time T (ms): { st, t } with t the seconds into it. In order: fly (the bird bringing the bundle),
// open (waiting for both to untie it), reveal (the burst), choose (waiting for both to pick: wear it or bag it), leave,
// done.
export function prizeStage(P, T) {
  if (!P || P.t0 == null) return { st: "none", t: 0 };
  const s = ms => (T - ms) / 1000;
  // (drawn as the team reaches the top, it starts once the cheering there is done)
  if (s(P.t0) < 0) return { st: "none", t: 0 };
  if (s(P.t0) < PRIZE.land) return { st: "fly", t: s(P.t0) };
  const who = Object.keys(P.items || {}),
    open = P.open || {};
  if (!who.length || who.some(id => !open[id])) return { st: "open", t: s(P.t0) - PRIZE.land };
  const tR = Math.max(...who.map(id => open[id]), P.t0 + PRIZE.land * 1000);
  if (s(tR) < PRIZE.reveal) return { st: "reveal", t: s(tR) };
  const tC = tR + PRIZE.reveal * 1000,
    pick = P.pick || {},
    all = who.every(id => pick[id]),
    // (the last pick, or the end of the time given)
    tL = all ? Math.max(tC, ...who.map(id => pick[id].t || tC)) : tC + PRIZE.choose * 1000;
  if (!all && s(tL) < 0) return { st: "choose", t: s(tC) };
  if (s(tL) < PRIZE.leave) return { st: "leave", t: s(tL) };
  return { st: "done", t: s(tL) - PRIZE.leave };
}
// what a climber did with their piece ("wear" or "bag"), or null while they are still choosing; and when, in server
// time, its flight to them starts (never before the burst is over)
export function pickOf(P, id) {
  const k = P?.pick?.[id];
  if (!k) return null;
  const who = Object.keys(P.items || {}),
    tR = Math.max(...who.map(i => P.open?.[i] || 0), P.t0 + PRIZE.land * 1000);
  return { as: k.as === "wear" ? "wear" : "bag", t: Math.max(k.t || 0, tR + PRIZE.reveal * 1000) };
}
// the best rarity drawn (a legendary sets off the confetti)
export function bestRarity(P, order) {
  let best = -1;
  for (const v of Object.values(P?.items || {})) best = Math.max(best, order.indexOf(v.rarity));
  return order[Math.max(0, best)];
}
