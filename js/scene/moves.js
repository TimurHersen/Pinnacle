import { tt, upper } from "../core/i18n.js";
import { ALT } from "../data/content.js";
import { fmt } from "../core/base.js";
import { mAlt } from "../rules/route.js";
import { buzz, sfx } from "../audio/sfx.js";
import { FX, HS, IDX_C1, IDX_C2, IDX_TOP, RM, TOPY, WK } from "./state.js";
import { R0, clamp, lerp, play, smooth, wait } from "./pixels.js";
import { TENT_UP } from "./art.js";
import { LEDGE_TIP, campDX, peakTop, rockEdge } from "./cliff.js";
import { LOW, idxOf, mateIdx, restSpot } from "./route.js";
import { CYC_H, LAND_MS, MANTLE_IN, SIT_UP, climbPhase } from "./climber-art.js";
import { HANG, LEG } from "./climber-pose.js";
import { pebbles, pop, puff } from "./effects.js";
import { campSpots, hookXY } from "./camp-art.js";
import { caption, title } from "./overlays.js";
/* ---------- sequences ---------- */
// the time for each move up or down the wall (one hold): one steady pace for every climb, however long, in every
// mode, so each reach, step and pull reads, and a climber never hurries
// (and on the ground and on ledges, a brisk walk)
// walking on a ledge: the pace and the walk clip's frame rate go together, so a planted boot stays put on the
// ground (its six frames carry the body about 6 px a frame: 9 frames a second is 54 px a second; it was 13 at 46,
// and the feet slid forward under the body). A slower walk (40, 48) plays the clip slower in proportion (Rig.walkTo
// sets walkFps). See ANIMATION_BIBLE.md, "Locomotion".
export const WALK = 54,
  WALK_STEP = 6, // (ground the walk clip covers per frame, measured on its six frames)
  WALK_FPS = WALK / WALK_STEP;
// (a move from one hold to the next: the climb clip's frames go by every 2 px of it, eight to a hold, so at 533 ms a hold
// each frame stays exactly four screen refreshes at 60 Hz (eight at 120). At 650 ms a frame lasted 81 ms, which no
// whole number of refreshes makes: frames showed for 67, 83 or 100 ms in turn and the climb looked out of step.)
export const HOLD_MS = 533,
  stepMsFor = () => HOLD_MS;
