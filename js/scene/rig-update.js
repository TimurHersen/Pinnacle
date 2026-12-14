import { FX, RM } from "./state.js";
import { sfx } from "../audio/sfx.js";
import { grit, pebbles, puff } from "./effects.js";
import { LEG } from "./climber-pose.js";
import { WALK_FPS, caught } from "./moves.js";
import { clamp, lerp } from "./pixels.js";
import { CLIP_N, REST_MS, SIT_AFTER, SIT_DOWN, SIT_UP, STAND_MS, climbGrip, climbPhase } from "./climber-art.js";
/* Rig.update: a climber's physics each frame (`this` is the rig; js/scene/rig.js puts it on the class): the move
   in progress, the rope's pull, falls, settling, and the hands and feet finding their holds */
// (a climber's own sounds come from their side: the one on the left a little left of centre, the other right)
const panOf = r => {
  const o = r === FX.A.me ? FX.A.mate : FX.A.me,
    d = r.N.x - (o ? o.N.x : r.N.x);
  return Math.max(-0.35, Math.min(0.35, d / 60));
};
export function update(dt) {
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
      f = this.clipF("walk", this.walkFps || WALK_FPS, CLIP_N.walk, t);
      k = f === 0 || f === 3 ? "step" : "";
    } else if (this.mode === "climb" && !this.mantling) {
      // (the cycle is lined up with the hold before its phase is read, as the drawing does, so the first sound of a
      // move comes on its first frame and not off a stale phase)
      const still = this.isStill();
      this.cycSync(still);
      f = climbPhase(this.cy(), still).f;
      k = f % 6 === 3 ? "scuff" : f % 6 === 1 ? "grab" : "";
    } else if (this.mode === "work" && (this.workClip || "work") === "work") {
      f = this.clipF("work", 7, CLIP_N.work, t);
      k = f === 3 ? "hammer" : "";
    }
    if (f !== this.sndF) {
      this.sndF = f;
      if (k) sfx(k, { pan: panOf(this) });
      // (now and then a little grit falls where the hand or the boot met the rock)
      if ((k === "grab" && Math.random() < 0.35) || (k === "scuff" && Math.random() < 0.25)) {
        const p = climbGrip(this.L, this.cy(), false);
        if (p) grit(...p[k === "grab" ? 0 : 1]);
      }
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
