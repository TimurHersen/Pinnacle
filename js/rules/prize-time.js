// The summit prize's timeline: which stage of the delivery is showing at a moment, worked out from the moments on the
// round's prize (round.prize, see js/rules/wardrobe.js), all in server time (now() in js/core/base.js), so every
// device shows the same stage and a reload picks up where it was.
//   t0    the prize drawn: the map's bird sets off with the bundle (js/scene/delivery.js)
//   open  {uid: t} each climber's untying of the bundle (both untie it together)
// No DOM here: tested in test/rules.test.js. (Until 2026-12-05 it was a summit cache, and before that a claw machine;
// their moments, coin and drop, are no longer read.)

// how long each stage lasts, in seconds: the bird's flight until the bundle has landed, the prizes rising out of it,
// and the moment they settle before the summit's card
export const PRIZE = { land: 4.2, reveal: 5.5, leave: 2.5 };

// The stage at server time T (ms): { st, t } with t the seconds into it. In order: fly (the bird bringing the bundle),
// open (waiting for both to untie it), reveal, leave, done.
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
  if (s(tR) < PRIZE.reveal + PRIZE.leave) return { st: "leave", t: s(tR) - PRIZE.reveal };
  return { st: "done", t: s(tR) - PRIZE.reveal - PRIZE.leave };
}
// the best rarity drawn (a legendary sets off the confetti)
export function bestRarity(P, order) {
  let best = -1;
  for (const v of Object.values(P?.items || {})) best = Math.max(best, order.indexOf(v.rarity));
  return order[Math.max(0, best)];
}
