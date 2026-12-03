import { sfx } from "../audio/sfx.js";
import { FX, RM } from "./state.js";
import { R0, clamp, lerp, mk, smooth } from "./pixels.js";
import {
  ART_POSE,
  BLEND_S,
  CLIP_N,
  CYC_H,
  GEST_FAST,
  HANG_ART,
  LAND_MS,
  LAND_N,
  MANTLE_F,
  MANTLE_IN,
  MANTLE_N,
  MANTLE_P,
  REST_MS,
  REST_N,
  SIT_AFTER,
  SIT_DOWN,
  SIT_N,
  SIT_UP,
  SLUMP_MS,
  SLUMP_N,
  STAND_MS,
  STAND_N,
  TUMBLE_N,
  boxOf,
  climbAt,
  climbPhase,
  clipX,
  figOf,
  footKind,
  loaded,
  mantleK,
  tieOf
} from "./climber-art.js";
import { HANG, LEG, POSES, SPR, pixelSprite } from "./climber-pose.js";
import { pebbles, puff } from "./effects.js";
import { WALK, caught } from "./moves.js";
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
        x0 = P.x + M.off[0],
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
      x0 = P.x + M.off[0],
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
    const x0 = P.x + M.off[0];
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
  work(dir) {
    this.mode = "work";
    this.mv = null;
    this.dir = dir;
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
  update(dt) {
    if (this.after && FX.time >= this.after.t) {
      const f = this.after.fn;
      this.after = null;
      f();
    }
    const c = this.clip;
    if (c) {
      c.t += dt * 1000 * (this.gFast && this.gesturing() ? this.gFast : 1);
      while (c.t >= c.frames[c.i][1]) {
        c.t -= c.frames[c.i][1];
        if (c.i < c.frames.length - 1) c.i++;
        else if (c.loop >= 0) c.i = c.loop;
        else {
          c.t = 0;
          break;
        }
      }
      const np = c.frames[c.i][0];
      if (np !== this.pose) {
        if (
          (np === "pull" || np === "hang") &&
          this.mode === "climb" &&
          this.pose !== "chalk" &&
          this.pose !== "rest" &&
          this.pose !== "yes" &&
          !this.pose.startsWith("shake")
        )
          sfx("grab");
        if (np === "chalk" && this.mode === "climb") puff(this.h[0].x, this.h[0].y); // (a puff only when they chalk up)
        this.pose = np;
      }
    }
    if (this.mode === "fall") {
      const F = this.fall;
      this.v.y += 450 * dt;
      this.N.x += this.v.x * dt;
      this.N.y += this.v.y * dt;
      // a floor (the meadow or a camp ledge): land on it, feet first, with a thud and a puff of dust
      if (F.floor != null && this.N.y >= F.floor) {
        this.land(this.N.x, F.floor + LEG, true);
        this.dizzy = 1.4;
        FX.shake = Math.max(FX.shake, 0.5);
        sfx("thud");
        pebbles(this);
        return;
      }
      if (F.ax != null) {
        const dx = this.N.x - F.ax,
          dy = this.N.y - F.ay,
          d = Math.hypot(dx, dy);
        // (slack while they're still above the anchor: they fall freely until they pass it)
        // the rope comes taut: it stretches a few pixels as it takes the weight (a stiff spring along the rope, damped
        // so it gives back only a little), the fall stops, and the belayer feels it; past the stretch it holds hard
        if (d > F.len && dy >= 0) {
          const nx = dx / d,
            ny = dy / d,
            vr = this.v.x * nx + this.v.y * ny,
            x = d - F.len;
          if (!F.caught && vr > 0) {
            F.caught = 1;
            F.tc = FX.time;
            caught(this, vr);
          }
          const a = 900 * x + (vr > 0 ? 26 : 12) * vr;
          this.v.x -= nx * a * dt;
          this.v.y -= ny * a * dt;
          if (x > 8) {
            this.N.x = F.ax + nx * (F.len + 8);
            this.N.y = F.ay + ny * (F.len + 8);
            if (vr > 0) {
              this.v.x -= nx * vr;
              this.v.y -= ny * vr;
            }
          }
        }
      }
      // (swinging back in, the rock stops them: a soft bump off it)
      if (F.wall != null && this.N.x > F.wall) {
        this.N.x = F.wall;
        if (this.v.x > 0) this.v.x *= -0.2;
      }
      const dm = Math.pow(0.5, dt);
      this.v.x *= dm;
      this.v.y *= dm;
    } else if (this.mv) {
      const m = this.mv;
      if (m.wait > 0) m.wait -= dt;
      else {
        m.t += dt;
        const k = Math.min(1, m.t / m.d),
          e = m.ease ? m.ease(k) : k;
        this.N.x = lerp(m.x0, m.x1, e);
        this.N.y = lerp(m.y0, m.y1, e);
        if (k >= 1) {
          this.mv = null;
          this.mvEnd = FX.time;
        }
      }
    }
    // (a walk ends a moment after the last step: a walk on at once, such as round a partner, then never shows a
    // standing frame in between)
    if (this.mode === "walk" && !this.mv && !this.pend && FX.time - (this.mvEnd ?? -9) > 0.08) {
      this.mode = "stand";
      this.stoodAt = FX.time;
      this.noSit = false;
      this.standLoop();
    }
    // (the clips' sounds, in the game only: a footstep as each foot lands, a boot finding the rock on the wall, the
    // mallet coming down on a tent peg)
    if (FX.mode === "game" && !this.hidden) {
      const t = FX.time;
      let f = -1,
        k = "";
      if (this.mode === "walk") {
        f = Math.floor(t * 13 + this.ph) % CLIP_N.walk;
        k = f === 0 || f === 3 ? "step" : "";
      } else if (this.mode === "climb" && !this.mantling) {
        f = climbPhase(this.cy(), this.isStill()).f;
        k = f % 6 === 3 ? "scuff" : f % 6 === 1 ? "grab" : "";
      } else if (this.mode === "work") {
        f = Math.floor(t * 7 + this.ph) % CLIP_N.work;
        k = f === 3 ? "hammer" : "";
      }
      if (f !== this.sndF) {
        this.sndF = f;
        if (k) sfx(k);
      }
    }
    if (this.dizzy > 0) this.dizzy -= dt;
    if (this.mode === "stand") {
      if (this.cheer > 0) {
        this.cheer -= dt;
        if (!(this.clip && this.clip.joy)) {
          this.play(
            [
              ["cheer1", 170],
              ["cheer2", 170]
            ],
            0
          );
          this.clip.joy = 1;
        }
        if (this.cheer <= 0) this.standLoop();
      } else if (this.clip && this.clip.joy) this.standLoop();
    }
    if (
      !this.mv &&
      !this.pend &&
      (this.mode === "climb" || this.mode === "stand") &&
      this.cheer <= 0 &&
      FX.time > this.idleAt &&
      !RM.matches
    ) {
      this.calm();
      if (this.mode === "climb")
        this.play(
          this.L.art && this.L.art.rest && climbPhase(this.cy(), true).f === 5
            ? [
                ["rest", REST_MS],
                ["hang", 1e9]
              ]
            : Math.random() < 0.5
              ? [
                  ["chalk", 900],
                  ["hang", 1e9]
                ]
              : [
                  ["shake1", 110],
                  ["shake2", 110],
                  ["shake1", 110],
                  ["shake2", 110],
                  ["shake1", 110],
                  ["shake2", 110],
                  ["hang", 1e9]
                ]
        );
      // (on their feet with nothing to do, they look up the wall or take a drink; while belaying they just glance up)
      else if (this.sit > 0);
      else if (this.pose === "stand" || this.pose === "stand2") {
        const o = FX.A && (this === FX.A.me ? FX.A.mate : FX.A.me),
          busy = !this.L.art || !this.L.art.stand || (o && (o.mode === "climb" || o.mode === "fall"));
        this.play(
          busy
            ? [
                ["look", 1600],
                ["stand", 650],
                ["stand2", 650]
              ]
            : [
                [Math.random() < 0.5 ? "slook" : "sdrink", STAND_MS],
                ["stand", 650],
                ["stand2", 650]
              ],
          1
        );
      }
    }
    // on the wall they face it; on a ledge they face their partner
    const other = FX.A && (this === FX.A.me ? FX.A.mate : FX.A.me);
    // up on a ledge with the partner still well down the wall: after a moment they sit down to wait, and get to
    // their feet again as the partner comes up to the ledge
    {
      const want =
        this.mode === "stand" &&
        !this.noSit &&
        !this.mv &&
        this.cheer <= 0 &&
        !(this.dizzy > 0) &&
        this.L.art &&
        this.L.art.sit &&
        !RM.matches &&
        other &&
        other !== this &&
        other.mode === "climb" &&
        other.N.y > this.N.y + 96;
      this.sitHold = want ? (this.sitHold || 0) + dt : 0;
      this.sit =
        this.mode !== "stand"
          ? 0
          : clamp((this.sit || 0) + (this.sitHold > SIT_AFTER ? dt / SIT_DOWN : -dt / SIT_UP), 0, 1);
      if (this.pend && this.sit <= 0 && !this.gesturing()) {
        const p = this.pend;
        this.pend = null;
        this.gFast = 0;
        this.walkTo(p.x, p.speed);
      }
    }
    // two on the same stretch of wall pass each other side by side on the face: the second, drawn first, is the one
    // further back, so it takes a little of the rock's shade while they overlap (never pushed off into the air)
    const back =
      other &&
      this === FX.A.mate &&
      this.mode === "climb" &&
      (other.mode === "climb" || other.mode === "fall") &&
      Math.abs(other.N.y - this.N.y) < 80
        ? 1
        : 0;
    this.behind = (this.behind || 0) + (back - (this.behind || 0)) * (1 - Math.exp(-dt * 6));
    if (this.mode === "climb") this.dir = 1;
    // (standing, they turn to their partner, but only once they've stood a moment: someone who has just landed or just
    // stopped, and is about to walk on, never flips round for a few frames and back)
    else if (
      this.mode === "stand" &&
      !this.mv &&
      FX.time - (this.mvEnd ?? -9) > 0.6 &&
      FX.time - (this.stoodAt ?? -9) > 0.6 &&
      other &&
      other !== this &&
      Math.abs(other.N.x - this.N.x) > 4
    )
      this.dir = other.N.x > this.N.x ? 1 : -1;
    this.pin();
  }
  // the PixelLab frame for this pose: climbing poses pick a frame of the climb clip, a fall flails through its
  // arms-up frames, standing breathes through the idle clip and cheering plays the cheer clip, both by the clock
  // On the wall the climb clip plays in step with the body: each move up runs half the cycle (one hand reaching,
  // pulling and the feet stepping up) while the body slides to the next hold, and the next move runs the other half
  // with the other hand, so a run of moves loops the whole clip smoothly. Hanging still holds the frame the last
  // move ended on (a shake-out flicks to the next one); a fall flails through the arms-up frames.
  artFrame(t) {
    // jolted on the wall (the rope jerked): snapped back off the rock, arms out, for a moment before grabbing on again
    // (while a move off a ledge or a fall waits to start, the body keeps the frame it had, so it never dips first)
    if (this.mode === "climb") {
      const n = CLIP_N.climb,
        still = this.isStill();
      this.cycSync(still);
      const f = climbPhase(this.cy(), still).f;
      // (a shake-out or a fist pump, from the still grip, played through once)
      if (
        (this.pose === "rest" || this.pose === "yes") &&
        this.clip &&
        this.L.art[this.pose] &&
        still &&
        f === 5 &&
        this.clip.t < REST_MS
      )
        return [
          "climb",
          (this.pose === "yes" ? n + REST_N : n) + Math.min(REST_N - 1, Math.floor((this.clip.t / REST_MS) * REST_N))
        ];
      return ["climb", f];
    }
    // a fall: tipping back off the wall (two frames), then flailing on a loop; once the rope has caught them, they
    // hang back in the harness
    if (this.mode === "fall") {
      const F = this.fall,
        ft = FX.time - (F ? F.t0 : 0);
      if (F && F.caught)
        return this.L.art.dangle
          ? ["fall", CLIP_N.fall + (Math.floor((FX.time - (F.tc || 0)) * 7) % REST_N)]
          : HANG_ART;
      return [
        "fall",
        ft < 0.1
          ? 1
          : ft < 0.2
            ? 2
            : this.L.art.tumble
              ? CLIP_N.fall + REST_N + (Math.floor((ft - 0.2) * 10) % TUMBLE_N)
              : 3 + (Math.floor((ft - 0.2) * 11) % 3)
      ];
    }
    // sitting down to wait, seated (shifting a little now and then), or getting back up
    if (this.mode === "stand" && this.sit > 0 && this.L.art.sit) {
      const b = CLIP_N.idle + 2 * STAND_N + LAND_N;
      return [
        "idle",
        b +
          (this.sit >= 1
            ? Math.floor(t * 0.9 + this.ph) % 5 === 0
              ? SIT_N - 2
              : SIT_N - 1
            : Math.floor(this.sit * (SIT_N - 1)))
      ];
    }
    // on the ground or a ledge with the partner climbing above: braced, paying out the rope
    if (
      this.mode === "stand" &&
      (this.pose === "stand" || this.pose === "stand2" || this.pose === "look") &&
      this.cheer <= 0
    ) {
      const o = FX.A && (this === FX.A.me ? FX.A.mate : FX.A.me);
      if (o && (o.mode === "climb" || o.mode === "fall") && o.N.y < this.N.y - 30)
        return ["belay", Math.floor(t * 5 + this.ph) % CLIP_N.belay];
    }
    if (this.mode === "walk") return ["walk", Math.floor(t * 13 + this.ph) % CLIP_N.walk];
    if (this.mode === "work") return ["work", Math.floor(t * 7 + this.ph) % CLIP_N.work];
    // a quiet moment on their feet (a look up the wall, a drink), or getting up after landing hard
    if (this.clip && this.L.art.stand) {
      const at = n => Math.min(n - 1, Math.floor((this.clip.t / (this.pose === "landed" ? LAND_MS : STAND_MS)) * n));
      if (this.pose === "slook") return ["idle", CLIP_N.idle + at(STAND_N)];
      if (this.pose === "sdrink") return ["idle", CLIP_N.idle + STAND_N + at(STAND_N)];
      if (this.pose === "landed") return ["idle", CLIP_N.idle + 2 * STAND_N + at(LAND_N)];
      if (this.pose === "slump" && this.L.art.slump)
        return [
          "idle",
          CLIP_N.idle +
            2 * STAND_N +
            LAND_N +
            SIT_N +
            Math.min(SLUMP_N - 1, Math.floor((this.clip.t / SLUMP_MS) * SLUMP_N))
        ];
    }
    const m = ART_POSE[this.pose];
    if (m) return m;
    if (this.pose.startsWith("cheer")) return ["cheer", Math.floor(t * 12 + this.ph) % CLIP_N.cheer];
    return ["idle", Math.floor(t * 4 + this.ph) % CLIP_N.idle];
  }
  // the sprite is placed by a different point on the wall (where the climb puts the frame), in a fall and on a ledge
  // (the feet), and its clips are drawn on canvases of different sizes with the figure in different places on them,
  // so switching from one placement to another can move the figure even though nothing moved in the world. The gap
  // is measured on the figure itself, never on the canvas: standing clips keep the boots where they were, and any
  // other change keeps the body's middle (the centre of its pixels) where it was; what's left eases out over a moment
  blit(g, img, px, py, kind, ox, oy) {
    const wx = px - ox,
      wy = py - oy,
      L = this.lastDraw,
      a = figOf(img),
      feet = footKind(kind);
    const cur = { kind, feet, cx: wx + a.cx, cy: wy + a.cy, fx: wx + a.fx, fy: wy + a.fy };
    if (L && L.kind !== kind) {
      const both = L.feet && feet,
        dx = both ? L.fx - cur.fx : L.cx - cur.cx,
        dy = both ? L.fy - cur.fy : L.cy - cur.cy;
      // (a gap under a pixel and a half is just the pose; and a cut, far bigger, is not eased at all)
      this.blend =
        Math.abs(dx) + Math.abs(dy) >= 1.5 && Math.abs(dx) + Math.abs(dy) < 140 ? { dx, dy, t0: FX.time } : null;
    }
    let ex = 0,
      ey = 0;
    const B = this.blend;
    if (B) {
      const k = (FX.time - B.t0) / BLEND_S;
      if (k >= 1) this.blend = null;
      else {
        const s = 1 - smooth(k);
        ex = R0(B.dx * s);
        ey = R0(B.dy * s);
      }
    }
    for (const q of ["cx", "fx"]) cur[q] += ex;
    for (const q of ["cy", "fy"]) cur[q] += ey;
    this.lastDraw = cur;
    this.at = [px + ex, py + ey];
    if (FX.dry) return;
    // (one further back on the face: the sprite in a little of the rock's shade)
    const k = this.behind || 0;
    if (k > 0.02) {
      const [c, cg] =
        FX.shadeC && FX.shadeC[0].width >= img.width && FX.shadeC[0].height >= img.height
          ? FX.shadeC
          : (FX.shadeC = mk(img.width, img.height));
      cg.globalCompositeOperation = "copy";
      cg.drawImage(img, 0, 0);
      cg.globalCompositeOperation = "source-atop";
      cg.fillStyle = `rgba(24,20,30,${(0.32 * k).toFixed(3)})`;
      cg.fillRect(0, 0, img.width, img.height);
      g.drawImage(c, 0, 0, img.width, img.height, px + ex, py + ey, img.width, img.height);
    } else g.drawImage(img, px + ex, py + ey);
  }
  draw(g, t, ox, oy) {
    if (this.hidden) return; // asleep in the tent
    // a jolt (the rope jerked) snaps the body down and lets it spring back over a third of a second
    // (and pulls it out from the wall a little, the way the rope tugs)
    const jt = FX.time - (this.joltT ?? -9),
      jd = jt < 0.35 ? this.joltA * Math.exp(-jt * 9) : 0,
      jo = R0(jd * Math.cos(jt * 28)),
      jx = -R0(jd * 0.7);
    const x = R0(this.N.x) + ox + jx,
      y = R0(this.N.y + (FX.sub || 0)) + oy + jo,
      A = this.L.art;
    if (this.mt && this.mantling && A && A.mantle) {
      const M = this.mt,
        S = A.mantleAt,
        k0 = mantleK(clamp((FX.time - M.t0) / M.d, 0, 0.999)),
        k = M.rev ? 0.999 - k0 : k0,
        fi = k * MANTLE_N,
        i = Math.floor(fi),
        u = fi - i,
        j = Math.min(MANTLE_N - 1, i + 1),
        PF_ = lerp(MANTLE_F[i], MANTLE_F[j], u),
        PP_ = lerp(MANTLE_P[i], MANTLE_P[j], u),
        SO = lerp(S.sole[i], S.sole[j], u);
      // (a boot already stepping onto the ledge stands on its surface, never above it: step is the forward boot's sole)
      // (the body's path is continuous: between two frames it moves on toward the next frame's place, so each new pose
      // lands where the body already is rather than all the movement happening in one jump at the frame change)
      let X = R0(lerp(M.x0, M.xe, PF_)),
        Y = Math.max(R0(lerp(M.s0, M.se, PP_) - SO), M.se - S.step[i]);
      // (the first pull-up frame sits a few pixels from where the climbing frame left the body: that gap eases out
      // over a moment, as it does between any two clips, instead of snapping)
      {
        const a = figOf(A.mantle[i]),
          L = this.lastDraw;
        if (L && L.kind !== "mantle") {
          const dx = L.cx - (X + a.cx),
            dy = L.cy - (Y + a.cy);
          this.mBlend =
            Math.abs(dx) + Math.abs(dy) >= 1.5 && Math.abs(dx) + Math.abs(dy) < 60 ? { dx, dy, t0: FX.time } : null;
        }
        const B = this.mBlend;
        if (B) {
          const k = (FX.time - B.t0) / BLEND_S;
          if (k >= 1) this.mBlend = null;
          else {
            const e = 1 - smooth(k);
            X += R0(B.dx * e);
            Y += R0(B.dy * e);
          }
        }
        // (handed on as the standing figure the next draw puts at the feet, so it joins up without a jump)
        this.lastDraw = { kind: "mantle", feet: true, cx: X + a.cx, cy: Y + a.cy, fx: X + a.fx, fy: Y + a.fy };
      }
      if (!FX.dry) g.drawImage(A.mantle[i], X + ox, Y + oy);
      const tp = tieOf(A.who, "mantle", i);
      this.lastArt = ["idle", 0];
      this.tieW = { x: X + tp[0], y: Y + tp[1] };
      return;
    }
    if (A && A.ready) {
      const [k, i] = (this.lastArt = this.artFrame(t)),
        fr = A.clips[k],
        b = boxOf(fr[0]),
        W = fr[0].width,
        flip = this.dir < 0,
        key = `${A.who}|${k}|${i}|${flip}`; // (by character too: a climber who changes character never shows an old frame)
      let img = this.cache.get(key);
      if (!img) {
        if (flip) {
          const [c, cg] = mk(W, fr[i].height);
          cg.translate(W, 0);
          cg.scale(-1, 1);
          cg.drawImage(fr[i], 0, 0);
          img = c;
        } else img = fr[i];
        if (loaded(fr[i])) this.cache.set(key, img);
      }
      // on the wall the clip's raised hand and its wall-side edge sit on the hold; on a ledge the feet stand
      // LEG below the hips, the body centred on them (each clip anchored by its first frame, so it moves within it)
      // (on the wall the boots, not the reaching hand, set where the body sits: the toes go a few pixels into the
      // rock at their own height, so the climber hugs the face; a falling climber keeps the hand anchor)
      // (but out on the overhang under a camp ledge the rock at the boots lies well in from the hands, so there the
      // hands set it, as they do for the rope and the holds)
      // (on the wall: in steps with the frames, and far enough right that the reaching hand and the toes sit a
      // few pixels into the rock, so the climber is on the face, not beside it)
      // (on the wall: where the climb puts this frame, see climbAt; the rest and fist-pump frames, made from the still
      // grip, sit where it does)
      if (k === "climb" && this.mode === "climb" && !this.mantling) {
        const P = climbAt(this.L, this.cy(), this.isStill());
        this.blit(g, img, P.x + ox + jx, P.y + R0(FX.sub || 0) + oy + jo, "wall", ox, oy);
      } else if (k === "climb") {
        const P = climbAt(this.L, this.cy(), true);
        this.blit(g, img, P.x + ox, P.y + oy, "wall", ox, oy);
      } else {
        const cx = clipX(A, k);
        this.blit(g, img, x - R0(flip ? W - 1 - cx : cx), y + LEG - b.y1, "feet:" + k + (flip ? "<" : ">"), ox, oy);
      }
      // (the harness: the front of the belt as drawn on this very frame, mirrored with it)
      {
        const tp = tieOf(A.who, k, i);
        this.tieW = { x: this.at[0] - ox + (flip ? W - 1 - tp[0] : tp[0]), y: this.at[1] - oy + tp[1] };
      }
    } else {
      this.tieW = null;
      const P0 = POSES[this.pose] || POSES.stand,
        blink = !P0.eff && !P0.oh && (t + this.ph * 1.7) % 3.9 < 0.13,
        flap = Math.floor(t * 4 + this.ph) % 2,
        gear = this.gear | 0;
      const key = `${this.pose}|${gear}|${blink ? 1 : 0}|${flap}|${this.dir}`;
      let img = this.cache.get(key);
      if (!img) {
        const s = pixelSprite(this.L, this.pose, { gear, blink, flap });
        if (this.dir < 0) {
          const [c, cg] = mk(s.width, s.height);
          cg.translate(s.width, 0);
          cg.scale(-1, 1);
          cg.drawImage(s, 0, 0);
          img = c;
        } else img = s;
        this.cache.set(key, img);
      }
      if (!FX.dry) g.drawImage(img, x - (this.dir < 0 ? SPR.W - SPR.hx : SPR.hx), y - SPR.hy);
    }
    if (FX.dry) return;
  }
}
