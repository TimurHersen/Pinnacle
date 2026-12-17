import {
  ART_POSE,
  BLEND_S,
  CLIP_N,
  HANG_ART,
  LAND_MS,
  LAND_N,
  MANTLE_F,
  MANTLE_N,
  MANTLE_P,
  REST_MS,
  REST_N,
  SIT_N,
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
import { FX } from "./state.js";
import { WALK_FPS } from "./moves.js";
import { artAt, baseOf, climbX, stepsOf, useOf } from "./inbetween.js";
import { dressed, mirrorFig, wearOf } from "./dress.js";
import { ashFrame, drawAsh } from "./ash.js";
import { R0, clamp, lerp, mk, smooth } from "./pixels.js";
import { LEG, POSES, SPR, pixelSprite } from "./climber-pose.js";
/* Rig's drawing (`this` is the rig; js/scene/rig.js puts these on the class): which frame of the art to show
   (artFrame), copying it to the canvas (blit), and draw */
// the PixelLab frame for this pose: climbing poses pick a frame of the climb clip, a fall flails through its
// arms-up frames, standing breathes through the idle clip and cheering plays the cheer clip, both by the clock
// On the wall the climb clip plays in step with the body: each move up runs half the cycle (one hand reaching,
// pulling and the feet stepping up) while the body slides to the next hold, and the next move runs the other half
// with the other hand, so a run of moves loops the whole clip smoothly. Hanging still holds the frame the last
// move ended on (a shake-out flicks to the next one); a fall flails through the arms-up frames.
// a looping clip's frame counted from the moment the clip began (the animation standard, ANIMATION_BIBLE.md: an
// action starts on its first frame, never part-way through a cycle picked by the clock); the same count serves the
// drawing and the clip's sounds (rig-update.js), so a footstep falls on the frame its foot lands
export function clipF(key, fps, n, t) {
  if (this.clipK !== key) {
    this.clipK = key;
    this.clipT0 = t;
  }
  return Math.floor((t - this.clipT0) * fps) % n;
}
export function artFrame(t) {
  // jolted on the wall (the rope jerked): snapped back off the rock, arms out, for a moment before grabbing on again
  // (while a move off a ledge or a fall waits to start, the body keeps the frame it had, so it never dips first)
  if (this.mode === "climb") {
    const n = CLIP_N.climb,
      still = this.isStill();
    this.cycSync(still);
    // (the jolt itself: the fall clip's first frame, tipped back off the rock with the arms out, held while the body
    // snaps down and springs back; the blend eases it onto the grip after. Played as the climb clip it ran the reach
    // backwards, which read as a glitch. Its strength is unchanged: see the worklog's decisions)
    if (this.joltT != null && FX.time - this.joltT < 0.3 && this.L.art?.clips?.fall) return ["fall", 1];
    // (carried mostly sideways across the rock, the reach back to a face further along after a fall: the climbing
    // frames follow height and would freeze, so they hang on the rope and swing across in the dangle frames,
    // ANIMATION_BIBLE.md §4 "On the wall")
    const m = this.mv;
    if (m && !this.mantling && this.L.art?.dangle) {
      const dx = m.x1 - m.x0,
        dy = m.y1 - m.y0;
      if (Math.abs(dx) > 24 && Math.abs(dx) > 2 * Math.abs(dy))
        return ["fall", CLIP_N.fall + (Math.floor(FX.time * 7) % REST_N)];
    }
    const cm = useOf(this.L.art, "climb"),
      P = climbPhase(this.cy(), still, cm),
      f = P.f;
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
    // (between two frames of the cycle: the in-between pose drawn for that stretch, js/scene/inbetween.js)
    return P.s ? ["climbx", climbX(cm, f, P.s)] : ["climb", f];
  }
  // a fall: tipping back off the wall (two frames), then flailing on a loop; once the rope has caught them, they
  // hang back in the harness
  if (this.mode === "fall") {
    const F = this.fall,
      ft = FX.time - (F ? F.t0 : 0);
    if (F && F.caught)
      return this.L.art.dangle ? ["fall", CLIP_N.fall + (Math.floor((FX.time - (F.tc || 0)) * 7) % REST_N)] : HANG_ART;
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
      return ["belay", this.clipF("belay", 5, CLIP_N.belay, t)];
  }
  if (this.mode === "walk") {
    // (with its in-betweens the walk plays twice the poses at twice the rate: the same pace, the boots still planted)
    const A = this.L.art,
      k = stepsOf(A, "walk") / CLIP_N.walk;
    return artAt(A, "walk", this.clipF("walk", (this.walkFps || WALK_FPS) * k, stepsOf(A, "walk"), t));
  }
  if (this.mode === "work") {
    const k = this.workClip || "work",
      e = t - (this.workT0 ?? t);
    if (k === "raise") return ["raise", Math.min(CLIP_N.raise - 1, Math.floor(e * 7))];
    if (k === "kneel") return ["kneel", Math.floor(e * 5) % CLIP_N.kneel];
    return ["work", this.clipF("work", 7, CLIP_N.work, t)];
  }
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
  if (this.pose.startsWith("cheer")) {
    const A = this.L.art,
      k = stepsOf(A, "cheer") / CLIP_N.cheer;
    return artAt(A, "cheer", this.clipF("cheer", 12 * k, stepsOf(A, "cheer"), t));
  }
  // (the breath: on the shared clock with this climber's own phase, so the two never breathe in step)
  {
    const A = this.L.art,
      k = stepsOf(A, "idle") / CLIP_N.idle;
    return artAt(A, "idle", Math.floor((t * 4 + this.ph) * k));
  }
}
// the sprite is placed by a different point on the wall (where the climb puts the frame), in a fall and on a ledge
// (the feet), and its clips are drawn on canvases of different sizes with the figure in different places on them,
// so switching from one placement to another can move the figure even though nothing moved in the world. The gap
// is measured on the figure itself, never on the canvas: standing clips keep the boots where they were, and any
// other change keeps the body's middle (the centre of its pixels) where it was; what's left eases out over a moment
export function blit(g, img, px, py, kind, ox, oy) {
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
  // (the head, as the top two fifths of the figure: the wall's front plants keep off it, js/scene/rugged-front.js)
  const b = boxOf(img);
  cur.head = [wx + ex + b.x0, wy + ey + b.y0, wx + ex + b.x1, wy + ey + b.y0 + (b.y1 - b.y0) * 0.4];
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
export function draw(g, t, ox, oy) {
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
      SO = lerp(S.sole[i], S.sole[j], u),
      // (the pull-up's in-between poses, when this climber has them: a quarter, half and three quarters of the way
      // from frame i to the next, js/scene/inbetween.js)
      xs = A.inb && A.inb.mantle && i < MANTLE_N - 1 ? Math.floor(u * 4) : 0,
      im = xs ? A.clips.mantlex[i * 3 + xs - 1] : A.mantle[i];
    // (a boot already stepping onto the ledge stands on its surface, never above it: step is the forward boot's sole)
    // (the body's path is continuous: between two frames it moves on toward the next frame's place, so each new pose
    // lands where the body already is rather than all the movement happening in one jump at the frame change)
    let X = R0(lerp(M.x0, M.xe, PF_)),
      Y = Math.max(R0(lerp(M.s0, M.se, PP_) - SO), M.se - S.step[i]);
    // (the first pull-up frame sits a few pixels from where the climbing frame left the body: that gap eases out
    // over a moment, as it does between any two clips, instead of snapping)
    {
      const a = figOf(im),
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
    if (!FX.dry) {
      g.drawImage(dressed(im, this.L) || im, X + ox, Y + oy);
      drawAsh(g, im, X + ox, Y + oy, false, t, this.ph); // (Ember's cat and her loose thread: js/scene/ash.js)
    }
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
      // (by character and clothes too: a climber who changes either never shows an old frame)
      key = `${A.who}|${k}|${i}|${flip}|${wearOf(this.L).join()}`;
    let img = this.cache.get(key);
    if (!img) {
      // (the frame with the clothes worn on it: js/scene/dress.js; bare, and not kept, while they load)
      const dr = dressed(fr[i], this.L),
        src = dr || fr[i];
      if (flip) {
        const [c, cg] = mk(W, fr[i].height);
        cg.translate(W, 0);
        cg.scale(-1, 1);
        cg.drawImage(src, 0, 0);
        if (src !== fr[i]) mirrorFig(c, src);
        img = c;
      } else img = src;
      if (dr && loaded(fr[i])) this.cache.set(key, img);
    }
    // (Ember's cat swiping at the strand: the frame with her reaching pose in, js/scene/ash.js)
    if (!FX.dry) img = ashFrame(fr[i], () => dressed(fr[i], this.L) || fr[i], flip, t, this.ph) || img;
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
    if ((k === "climb" || k === "climbx") && this.mode === "climb" && !this.mantling) {
      const P = climbAt(this.L, this.cy(), this.isStill()),
        // (gathering for the next move while the holds are tested: 2 px down into the grip, eased in; the move springs
        // off it, and with no move to make they ease back up)
        ga = this.gatherT != null && this.isStill() ? FX.time - this.gatherT : null,
        gk = ga == null ? 0 : ga < 1.6 ? smooth(clamp(ga / 0.6, 0, 1)) : 1 - smooth(clamp((ga - 1.6) / 0.4, 0, 1)),
        gy = R0(2 * gk);
      if (this.gatherT != null && (!this.isStill() || ga > 2)) this.gatherT = null;
      this.blit(g, img, P.x + ox + jx, P.y + R0(FX.sub || 0) + oy + jo + gy, "wall", ox, oy);
    } else if (k === "climb" || k === "climbx") {
      const P = climbAt(this.L, this.cy(), true);
      this.blit(g, img, P.x + ox, P.y + oy, "wall", ox, oy);
    } else {
      // (an in-between stands where its clip stands: the clip's own anchor and first frame, the same placement kind,
      // so moving between a frame and its in-between never sets off the blend)
      const kb = baseOf(k),
        cx = clipX(A, kb),
        bb = kb === k ? b : boxOf(A.clips[kb][0]);
      this.blit(g, img, x - R0(flip ? W - 1 - cx : cx), y + LEG - bb.y1, "feet:" + kb + (flip ? "<" : ">"), ox, oy);
    }
    if (!FX.dry) drawAsh(g, fr[i], this.at[0], this.at[1], flip, t, this.ph); // (Ember's cat and her loose thread)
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
