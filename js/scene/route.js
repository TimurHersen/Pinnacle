import { ALT } from "../data/content.js";
import { S, memberIds } from "../core/base.js";
import { geoAlt, posOf } from "../rules/route.js";
import { lookOf } from "../ui/render.js";
import { FX, HS, IDX_C1, IDX_C2, IDX_TOP, WK, WY } from "./state.js";
import { R0, hash } from "./pixels.js";
import { SX, campDX, peakTop, rockEdge, summitAt } from "./cliff.js";
import { SUM, hasSummit } from "./summit.js";
/* ---------- route geometry: lanes, holds, bolts and where climbers rest ----------
   The route runs up the cliff's left edge, seen side-on: holds sit on the edge, so a climber hangs in the open
   air beside the rock. Option B of each fork takes a crack a few pixels in from the edge. */
function laneX(ch, y) {
  const a = ALT.base - y / WK,
    k = a <= ALT.c1 ? "A" : a <= ALT.c2 ? ch[0] || "A" : ch[1] || "A";
  return rockEdge(y) - 8 + (k === "B" ? 6 : 0);
}
const LIP = 16; // (the last hold before a camp ledge is on its lip, this far below the ledge's top: where the pull-up
// frames have the hands, so the climber comes up onto the ledge's surface and not above it)
export const holdXY = (ch, i) => {
  const y = i === IDX_C1 - 1 || i === IDX_C2 - 1 ? -(i + 1) * HS + LIP : R0(-i * HS + (hash(i, 5) - 0.5) * 3);
  return [R0(laneX(ch, y) + 10 + hash(i, 3) * 2), y];
};
// bolts go into the rock just in from the holds
export const boltXY = (ch, i) => [R0(laneX(ch, -i * HS) + 15), -i * HS + 6];
export const idxOf = (exp, p) => Math.round(-WY(geoAlt(exp, p)) / HS);
export function restSpot(i, m) {
  if (i <= 0) return { x: m ? -76 : -26, y: 0 };
  if (i === IDX_C1 || i === IDX_C2) return { x: (m ? -76 : -26) + campDX(i), y: -i * HS }; // (the edge spot stays clear of the rock face at x -9)
  // (the top: the leader, first up, walks on to the far spot and the second stops by the edge, so nobody passes
  // anybody; far enough apart that the two, facing each other, never overlap)
  if (i >= IDX_TOP) {
    // (on a map's own summit painting, the two spots chosen for it)
    const x = hasSummit() ? summitAt()[0] + SUM.def.rest[m ? 0 : 1] : m ? SX + 2 : SX + 94;
    return { x, y: R0(peakTop(x)) + 2 };
  }
  return null;
}
// where the partner belays from while the leader is at li. The two swap leads each pitch, so a partner who has just led
// stays at the stance they reached (cur), well below the new leader; they only move down when a fall leaves them above
// it. Otherwise the stance is just below the team's last anchor (so a fall onto it never comes down through them) and
// eight holds below the leader, or the meadow or camp ledge with no anchor above it (a climber hanging lower than LOW
// holds up would have their boots in the ground)
export const LOW = 5;
export function mateIdx(li, cur) {
  if (li <= 0 || li === IDX_C1 || li === IDX_C2 || li >= IDX_TOP) return li;
  const base = li > IDX_C2 ? IDX_C2 : li > IDX_C1 ? IDX_C1 : 0;
  if (cur != null && cur <= li - LOW && (cur <= base || cur >= base + LOW + 1)) return cur;
  const an = FX.exp ? idxOf(FX.exp, FX.exp.anchor || 0) : 0,
    f = Math.min(li - 8, an - 4);
  return f - base >= LOW + 1 ? f : base;
}
// Each climber is drawn at their own place on the route. FX.A.me is the one higher up (the rope's leader, who the
// rope runs up to) and FX.A.mate the other; they swap when one overtakes the other. FX.own is this player's climber,
// which the camera keeps in view.
const isLedge = i => i <= 0 || i === IDX_C1 || i === IDX_C2 || i >= IDX_TOP,
  ledgeBelow = i => (i > IDX_C2 ? IDX_C2 : i > IDX_C1 ? IDX_C1 : 0);
export function rigOfId(t, id) {
  const L = lookOf(t, id);
  return FX.rigs.find(x => x.L === L);
}
// who is who (this player's climber, and the pair for the split view: P1 on the left): straight from the game state
export function setOwn(t) {
  if (!FX.rigs) return;
  const ids = memberIds(t);
  FX.own = rigOfId(t, S.uid) || null;
  FX.pair = ids.length > 1 ? [rigOfId(t, ids[0]), rigOfId(t, ids[1])] : null;
}
// who leads (the one higher up): A.me is the leader's slot, A.mate the second's. The swap is part of the story the
// scene plays, so it happens in the director's queue, at the moment the climb that changed it is shown, never while
// an earlier sequence is still placing them by their old roles
export function leadOf(t) {
  const ids = memberIds(t);
  if (ids.length < 2) return rigOfId(t, ids[0]);
  const pa = posOf(t.exp, ids[0]),
    pb = posOf(t.exp, ids[1]);
  return pa !== pb ? rigOfId(t, pa > pb ? ids[0] : ids[1]) : null;
}
function setLead(t) {
  if (!FX.rigs || t.round.phase === "map") return;
  setOwn(t);
  applyLead(leadOf(t));
}
export function applyLead(lead) {
  if (!lead || lead === FX.A.me) return;
  FX.A = { me: lead, mate: FX.A.me };
  // standing together on the meadow or a ledge, they trade places: the one now ahead steps up to the wall while the
  // other steps back behind them (drawn behind, so they pass rather than walk through each other)
  for (const x of FX.rigs) {
    const rs = x.mode === "stand" && !x.hidden && x.rest(x.hi);
    if (rs && Math.abs(rs.x - x.N.x) > 3) x.walkTo(rs.x, 48);
  }
}
// the hold each climber belongs at: their own pitch's; on the same pitch of the wall, the second hangs a body length
// (five holds) below the first (never so low their boots would be in a ledge). Alone on the rope, the partner drawn with them
// follows as a belayer would
export function rigTargets(t) {
  const exp = t.exp,
    ids = memberIds(t),
    T = new Map(),
    A = FX.A;
  if (ids.length < 2) {
    const r = rigOfId(t, ids[0]) || A.me,
      o = FX.rigs.find(x => x !== r),
      ix = idxOf(exp, posOf(exp, ids[0]));
    T.set(r, ix);
    // (alone on the rope, the figure drawn as the partner is only company: it follows a pitch below, never left
    // standing at the bottom as if it were a second player who had stopped)
    const f = mateIdx(ix, null),
      base = ix > IDX_C2 ? IDX_C2 : ix > IDX_C1 ? IDX_C1 : 0,
      g = ix - 8;
    T.set(o, f === ix ? ix : g - base >= LOW + 1 ? g : base);
    return T;
  }
  const a = idxOf(exp, posOf(exp, ids[0])),
    b = idxOf(exp, posOf(exp, ids[1]));
  if (a === b && !isLedge(a)) {
    const lo = Math.max(a - 6, ledgeBelow(a) + LOW),
      hi = Math.max(a, lo + 6);
    T.set(A.me, hi);
    T.set(A.mate, lo);
  } else {
    T.set(rigOfId(t, ids[0]), a);
    T.set(rigOfId(t, ids[1]), b);
  }
  return T;
}