export function place(r, i) {
  const rs = r.rest(i);
  if (rs) {
    r.standAt(rs.x, rs.y);
    r.hi = i;
  } else r.grab(Math.max(i, 2));
}
export function placeTeam(exp, li) {
  FX.exp = exp;
  FX.camp = null;
  FX.night = 0;
  FX.leaving = null;
  FX.A.me.hidden = FX.A.mate.hidden = false;
  for (const r of [FX.A.me, FX.A.mate]) r.lastDraw = r.blend = null; // (a placement is a cut, not a move)
  place(FX.A.me, li);
  place(FX.A.mate, mateIdx(li));
}
/* ---------- camp: pitched on arrival, slept in through the night, packed away in the morning ---------- */
export const campOf = ix => (ix === IDX_C1 ? "c1" : ix === IDX_C2 ? "c2" : null);
// the team has both arrived on the ledge and pitch the tent together, each at their own corner (the one further in at
// the far corner, so neither walks through the other): the packed tent is set down, both kneel and spread the
// fabric, the pole is laid out, both stand and lift it into shape, then each pegs out their side and it pulls taut.
// Dusk falls, and they walk to the door and turn in. (A tap on the scene runs it on four times faster; campBusy
// marks it.) The tent's look at each step: drawTentRise, from the frames in assets/tent/.
export async function makeCamp(ix, ch = "main") {
  FX.campBusy = true;
  if (!RM.matches) caption(tt("Tap to skip"));
  try {
    return await makeCamp0(ix, ch);
  } finally {
    FX.campBusy = false;
  }
}
async function makeCamp0(ix, ch = "main") {
  const k = campOf(ix);
  if (!k) return true;
  const A = FX.A,
    S = campSpots(ix),
    cy = -ix * HS;
  const [me, mate] = A.me.N.x <= A.mate.N.x ? [A.me, A.mate] : [A.mate, A.me]; // (one at each corner of the tent)
  FX.camp = { k, ix, cy, tent: 0, sack: 0, sleep: false };
  FX.leaving = null;
  const cp = FX.camp;
  const walk = Math.max(me.walkTo(S.meWork), mate.walkTo(S.mateWork));
  if (!(await wait(walk + 150, ch))) return false;
  // set down and unpacked: the leader puts the packed tent down at the door, both kneel, and it is spread flat
  me.work(1, "kneel");
  cp.sack = 1;
  sfx("pack");
  if (!(await wait(380, ch))) return false;
  mate.work(-1, "kneel");
  if (!(await wait(420, ch))) return false;
  cp.tent = 1;
  sfx("fabric");
  if (!(await wait(850, ch))) return false;
  // the pole fitted together and laid across the fabric
  cp.tent = 2;
  sfx("tentpole");
  if (!(await wait(800, ch))) return false;
  // both stand and lift it together: the peak rises and the fabric fills out, sagging less as it goes
  me.work(1, "raise");
  mate.work(-1, "raise");
  if (!(await wait(420, ch))) return false;
  for (let n = 3; n <= TENT_UP - 1; n++) {
    cp.tent = n;
    if (n === 3 || n === 6) sfx("fabric");
    if (!(await wait(n === TENT_UP - 1 ? 380 : 240, ch))) return false;
  }
  sfx("tentpole");
  // pegged out: each drives in the stakes on their side, and the guy lines pull it taut
  me.work(1);
  mate.work(-1);
  if (!(await wait(1050, ch))) return false;
  cp.tent = TENT_UP;
  sfx("peg");
  if (!(await wait(420, ch))) return false;
  me.standAt(me.N.x, cy);
  mate.standAt(mate.N.x, cy);
  if (!(await wait(180, ch))) return false;
  if (
    !(await play(
      1100,
      p => {
        FX.night = smooth(p);
      },
      ch
    ))
  )
    return false;
  const w2 = Math.max(me.walkTo(S.door), mate.walkTo(S.door + 6));
  if (!(await wait(w2 + 100, ch))) return false;
  me.hidden = mate.hidden = true;
  FX.camp.sleep = true;
  sfx("zip");
  return true;
}
// the next pitch starts from camp: dawn breaks, the team comes out, the partner packs the tent away from its far
// corner while the leader waits by the door, and both walk back toward the wall, the leader ahead,
// so nobody passes anybody. Both climbers' moves wait on the same morning.
export function leaveCamp(ch = "main") {
  if (!FX.camp) return Promise.resolve(true);
  if (FX.leaving) return FX.leaving;
  FX.campBusy = true;
  return (FX.leaving = (async () => {
    try {
      return await leave0();
    } finally {
      FX.campBusy = false;
    }
  })());
  async function leave0() {
    const A = FX.A,
      me = A.me,
      mate = A.mate,
      cp = FX.camp,
      ix = cp.ix,
      S = campSpots(ix);
    me.hidden = mate.hidden = false;
    cp.sleep = false;
    me.standAt(S.door + 8, cp.cy);
    mate.standAt(S.door, cp.cy);
    me.hi = mate.hi = ix;
    if (
      !(await play(
        900,
        p => {
          FX.night = 1 - smooth(p);
        },
        ch
      ))
    )
      return false;
    const w = mate.walkTo(S.meWork);
    if (!(await wait(w + 100, ch))) return false;
    // the tent comes down the way it went up, and its heap is packed away in a puff of dust
    mate.work(1, "kneel");
    for (let n = TENT_UP - 1; n >= 1; n--) {
      if (!(await wait(n === TENT_UP - 1 ? 220 : 110, ch))) return false;
      cp.tent = n;
    }
    if (!(await wait(200, ch))) return false;
    // (the fabric folded away into its sack, and the sack picked up)
    cp.tent = 0;
    cp.sack = 1;
    sfx("pack");
    if (!(await wait(450, ch))) return false;
    cp.sack = 0;
    if (!(await wait(180, ch))) return false;
    mate.standAt(mate.N.x, cp.cy);
    const w3 = Math.max(me.walkTo(me.rest(ix).x), mate.walkTo(mate.rest(ix).x));
    if (!(await wait(w3 + 100, ch))) return false;
    me.standAt(me.rest(ix).x, cp.cy);
    mate.standAt(mate.rest(ix).x, cp.cy);
    FX.camp = null;
    FX.night = 0;
    return true;
  }
}
export async function climbRig(r, to, ms, id, ch = "main") {
  const ok = () => FX.ch[ch] === id,
    lead = r === FX.A.me;
  if (FX.camp && to !== FX.camp.ix && !(await leaveCamp(ch))) return false;
  if (to < r.hi) return downRig(r, to, ms, id, ch);
  // (still walking somewhere on the ledge, such as trading places with the partner: finish the walk first)
  while (r.mode === "walk") {
    if (!(await wait(50, ch))) return false;
  }
  // from the meadow or a ledge: walk over to the foot of the rock, then reach up onto it, high enough that the boots
  // clear the ground
  if (r.mode === "stand") {
    if (to <= r.hi) return ok();
    const first = Math.min(to, r.hi + LOW),
      hp = r.hangAt(first);
    if (Math.abs(hp.x - 4 - r.N.x) > 6) {
      const d = r.walkTo(hp.x - 4, 40);
      if (!(await wait(d, ch))) return false;
    }
    // (sitting, they stand up before reaching for the rock)
    if (r.sit > 0.02) {
      r.noSit = true;
      if (!(await wait(r.sit * SIT_UP * 1000 + 40, ch))) return false;
    }
    const rd = clamp(Math.abs(r.hangAt(first).y - r.N.y) / 150, 0.4, 0.75);
    r.reachFrom(first, rd);
    if (!(await wait(rd * 1000 + 40, ch))) return false;
  }
  // (onto a ledge the last move is the pull over its tip, not a move up to the ledge level, which lies back by the wall)
  const last = r.rest(to) ? to - 1 : to;
  // (a run of moves has a rhythm: the first is a little slower, as they commit to it, the middle ones flow, the last
  // eases into the stance. The slower ones take five refreshes a frame, so they stay even too.)
  for (let k = 0, n = Math.max(0, last - r.hi); r.hi < last; k++) {
    const f = n < 3 ? 1 : k === 0 || k === n - 1 ? 1.25 : 1,
      d = ms * f;
    r.stepUp(d / 1000);
    if (!(await wait(d, ch))) return false;
  }
  {
    const d = r.rest(to) ? 0 : r.settle(1, (ms * CYC_H) / HS);
    if (d && !(await wait(d, ch))) return false;
  }
  // onto a ledge: the route comes up under its outer tip, so they pull straight up over the tip and walk in: to the
  // spot by the wall, or, if their partner already stands there, to the one short of it (so nobody passes anybody)
  const rs = r.rest(to);
  if (rs && r.mode === "climb") {
    const o = r === FX.A.me ? FX.A.mate : FX.A.me,
      there = (o.mode === "stand" || o.mode === "walk") && (o.hi === to || (to >= IDX_TOP && o.hi >= IDX_TOP)),
      spot = restSpot(to, there ? 1 : 0);
    // (the top has no single pitch number, and the partner may still be walking up the ridge: the spot is taken)
    // (the top: they come up over the rock's real edge there, which leans out, and stand on the slope just in from it)
    const topTip = to >= IDX_TOP ? rockEdge(TOPY - 8) : null,
      ey = to >= IDX_TOP ? R0(peakTop(topTip + MANTLE_IN)) + 2 : spot.y;
    // (the pull-up starts from the still grip with the right hand high; if they hang on the other one, one more
    // half of the climb brings them to it)
    if (r.L.art && r.L.art.mantle && climbPhase(r.cy(), true).f !== 5) {
      const d = (HOLD_MS * CYC_H) / HS / 1000;
      r.slide(r.N.x, r.N.y - CYC_H, d);
      if (!(await wait(d * 1000 + 20, ch))) return false;
    }
    const top = to >= IDX_TOP,
      d = r.L.art && r.L.art.mantle ? (top ? 1.9 : 1.25) : 0.45;
    // (the last move of the climb: a breath and a dip of chalk before the heave over the summit's edge)
    if (top) {
      puff(r.N.x + 5, r.N.y - 38);
      sfx("chalk");
      if (!(await wait(320, ch))) return false;
    }
    sfx("mantle");
    r.topOut(r.N.x, ey, d, top ? topTip : LEDGE_TIP + campDX(to));
    if (top) wait(d * 420, ch).then(z => z && sfx("hup"));
    if (!(await wait(d * 1000, ch))) return false;
    r.land(r.N.x, ey);
    r.hi = to;
    sfx("step");
    if (!(await wait(to >= IDX_TOP ? 520 : 140, ch))) return false;
    // (the top: up the slope to their own spot on it, the second beyond the first, step by step over the ridge)
    if (to >= IDX_TOP) {
      const tx = spot.x,
        dir = tx > r.N.x ? 1 : -1;
      r.mode = "walk";
      r.dir = dir;
      for (let x = r.N.x; dir * (tx - x) > 0; ) {
        const nx = dir > 0 ? Math.min(tx, x + 6) : Math.max(tx, x - 6),
          d = Math.abs(nx - x) / 30;
        r.mode = "walk";
        r.slide(nx, R0(peakTop(nx)) + 2 - LEG, d);
        r.gx = nx;
        if (!(await wait(d * 1000, ch))) return false;
        x = nx;
      }
      r.standAt(tx, R0(peakTop(tx)) + 2);
    }
    // (straight in from the edge, so a partner coming up behind has room)
    if (to < IDX_TOP && Math.abs(r.N.x - spot.x) > 3) {
      const d = r.walkTo(spot.x);
      if (!(await wait(d, ch))) return false;
    }
    if (!(await wait(220, ch))) return false;
  }
  return ok();
}
async function downRig(r, to, ms, id, ch) {
  const ok = () => FX.ch[ch] === id,
    rs = r.rest(to),
    stop = rs ? to + LOW : to;
  if (r.mode === "stand") {
    const at = Math.max(r.hi, stop + 1),
      tip = r.rest(r.hi) && r.hi < IDX_TOP ? LEDGE_TIP + campDX(r.hi) : null;
    // (on a ledge: walk to its edge, where a pull-up onto it ends, and lower off it; elsewhere, take the hold)
    const fx = r.rest(r.hi) ? r.lowerFrom(at, tip) : null;
    if (fx != null) {
      if (Math.abs(fx - r.N.x) > 3) {
        const d = r.walkTo(fx, 40);
        if (d && !(await wait(d, ch))) return false;
      }
      const L = r.lowerOff(at, tip, 1.1);
      if (!(await wait(1100, ch))) return false;
      r.mantling = false;
      r.mt = null;
      if (L && L.hy !== L.y) {
        r.slide(L.x, L.y, 0.3);
        if (!(await wait(320, ch))) return false;
      }
      r.grab(at);
    } else r.grab(at);
  }
  while (r.hi > stop) {
    r.stepDown(ms / 1000);
    if (!(await wait(ms, ch))) return false;
  }
  if (!rs) {
    const d = r.settle(-1, (ms * CYC_H) / HS);
    if (d && !(await wait(d, ch))) return false;
  }
  if (rs) {
    r.dropTo(rs.x, rs.y, 0.3);
    if (!(await wait(320, ch))) return false;
    r.land(rs.x, rs.y);
    r.hi = to;
    sfx("thud");
    if (!(await wait(400, ch))) return false;
  }
  return ok();
}
// the rope catches a falling climber: it snaps taut and twangs, the view jolts and the partner is dragged by it
export function caught(r, vr) {
  FX.ropeJerk = FX.time;
  FX.ropeJerkKind = "catch";
  FX.shake = Math.max(FX.shake, clamp(vr / 160, 0.3, 0.8));
  sfx("catch");
  if (r === FX.own) buzz("catch");
  const o = r === FX.A.me ? FX.A.mate : FX.A.me;
  o.yank();
  if (r.catchWord) pop(r, r.catchWord);
  r.catchWord = null;
}
// a fall. Slipping with a hook clipped, the climber drops a body length, the rope catches them and they swing back
// to the rock. Without one they fall to the anchor: past a bolt on the wall the rope catches them below it, and
// they hang and swing a moment before climbing back to it; down to the meadow or a camp they land on their feet
// the push away from the wall that brings a fall from (x, y) down to the floor at (tx, floor): the fall's own motion
// (see Rig.update) run ahead at 60 steps a second, for a push found by halving
function pushTo(x, y, tx, floor) {
  const land = p => {
    let X = x,
      Y = y,
      vx = -p,
      vy = -28;
    const h = 1 / 60;
    for (let n = 0; n < 900 && Y < floor; n++) {
      vy += 450 * h;
      X += vx * h;
      Y += vy * h;
      const d = Math.pow(0.5, h);
      vx *= d;
      vy *= d;
    }
    return X;
  };
  let a = 10,
    b = 160;
  if (land(a) <= tx) return a;
  if (land(b) >= tx) return b;
  for (let k = 0; k < 20; k++) {
    const m = (a + b) / 2;
    if (land(m) > tx) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
export async function fallRig(r, anchor, back, id, ch, hook, hookIdx) {
  const rs = r.rest(anchor),
    near = r === FX.A.me;
  pebbles(r);
  if (near && !hook) sfx("whistle");
  sfx("woosh");
  // (well out from the wall over the meadow, so the fall clears a partner on the rock below; only a little over a
  // camp ledge, so it lands on it)
  // (down to the meadow, the push out from the wall is the one that lands them on their own spot there, so they
  // never come down on top of their partner)
  // (onto a camp ledge too: the push that lands them on their own spot there, clear of a partner on the wall)
  if (rs && !hook) {
    if (r.mode === "climb") {
      r.jolt(3);
      if (!(await wait(90, ch))) return false;
    }
    r.startFall(null, null, 0, pushTo(r.N.x, r.N.y, rs.x, rs.y - LEG), rs.y - LEG);
    // (on the feet again: a moment dazed, then back to where they stand at camp)
    while (r.mode === "fall") {
      if (!(await wait(60, ch))) return false;
    }
    if (!(await wait(LAND_MS + 500, ch))) return false;
    const d = r.walkTo(rs.x);
    if (d && !(await wait(d, ch))) return false;
    r.hi = anchor;
    return ok();
  }
  // (caught below an anchor, the rope holds them a little out from the wall, so they hang clear of a partner below)
  // (onto a clipped hook: the rope runs through its carabiner, so they drop past it by as far as they were above
  // it, and the rope catches them below it)
  // (they hang from a real point on the rope: the clipped hook, or, with none, a quickdraw on the bolt at the hold
  // the fall stops at, which shows while they hang on it. The swing is about a point as far out from that pin as the
  // harness is from the hips, so the rope runs straight from the harness up to the pin, never off into the air; but
  // never further in than where they hang on the rock, and the rock stops a swing back into it)
  const hp = hookIdx != null ? hookXY(FX.exp.choice, hookIdx) : null,
    ri = hook ? Math.max(1, r.hi - 1) : anchor;
  let pin = hp;
  if (!pin) {
    pin = hookXY(FX.exp.choice, ri);
    FX.hookNew = ri;
    FX.hookAt = FX.time;
  }
  FX.runner = { i: hp ? hookIdx : ri, x: pin[0], y: pin[1], r, hook: !!hp };
  const off = r.tie().x - r.N.x,
    ax = Math.min(pin[0] - off, r.N.x),
    ayy = pin[1],
    wallX = r.N.x + 1;
  if (hook || hp) r.catchWord = tt("HOOK HELD!");
  // (the slip: a hand comes off and the body drops a few pixels before it leaves the wall)
  if (r.mode === "climb") {
    r.jolt(3);
    if (!(await wait(90, ch))) return false;
  }
  r.startFall(ax, ayy, hook ? Math.hypot(r.N.x - ax, r.N.y - ayy) + 10 : 30, hook ? 22 : 60);
  r.fall.wall = wallX;
  // (hanging: the swings die away, then they reach back to the rock)
  {
    const t0 = FX.time;
    for (;;) {
      if (!(await wait(60, ch))) return false;
      const el = FX.time - t0,
        F = r.fall;
      if (el > (hook ? 2 : 2.6) || (F && F.caught && el > (hook ? 0.9 : 1.4) && Math.hypot(r.v.x, r.v.y) < 14)) break;
    }
  }
  // (then the rope brings them in: the point they hang from eases in over the rock, so they swing in and come to rest
  // with their boots against the face, and only then reach up for the holds)
  {
    const F = r.fall;
    if (F && F.ax != null && F.wall != null) {
      const a0 = F.ax;
      if (
        !(await play(
          380,
          k => {
            F.ax = lerp(a0, F.wall + 2, smooth(k));
          },
          ch
        ))
      )
        return false;
      if (!(await wait(160, ch))) return false;
      // (and the swing itself brings them to the rock before they reach for it: a reach started while still out on
      // the rope glided the body up to 120 px sideways in a climbing pose, ANIMATION_BIBLE.md "Anticipation")
      for (let i = 0; i < 30 && Math.abs(r.N.x - F.wall) > 10; i++) if (!(await wait(40, ch))) return false;
    }
  }
  // (the reach back to the holds takes as long as the distance asks, at about a climber's own pace: a fixed time
  // made a long way back a dash)
  {
    const i = clamp(Math.round(-(r.N.y + HANG[1]) / HS), 2, IDX_TOP - 1),
      p = r.hangAt(i),
      d = clamp(Math.hypot(p.x - r.N.x, p.y - r.N.y) / 70, 0.42, 1.4);
    r.reachFrom(i, d);
    if (!(await wait(d * 1000 + (hook ? 40 : 220), ch))) return false;
  }
  if (FX.runner && FX.runner.r === r) FX.runner = null;
  return climbRig(r, back, HOLD_MS, id, ch);
  function ok() {
    return FX.ch[ch] === id;
  }
}
// reaching the summit is a celebration; reaching a camp is quieter: a title, then the team gets to work
export function arrive(name, exp, to) {
  if (typeof buzz === "function") buzz("arrive");
  const top = name === "summit";
  // (the summit's celebration is the golden banner near the top, js/scene/banner.js, from the director's runSummit:
  // no title over the middle of the view, the owner's storyboard of 2026-12-14)
  if (!top) title(upper(tt(name)), `${fmt(mAlt(exp, (to * HS) / WK + ALT.base))} m`, "camp");
  if (top) {
    sfx("summit");
    FX.A.me.cheer = 2.6;
  } else sfx("thud");
}
// a round plays out: a beat while both chalk up; the rope jerks whoever it holds back; whoever got it wrong comes
// off (onto the hook, the rope or down to the anchor); whoever got it right climbs to their next pitch, the higher
// one first; and if that brings both onto a camp ledge or the top, they arrive
// the hold a hook clipped at pitch p is on: just under the hands of a climber hanging there (none on a ledge)
export const hookIdxAt = (exp, p) => {
  const i = idxOf(exp, p);
  return i > 1 && i !== IDX_C1 && i !== IDX_C2 && i < IDX_TOP ? i - 1 : null;
};
