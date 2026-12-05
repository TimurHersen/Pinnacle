// The summit cache's timeline: which stage of the prize ceremony is showing at a moment, worked out from the few
// moments the players' actions put on the round's prize (round.prize, see js/rules/wardrobe.js), all in server time
// (now() in js/core/base.js), so every device shows the same stage and a reload picks up where it was. (The names
// are the claw machine's, which this replaced: the moments and the sync are unchanged.)
//   t0    the prize drawn: the cache glints in the cairn
//   coin  the partner has knocked the frozen latch open
//   drop  {t, x} the leader has lifted the lid (x is unused now)
//   open  {uid: t} each climber's bundle untied (both hold together)
// No DOM here: tested in test/rules.test.js.

// how long each stage lasts, in seconds
export const CLAW = { arrive: 2.5, grab: 1.6, rattle: 1.8, reveal: 5.5, leave: 2.5 };

// The stage at server time T (ms): { st, t } with t the seconds into it. Stages in order: arrive, coin (waiting for the
// latch), aim (waiting for the lid), grab (the lid coming up), rattle (the bundles out to the climbers' feet), open
// (waiting for both to untie), reveal, leave, done.
export function clawStage(P, T) {
  if (!P || P.t0 == null) return { st: "none", t: 0 };
  const s = ms => (T - ms) / 1000;
  // (drawn as the team reaches the top, it starts once the cheering there is done)
  if (s(P.t0) < 0) return { st: "none", t: 0 };
  if (s(P.t0) < CLAW.arrive) return { st: "arrive", t: s(P.t0) };
  if (P.coin == null) return { st: "coin", t: s(P.t0) - CLAW.arrive };
  if (!P.drop) return { st: "aim", t: s(P.coin) };
  if (s(P.drop.t) < CLAW.grab) return { st: "grab", t: s(P.drop.t) };
  if (s(P.drop.t) < CLAW.grab + CLAW.rattle) return { st: "rattle", t: s(P.drop.t) - CLAW.grab };
  const who = Object.keys(P.items || {}),
    open = P.open || {};
  if (!who.length || who.some(id => !open[id])) return { st: "open", t: s(P.drop.t) - CLAW.grab - CLAW.rattle };
  const tR = Math.max(...who.map(id => open[id]), P.drop.t + (CLAW.grab + CLAW.rattle) * 1000);
  if (s(tR) < CLAW.reveal) return { st: "reveal", t: s(tR) };
  if (s(tR) < CLAW.reveal + CLAW.leave) return { st: "leave", t: s(tR) - CLAW.reveal };
  return { st: "done", t: s(tR) - CLAW.reveal - CLAW.leave };
}
// the best rarity drawn (a legendary sets off the confetti)
export function bestRarity(P, order) {
  let best = -1;
  for (const v of Object.values(P?.items || {})) best = Math.max(best, order.indexOf(v.rarity));
  return order[Math.max(0, best)];
}
