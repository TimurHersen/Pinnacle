import { FX, RM, TOPY } from "./state.js";
import { R0, clamp } from "./pixels.js";
import { FACE, campDX, stageAt } from "./cliff.js";
import { LEG } from "./climber-pose.js";
import { ledgeL } from "./camp-art.js";
import { damp, sceneArea } from "./loop.js";
import { DIR } from "./director.js";
/* The camera frames both climbers together, centred on the pair. When they don't fit in the open part of the screen
   it zooms out, a crisp step at a time (see setZoom), and zooms back in once they've been comfortably close for a
   moment with nothing moving. If even the furthest step can't hold both (small, low-density phones on the tallest
   pitches), it keeps the player's own climber in view and a tag at the screen's edge points to the partner. Only the
   big screen, which follows nobody in particular, still splits in two (player one left, player two right). */
export const SPLIT_OUT = 0.6,
  MARGIN_X = 34,
  HEAD = 58,
  FEET = 48,
  ZOOM_IN = 1.2,
  ZOOM_EASE = 0.55;
/* Zooming out instead of splitting: when the pair doesn't fit, the camera steps out to the next smaller crisp scale
   (FX.zoom steps, applied in the scene's fit) until they do, and only splits if they still don't at the furthest step
   (small, low-density screens). It steps back in once they have been comfortably close for a moment. The canvas is
   redrawn at the new scale at once; the camera's screen-side numbers are rescaled so the pair stays where it is on
   the screen, and a CSS scale eases from the old size to the new one, so the change reads as a smooth zoom. */
