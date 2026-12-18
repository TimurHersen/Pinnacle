import { memberIds } from "../core/base.js";
/* How a rope team chooses its extra gear at camp (the owner, T16 of the redesign, 2026-12-18): each climber taps a
   piece. The same piece, and that is it. Two different pieces, and the game draws one of the two by chance, shown on
   both screens as a light flicking between the two cards, slowing down and stopping on the winner. A climber alone
   on the rope chooses alone; one whose partner hasn't picked within CAMP_WAIT of the first pick goes with that pick,
   so a partner who has gone quiet can't hold the camp up. Pure functions: js/rules/actions.js writes what they
   decide, js/ui/camp-draw.js shows it. */

export const CAMP_WAIT = 20000; // ms the first pick waits for the partner's
export const DRAW_MS = 2600; // ms the light flicks between the two picks
export const DRAW_HOLD = 1100; // ms the winner stays lit before the climb goes on

// where the choice stands at time `at`:
// { kind: "open" } nobody has picked; { kind: "wait", left } one pick in, waiting on the partner for `left` ms;
// { kind: "pick", k } decided without a draw (agreed, alone, or the wait ran out); { kind: "differ", o } two different
// picks, to be drawn; { kind: "draw", draw } a draw under way or done
export function campState(t, at) {
  const r = t.round || {},
    v = r.votes || {},
    ids = memberIds(t),
    got = ids.filter(id => v[id]?.bonus);
  if (r.draw) return { kind: "draw", draw: r.draw };
  if (!got.length) return { kind: "open" };
  if (ids.length < 2) return { kind: "pick", k: v[got[0]].bonus, why: "alone" };
  if (got.length >= 2) {
    const [a, b] = got.map(id => v[id].bonus);
    return a === b ? { kind: "pick", k: a, why: "agreed" } : { kind: "differ", o: [a, b] };
  }
  const first = v[got[0]].at || 0,
    left = first + CAMP_WAIT - at;
  return left > 0 ? { kind: "wait", left, by: got[0] } : { kind: "pick", k: v[got[0]].bonus, why: "late" };
}

// the light's flicks: quick at first, each a little slower, for DRAW_MS; the times (ms from the draw's start) at which
// it moves on, the first at 0
const FLICKS = (() => {
  const at = [];
  for (let t = 0, d = 70; t < DRAW_MS; t += d, d *= 1.16) at.push(Math.round(t));
  return at;
})();

// a new draw between two different picks: the winner by chance, the start a moment ahead so both screens see it whole
export const newDraw = (o, at, rnd = Math.random) => ({ o: [o[0], o[1]], w: rnd() < 0.5 ? 0 : 1, at: at + 300 });

// which pick the light is on `ms` after the draw's start: it alternates and its last flick lands on the winner
export function drawAt(draw, ms) {
  if (ms < 0) return { lit: null, landed: false, flick: -1 };
  const n = FLICKS.length,
    f = FLICKS.filter(x => x <= ms).length - 1,
    start = (((draw.w - (n - 1)) % 2) + 2) % 2;
  return { lit: draw.o[(start + f) % 2], landed: f >= n - 1, flick: f };
}
export const drawDone = (draw, at) => at >= draw.at + DRAW_MS + DRAW_HOLD;
