import { update } from "./rig-update.js";
import { artFrame, blit, clipF, draw } from "./rig-draw.js";
import { FX } from "./state.js";
import {
  CYC_H,
  GEST_FAST,
  LAND_MS,
  MANTLE_IN,
  MANTLE_N,
  SIT_UP,
  STAND_MS,
  climbAt,
  climbPhase
} from "./climber-art.js";
import { HANG, LEG, POSES } from "./climber-pose.js";
import { WALK, WALK_STEP } from "./moves.js";
export class Rig {
  constructor(L, hold, rest) {
    this.L = L;
    this.hold = hold;
    this.rest = rest;
    this.mode = "stand";
    this.N = { x: 0, y: 0 };
    this.v = { x: 0, y: 0 };
    this.h = [
      { x: 0, y: 0 },
      { x: 0, y: 0 }
    ];
    this.hi = 0;
    this.gx = 0;
    this.gy = 0;
    this.cheer = 0;
    this.dizzy = 0;
    this.fall = null;
    this.cnt = 0;
    this.mv = null;
    this.clip = null;
    this.pose = "stand";
    this.dir = 1;
    this.idleAt = 0;
    this.ph = Math.random() * 6;
    this.cache = new Map();
  }
  pelvis() {
    return { x: this.N.x, y: this.N.y };
  }
  // where the rope ties in: the front of the harness, where the sprite was last drawn (see draw)
  tie() {
    return this.tieW || { x: this.N.x, y: this.N.y };
  }
  // the hang spot: N is the hips; the near hand sits HANG from them on hold i
  hangAt(i) {
    const a = this.hold(i);
    return { x: a[0] - HANG[0], y: a[1] - HANG[1] };
  }
  play(frames, loop = -1) {
    this.clip = { frames: frames.map(([p, ms]) => [p, Math.max(40, ms)]), loop, i: 0, t: 0 };
    this.pose = frames[0][0];
  }
  standLoop() {
    this.play(
      [
        ["stand", 650],
        ["stand2", 650]
      ],
      0
    );
  }
  // (ease, optional, shapes the move: it maps the time 0..1 to how far along the body is)
  slide(x, y, d, wait = 0, ease = null) {
    if (this.mode === "climb" && Math.abs(y - this.N.y) > 0.5) this.lastDir = y < this.N.y ? 1 : -1;
    this.mv = { x0: this.N.x, y0: this.N.y, x1: x, y1: y, t: 0, d: Math.max(d, 0.001), wait, ease };
  }
  // (still on the wall only once a move has really ended: between two moves of a climb there can be a frame with no
  // move under way, and taking that for stopped flashed the resting grip for a frame at every hold)
  isStill() {
    return !this.mv && FX.time - (this.mvEnd ?? -9) > 0.3;
  }
  // the height the climbing cycle is read at: the body's own, shifted so that a climb starting from rest starts at the
  // top of a cycle (from the grip they hang on), whatever the hold's height; so the first move never jumps
  cy() {
    return this.N.y - (this.cOff || 0);
  }
  cycSync(still) {
    if (this.mode !== "climb") {
      this.cOff = 0;
      this.wasStill = null;
      return;
    }
    if (!still && this.wasStill !== false) {
      const D = -this.N.y,
        k = Math.round((D + (this.cOff || 0)) / CYC_H);
      this.cOff = k * CYC_H - D;
    }
    this.wasStill = still;
  }
  // stopping on the wall: a move ends anywhere in the climbing cycle (holds and the cycle have different spacings),
  // but hanging still shows the full grip that ends a half of the cycle, so the climber finishes the half they're in,
  // the way they were going: the still pose then is the very frame they stopped on, with no snap
  settle(dir, msPerHalf) {
    if (this.mode !== "climb" || this.mantling) return 0;
    dir = this.lastDir || dir; // (on the way it was going, never back)
    const D = -this.cy(),
      h = D / CYC_H,
      T = (Math.abs(h - Math.round(h)) < 0.03 ? Math.round(h) : dir < 0 ? Math.floor(h) : Math.ceil(h)) * CYC_H,
      dy = Math.abs(T - D);
    if (dy < 0.3) return 0;
    const d = Math.max(0.08, ((dy / CYC_H) * msPerHalf) / 1000);
    this.slide(this.N.x, this.N.y - (T - D), d);
    return d * 1000;
  }
  calm() {
    this.idleAt = FX.time + 6 + Math.random() * 4;
  }
  standAt(x, y) {
    this.after = null;
    this.stoodAt = FX.time;
    this.noSit = false;
    this.pend = null;
    this.gFast = 0;
    this.mantling = false;
    this.mode = "stand";
    this.fall = null;
    this.mv = null;
    this.gx = x;
    this.gy = y;
    this.N.x = x;
    this.N.y = y - LEG;
    this.standLoop();
    this.calm();
    this.pin();
  }
  grab(i) {
    this.after = null;
    this.mode = "climb";
    this.fall = null;
    this.mv = null;
    this.cOff = 0;
    this.wasStill = null;
    this.hi = i;
    const p = this.hangAt(i);
    this.N.x = p.x;
    this.N.y = p.y;
    this.play([["hang", 1e9]]);
    this.calm();
    this.pin();
  }
  // one move up the wall: the free hand reaches for the next hold while the body stays put, then the climber pulls
  // up onto it in one quick, eased heave (the climb clip plays across both halves, see artFrame)
  stepUp(d) {
    const n = ++this.hi,
      p = this.hangAt(n),
      ms = d * 1000;
    this.mode = "climb";
    this.slide(p.x, p.y, d);
    this.play([
      [n % 2 ? "reachR" : "reachL", ms * 0.5],
      ["pull", ms * 0.5],
      ["hang", 1e9]
    ]);
    this.calm();
  }
  dyno(d) {
    const ms = d * 1000;
    this.hi += 2;
    const p = this.hangAt(this.hi);
    this.mode = "climb";
    this.slide(p.x, p.y, d * 0.6, d * 0.3);
    this.play([
      ["crouch", ms * 0.3],
      ["jump", ms * 0.6],
      ["pull", ms * 0.1],
      ["hang", 1e9]
    ]);
    this.calm();
  }
  stepDown(d) {
    if (this.hi - 2 < 0) return;
    const n = --this.hi,
      p = this.hangAt(n),
      ms = d * 1000;
    this.slide(p.x, p.y, d);
    this.play([
      ["pull", ms * 0.5],
      [n % 2 ? "reachL" : "reachR", ms * 0.5],
      ["hang", 1e9]
    ]);
    this.calm();
  }
  reachFrom(i, d) {
    const ms = d * 1000,
      first = this.mode === "fall" ? "pull" : "hop";
    this.mode = "climb";
    this.fall = null;
    this.hi = i;
    const p = this.hangAt(i);
    this.slide(p.x, p.y, d * 0.6, d * 0.4);
    this.play([
      [first, ms * 0.4],
      ["jump", ms * 0.6],
      ["hang", 1e9]
    ]);
    this.calm();
  }
  // over the edge and onto their feet. With the pull-up frames in, those play where the climber hangs (the body's
  // own point slides up meanwhile, for the rope and the camera); without them the body just slides up
  // (tip: the x of the ledge's outer edge, or null for the summit, where they just come up in front of them)
  topOut(x, y, d, tip) {
    const A = this.L.art;
    if (A && A.mantle && this.mode === "climb") {
      const M = A.mantleAt,
        P = climbAt(this.L, this.cy(), true),
        x0 = P.xw + M.off[0],
        y0 = P.y + M.off[1],
        n = MANTLE_N - 1;
      const xe = (tip != null ? tip + MANTLE_IN : x0 + M.foot[0] + 22) - M.foot[n];
      this.mt = { x0, y0, s0: y0 + M.sole[0], xe, se: y, t0: FX.time, d };
      x = xe + M.foot[n];
    } else this.mt = null;
    this.mantling = true;
    this.slide(x, y - LEG, d, 0, k => k * k * (3 - 2 * k));
    this.play([
      ["mantle", d * 600],
      ["hop", 1e9]
    ]);
  }
  // the other way: from standing on a ledge, back down over its edge to hang on the wall under it, the pull-up's
  // frames played backwards (with no pull-up frames, a short slide down to the hold)
  lowerOff(i, tip, d) {
    const A = this.L.art,
      p = this.hangAt(i);
    if (!(A && A.mantle)) return false;
    // (the pull-up's frames start from the still grip with the right hand high: lower to a hang with that grip)
    const hy = climbPhase(p.y, true).f === 5 ? p.y : p.y + CYC_H,
      M = A.mantleAt,
      P = climbAt(this.L, hy, true),
      x0 = P.xw + M.off[0],
      y0 = P.y + M.off[1],
      n = MANTLE_N - 1;
    const xe = (tip != null ? tip + MANTLE_IN : x0 + M.foot[0] + 22) - M.foot[n];
    this.mode = "climb";
    this.fall = null;
    this.hi = i;
    this.mantling = true;
    this.mt = { x0, y0, s0: y0 + M.sole[0], xe, se: this.N.y + LEG, t0: FX.time, d, rev: true };
    this.slide(p.x, hy, d, 0, k => k * k * (3 - 2 * k));
    this.play([
      ["mantle", d * 600],
      ["hang", 1e9]
    ]);
    return { hy, y: p.y, x: p.x };
  }
  // where a pull-up onto the ledge at tip ends, so a climb back down starts from the same spot
  lowerFrom(i, tip) {
    const A = this.L.art,
      p = this.hangAt(i);
    if (!(A && A.mantle)) return null;
    const hy = climbPhase(p.y, true).f === 5 ? p.y : p.y + CYC_H,
      M = A.mantleAt,
      P = climbAt(this.L, hy, true),
      n = MANTLE_N - 1;
    const x0 = P.xw + M.off[0];
    return (tip != null ? tip + MANTLE_IN : x0 + M.foot[0] + 22) - M.foot[n] + M.foot[n];
  }
  // (hard: off a fall, they land in a crouch and get up slowly)
  land(x, y, hard) {
    this.standAt(x, y);
    this.play(
      hard && this.L.art && this.L.art.stand
        ? [
            ["landed", LAND_MS],
            ["stand", 650],
            ["stand2", 650]
          ]
        : [
            ["hop", 160],
            ["stand", 650],
            ["stand2", 650]
          ],
      1
    );
  }
  // off the wall and down onto a ledge: the body eases across in a short hop, then stands
  dropTo(x, y, d) {
    this.mantling = false;
    this.mode = "stand";
    this.fall = null;
    this.gx = x;
    this.gy = y;
    this.slide(x, y - LEG, d);
    this.play(
      [
        ["hop", d * 1000 + 160],
        ["stand", 650],
        ["stand2", 650]
      ],
      1
    );
    this.calm();
  }
  // on a ledge: walk to x at a steady pace (facing the way they go; standing again on arrival), or kneel to work
  // facing dir; both return how long the walk takes in ms
  // (sitting down to wait, they get to their feet first: the walk starts once they're up, and the time returned
  // covers both)
  walkTo(x, speed = WALK) {
    this.walkFps = speed / WALK_STEP;
    const d = Math.abs(x - this.N.x) / speed;
    if (d < 0.05) {
      if (this.mode !== "walk") this.mode = "stand";
      return 0;
    }
    if (this.mode === "stand" && this.sit > 0.02) {
      this.noSit = true;
      this.pend = { x, speed };
      return (this.sit * SIT_UP + d) * 1000;
    }
    // (in the middle of a look up the wall or a drink, the arm comes back down first, quickly: the gesture goes up and
    // back the same way, so from the matching frame on the way down it plays on at GEST_FAST times its pace, then
    // they walk)
    if (this.mode === "stand" && this.gesturing()) {
      const c = this.clip;
      if (c.t < STAND_MS / 2) c.t = STAND_MS - c.t;
      this.gFast = GEST_FAST;
      this.pend = { x, speed };
      return ((STAND_MS - c.t) / GEST_FAST / 1000 + d) * 1000;
    }
    this.mode = "walk";
    this.dir = x > this.N.x ? 1 : -1;
    this.slide(x, this.N.y, d);
    this.gx = x;
    return d * 1000;
  }
  gesturing() {
    return !!(
      this.clip &&
      (this.pose === "slook" || this.pose === "sdrink") &&
      this.clip.i === 0 &&
      this.L.art &&
      this.L.art.stand
    );
  }
  // working on the ground at camp, facing dir: "work" hammers, "kneel" handles the fabric and poles, "raise" stands
  // and lifts (played once, then held overhead); the clip starts from its first frame
  work(dir, clip = "work") {
    this.mode = "work";
    this.mv = null;
    this.dir = dir;
    this.workClip = clip;
    this.workT0 = FX.time;
  }
  // off the wall: pushed out into the air (push, px/s away from the rock) with a little hop. With a rope anchor the
  // rope catches the climber len from it and they swing on it; with a floor instead they land on their feet there
  startFall(ax, ay, len, push = 40, floor = null) {
    this.mode = "fall";
    this.mv = null;
    this.fall = { ax, ay, len, caught: 0, floor, t0: FX.time };
    this.v.y = -28;
    this.v.x = -push;
    this.play(
      [
        ["fall1", 110],
        ["fall2", 110]
      ],
      0
    );
  }
  // the belayer on the ground is dragged a stumbling step toward the climber, then braces again
  yank() {
    if (this.mode !== "stand") return this.jolt(5);
    const k = this.dir,
      x0 = this.N.x;
    this.slide(x0 + 7 * k, this.N.y, 0.12);
    // (then, on the scene's own clock, they step back to where they stood)
    this.after = {
      t: FX.time + 0.26,
      fn: () => {
        if (this.mode === "stand" && !this.mv && Math.abs(this.N.x - x0 - 7 * k) < 2) this.slide(x0, this.N.y, 0.45);
      }
    };
    // (the first half of the stumble only: further on, the clip carries the body so far forward it would jump back)
    this.play(
      [
        ["yank1", 60],
        ["yank2", 80],
        ["yank3", 180],
        ["yank2", 140],
        ["yank1", 120],
        ["stand", 650],
        ["stand2", 650]
      ],
      5
    );
    this.calm();
  }
  // a jolt on the wall: the body is snapped down a few pixels and springs back (see draw)
  jolt(a = 6) {
    this.joltT = FX.time;
    this.joltA = a;
  }
  // where the hands are in the world this frame (for chalk puffs)
  pin() {
    const P0 = POSES[this.pose] || POSES.stand,
      hp = this.pelvis(),
      k = this.dir;
    this.h[0].x = hp.x + P0.hn[0] * k;
    this.h[0].y = hp.y + P0.hn[1];
    this.h[1].x = hp.x + P0.hf[0] * k;
    this.h[1].y = hp.y + P0.hf[1];
  }
}
// Rig's methods that live in their own files (rig-update.js, rig-draw.js), put on the prototype as the class's own would be
for (const f of [update, artFrame, blit, clipF, draw])
  Object.defineProperty(Rig.prototype, f.name, { value: f, writable: true, configurable: true });