function zoomPx(s) {
  const k = Math.round(FX.pxBase * FX.dpr),
    kmin = Math.round(FX.pxBase * FX.dpr) - FX.zoomMax;
  return Math.max(kmin, k - s) / FX.dpr;
}
// the fastest the view is carried along to keep both climbers in it, px a second (a fall is about 450 at most)
const CARRY = 1100;
function setZoom(s, pairX) {
  const p0 = FX.px;
  FX.zoom = s;
  FX.fit();
  const p1 = FX.px;
  if (p1 === p0) return false;
  const r = p0 / p1;
  const re = (cam, ox) => {
    if (cam) {
      cam.my *= r;
      cam.mv = 0;
    }
    return ox == null ? ox : (pairX + ox) * r - pairX;
  };
  FX.oxF = re(FX.cam, FX.oxF);
  FX.oxV = 0;
  FX.ox = R0(FX.oxF);
  if (FX.aS) {
    FX.aS.y *= r;
    FX.aS.h *= r;
  }
  if (FX.split && FX.split.panes)
    for (const P of FX.split.panes) {
      P.cam.my *= r;
      P.cam.mv = 0;
      P.oxF = (P.r.N.x + P.oxF) * r - P.r.N.x;
      P.oxV = 0;
    }
  const cv = FX.cv;
  if (cv && !RM.matches && FX.cam) {
    const ox = (pairX + FX.oxF) * p1,
      oy = FX.cam.my * p1;
    cv.style.transition = "none";
    cv.style.transformOrigin = `${Math.round(ox)}px ${Math.round(oy)}px`;
    cv.style.transform = `scale(${r})`;
    void cv.offsetWidth;
    cv.style.transition = `transform ${ZOOM_EASE}s cubic-bezier(.3,.7,.3,1)`;
    cv.style.transform = "";
  }
  return true;
}
export function updateCam(dt) {
  const me = FX.A.me,
    mt = FX.A.mate,
    now = performance.now(),
    cam0 = FX.cam ? { ...FX.cam } : null,
    ox0 = FX.oxF;
  // (measured again at once when a result folds or opens, so the view starts to use the new room straight away)
  const fold = document.body.classList.contains("qfold") || document.body.classList.contains("qroom");
  if (now - FX.areaAt > 250 || !FX.area || fold !== FX.areaFold) {
    FX.areaFold = fold;
    FX.area = sceneArea();
    FX.areaAt = now;
  }
  // (the open part of the screen changes size when the cards below change: the view follows that change over a
  // moment instead of being pushed to it in one frame)
  const A = FX.area,
    px = FX.px,
    k8 = Math.min(1, dt * 7);
  if (FX.aS == null || Math.abs(FX.aS.y - A.y / px) > 400) {
    FX.aS = { y: A.y / px, h: A.h / px };
  } else {
    FX.aS.y += (A.y / px - FX.aS.y) * k8;
    FX.aS.h += (A.h / px - FX.aS.h) * k8;
  }
  const ax = A.x / px,
    ay = FX.aS.y,
    aw = A.w / px,
    ah = FX.aS.h,
    summit = FX.focus === "summit",
    game = FX.mode === "game";
  // (at a camp the view centres the wide ledge in the open part of the screen, so the tent is never under the cards;
  // likewise at base camp, from the tent out to the wall, while both stand there)
  const atBase = !FX.camp && me.mode === "stand" && mt.mode === "stand" && me.hi <= 0 && mt.hi <= 0;
  // (the view follows the face a climber is on, so each stage's face sits where the first one does)
  const faceOf = r => (game ? FACE[stageAt(r.mode === "stand" ? r.N.y + LEG - 4 : r.N.y + 20)] : 0);
  if (FX.fxEl) {
    const s = FX.fxEl.style,
      v = [A.x, A.y, A.w, A.h].map(n => Math.round(n) + "px");
    if (s.width !== v[2] || s.height !== v[3] || s.top !== v[1] || s.left !== v[0]) {
      s.left = v[0];
      s.top = v[1];
      s.width = v[2];
      s.height = v[3];
    }
  }
  const vis = [me, mt].filter(r => !r.hidden);
  // do the two fit together, head to boots and side to side?
  const top = Math.min(me.N.y, mt.N.y) - HEAD,
    bot = Math.max(me.N.y, mt.N.y) + FEET,
    span = Math.abs(me.N.x - mt.N.x) + 2 * MARGIN_X;
  const two = game && FX.pair && !summit && !FX.camp && !me.hidden && !mt.hidden;
  // (first the zoom: out at once to the nearest step where they fit, in again after a moment comfortably close at the
  // step closer in; a change takes effect from the next frame, the canvas having just been rebuilt at the new scale)
  if (game && !document.body.classList.contains("tv") && FX.pxBase) {
    const fitAt = (s, f) => {
      const q = px / zoomPx(s);
      return bot - top <= ah * q * f - 4 && span <= aw * q * f - 4;
    };
    const pairX0 = vis.length ? vis.reduce((a, r) => a + r.N.x, 0) / vis.length : me.N.x,
      z = FX.zoom || 0;
    if (two && !fitAt(z, 1) && z < FX.zoomMax) {
      let s = z;
      while (s < FX.zoomMax && !fitAt(s, 1)) s++;
      FX.zoomT = 0;
      if (setZoom(s, pairX0)) return;
    }
    // (in only once nothing is moving, so a climb in progress never sees the view go in and straight back out)
    else if (z > 0 && !DIR.busy && !me.mv && !mt.mv && (!two || fitAt(z - 1, two ? 0.85 : 1))) {
      FX.zoomT = (FX.zoomT || 0) + dt;
      if (FX.zoomT > ZOOM_IN) {
        FX.zoomT = 0;
        if (setZoom(z - 1, pairX0)) return;
      }
    } else FX.zoomT = 0;
  } else if (!game && FX.zoom > 0 && FX.pxBase) {
    FX.zoomT = 0;
    setZoom(0, me.N.x);
  }
  const fits = !two || (bot - top <= ah - 4 && span <= aw - 4),
    comfy = !two || (bot - top <= ah * 0.85 && span <= aw * 0.9);
  // (split at once when they don't fit, so no frame ever has one of them off the screen; join after a moment)
  // (on a phone or a computer the view never splits now: zoomed out as far as it goes, the camera keeps the player's
  // own climber in view and a tag at the edge of the open area points the way to the partner, see paint. The big
  // screen, which follows nobody in particular, still splits)
  const tvS = document.body.classList.contains("tv");
  FX.offPair = two && !fits && !tvS;
  if (FX.offPair) FX.apartAt = FX.time;
  // (on a computer the result docked along the bottom folds to a strip when even zoomed out the two don't fit above
  // it, as after a fall: the camera gets the room to keep both in view. It stays folded until the round moves on, see
  // render in js/ui/render.js, so it never opens and folds again as the view eases)
  const cl = document.body.classList;
  if (FX.offPair && cl.contains("ph-reveal") && !cl.contains("pad") && FX.W >= 900 && FX.H >= 521) cl.add("qroom");
  if (!two || !tvS) FX.splitK = 0;
  else if (!fits) FX.splitK = 1;
  else if (comfy) FX.splitK = Math.max(0, (FX.splitK || 0) - dt / SPLIT_OUT);
  if (FX.splitK >= 1 && !FX.split) {
    FX.split = { t0: FX.time, panes: null };
  } else if (FX.splitK <= 0 && FX.split) {
    // (joining again: the whole view takes over from the player's own pane, where it is, and eases on from there)
    const S = FX.split,
      P = S.panes && (S.panes.find(q => q.r === FX.own) || S.panes[0]);
    if (P && FX.cam) {
      FX.cam.y = P.cam.y;
      FX.cam.v = 0;
      FX.oxF = P.oxF + P.x;
      FX.oxV = 0;
    }
    FX.split = null;
    FX.joinT = FX.time;
  }
  // the whole view (always kept: it's what shows when they're together, and drives the wind and the confetti)
  // (on a wide screen the pair is centred across the view, half valley and half wall; on a phone, with less room, the
  // wall's edge sits a little left of the middle; at the summit a phone centres the pair too, so the bird bringing the
  // prize between them is in view: the owner's delivery storyboard, 2026-12-14)
  const pairX = vis.length ? vis.reduce((a, r) => a + r.N.x, 0) / vis.length : me.N.x;
  const oxT = FX.camp
    ? ax + aw / 2 - (ledgeL() + 30 + 2 * campDX(FX.camp.ix)) / 2
    : atBase
      ? ax + aw / 2 + 104
      : FX.W >= 900 || summit
        ? ax + aw / 2 - pairX - 6
        : ax + aw * 0.38 - (faceOf(me) + faceOf(mt)) / 2;
  if (FX.oxF == null || !FX.cam) {
    FX.oxF = oxT;
    FX.oxV = 0;
  } else [FX.oxF, FX.oxV] = damp(FX.oxF, FX.oxV || 0, oxT, 2.8, dt);
  // (and sideways, whatever the easing does, both stay inside it: the view is carried with them at its edges)
  if (vis.length && !summit) {
    let lo = -1e9,
      hi = 1e9;
    for (const r of vis) {
      lo = Math.max(lo, ax + MARGIN_X - r.N.x);
      hi = Math.min(hi, ax + aw - MARGIN_X - r.N.x);
    }
    if (lo <= hi) {
      const k = clamp(FX.oxF, lo, hi);
      if (k !== FX.oxF) {
        FX.oxF = k;
        FX.oxV = 0;
      }
    }
  }
  FX.ox = R0(FX.oxF);
  // up and down: the middle of the pair (a little below it, so there's more sky over the leader)
  let fy = summit
    ? TOPY - 30
    : vis.length
      ? (Math.min(...vis.map(r => r.N.y)) + Math.max(...vis.map(r => r.N.y))) / 2 - 5
      : me.N.y;
  let y = clamp(fy, TOPY - 120 + ah / 2, 60 - ah / 2);
  // (a small dead zone: within it the view holds still and the climbers are seen moving up the screen)
  if (FX.cam && !summit) {
    const dz = ah * 0.06,
      d = y - FX.cam.y;
    y = Math.abs(d) <= dz ? FX.cam.y : y - Math.sign(d) * dz;
  }
  if (!FX.cam || Math.abs(y - FX.cam.y) > 900) FX.cam = { y, v: 0, my: ay + ah / 2, mv: 0 };
  else {
    const c = FX.cam;
    [c.y, c.v] = damp(c.y, c.v, y, 4, dt);
    [c.my, c.mv] = damp(c.my, c.mv, ay + ah / 2, 6, dt);
  }
  // (and both stay inside the open area, hat to boots: the view is carried along with them at its edges; if even
  // that can't hold both, it's split, and this view keeps to this player's climber, or on the big screen the middle)
  if (!summit && vis.length) {
    const c = FX.cam;
    let lo = -1e9,
      hi = 1e9;
    for (const r of vis) {
      hi = Math.min(hi, r.N.y - HEAD + (c.my - ay));
      lo = Math.max(lo, r.N.y + FEET - (ay + ah - c.my));
    }
    if (lo <= hi) {
      // (just after they were too far apart for one view, the partner is brought back in over a moment, not in a jump)
      let k = clamp(c.y, lo, hi);
      if (FX.time - (FX.apartAt ?? -9) < 1.5) k = c.y + clamp(k - c.y, -500 * dt, 500 * dt);
      // (and never faster than a quick pan: the view carried along by a fall used to jump 50-110 px in a frame;
      // ANIMATION_BIBLE.md "Camera")
      else k = c.y + clamp(k - c.y, -CARRY * dt, CARRY * dt);
      if (k !== c.y) {
        c.y = k;
        c.v = 0;
      }
    } else if (FX.own && !document.body.classList.contains("tv")) {
      const r = FX.own,
        h2 = r.N.y - HEAD + (c.my - ay),
        l2 = r.N.y + FEET - (ay + ah - c.my);
      if (l2 <= h2) {
        const k = c.y + clamp(clamp(c.y, l2, h2) - c.y, -CARRY * dt, CARRY * dt);
        if (k !== c.y) {
          c.y = k;
          c.v = 0;
        }
      }
    }
  }
  // split: two panes, each with its own camera following its climber (on the wall, the face sits a little right of
  // the pane's middle, since the climber hangs off its left side; on a ledge they are centred), and each climber is
  // held inside their pane, hat to boots and side to side
  if (FX.split) {
    const S = FX.split,
      pw = Math.floor(aw / 2);
    // (each pane starts from the whole view as it was, so neither climber jumps on the screen; it then eases to its
    // own framing)
    if (!S.panes)
      S.panes = FX.pair.map((r, k) => ({
        r,
        cam: cam0 ? { y: cam0.y, v: 0, my: cam0.my, mv: 0 } : { y: r.N.y - 4, v: 0, my: ay + ah / 2, mv: 0 },
        oxF: null,
        oxV: 0,
        fresh: 1
      }));
    S.panes.forEach((P, k) => {
      const r = P.r;
      P.x = R0(ax) + (k ? pw + 1 : 0);
      P.w = k ? R0(aw) - pw - 1 : pw;
      const oT = r.mode === "stand" ? P.w / 2 - r.N.x : P.w * 0.62 - faceOf(r);
      if (P.oxF == null) {
        P.oxF = P.fresh && ox0 != null ? ox0 - P.x : oT;
        P.oxV = 0;
        P.fresh = 0;
      } else [P.oxF, P.oxV] = damp(P.oxF, P.oxV, oT, 3, dt);
      {
        const lo = Math.min(MARGIN_X, P.w / 2) - r.N.x,
          hi = P.w - Math.min(MARGIN_X, P.w / 2) - r.N.x;
        if (lo <= hi) {
          const kx = clamp(P.oxF, lo, hi);
          if (kx !== P.oxF) {
            P.oxF = kx;
            P.oxV = 0;
          }
        }
      }
      P.ox = R0(P.oxF);
      const c = P.cam,
        ty = clamp(r.N.y - 4, TOPY - 120 + ah / 2, 60 - ah / 2);
      [c.y, c.v] = damp(c.y, c.v, ty, 5, dt);
      [c.my, c.mv] = damp(c.my, c.mv, ay + ah / 2, 6, dt);
      const hi = r.N.y - HEAD + (c.my - ay),
        lo = r.N.y + FEET - (ay + ah - c.my);
      if (lo <= hi) {
        const k2 = clamp(c.y, lo, hi);
        if (k2 !== c.y) {
          c.y = k2;
          c.v = 0;
        }
      }
    });
  }
  FX.shake *= Math.exp(-dt * 4);
}
