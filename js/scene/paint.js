import { MAX_GAP, total } from "../rules/route.js";
import { sfx } from "../audio/sfx.js";
import { ambAt } from "../audio/ambience.js";
import { PF } from "../ui/title.js";
import { CHK, FX, HS, IDX_C1, IDX_C2, IDX_TOP, INK, RM, TOPY } from "./state.js";
import { C, R0, clamp, dot, hash, pdisc, rect, smooth, sprites } from "./pixels.js";
import { drawCloud, drawSky } from "./backdrop.js";
import { ART, PAR, TENT_UP, drawValley, parX } from "./art.js";
import { CHK_X0, LEDGE_TIP, campDX, chunk, chunkKey, chunkRange, paintChunkGen, rockEdge, uOf } from "./cliff.js";
import { holdXY, idxOf } from "./route.js";
import { ropeTones } from "./rope.js";
import { drawParts, stepParts } from "./effects.js";
import {
  baseLayer,
  campSpots,
  drawCamp,
  drawHook,
  drawPoofs,
  drawTentRise,
  hookXY,
  pennant,
  prop
} from "./camp-art.js";
import { drawSummit, summitBottom } from "./summit-draw.js";
import { stepAmbient } from "./loop.js";
import { HEAD, updateCam } from "./camera.js";
import { DIR } from "./director.js";
import { drawDelivery } from "./delivery.js";
import { drawWallFront } from "./rugged-front.js";
// the rope's path for this frame. The climbers are placed first (drawn with nothing painted), so the rope starts from
// the harness exactly where this frame puts it, never a frame behind. It runs from the second's harness up through
// the hooks clipped between the two (and one just above a leader who has dropped onto it) to the leader's harness:
// off a leader on the wall it first drops down from the harness, between them and the rock, so it never cuts
// behind their pack; from a leader up on a ledge it comes over the ledge's lip; while camp is up it is coiled away
function ropePins() {
  const A = FX.A,
    ch = FX.exp.choice,
    pm = A.mate.tie(),
    pl = A.me.tie(),
    R = FX.runner;
  if (FX.camp) return [];
  // (the hooks that lie between the two on the wall, in order from the second's end; a climber hanging from a hook
  // or a quickdraw after a fall has the rope through it right next to them, whichever end they are)
  const lo = Math.max(pm.y, pl.y) - 6,
    hi = Math.min(pm.y, pl.y) + 6,
    mids = [];
  for (const i of FX.hooks || []) {
    if (R && R.i === i) continue;
    const h = hookXY(ch, i);
    if (h[1] < lo && h[1] > hi) mids.push({ id: "hook:" + i, x: h[0], y: h[1] });
  }
  mids.sort((a, b) => (pm.y > pl.y ? b.y - a.y : a.y - b.y));
  const pins = [{ id: "mate", x: pm.x, y: pm.y }, ...mids];
  // (from a belayer standing back from the wall, to a leader on it: the rope runs to the foot of the wall and up the
  // face, as a real rope does, never as a line straight across the open air between them)
  if (
    A.mate.mode === "stand" &&
    A.me.mode === "climb" &&
    !mids.length &&
    Math.abs(pm.x - pl.x) > 14 &&
    pm.y > pl.y + 40
  )
    pins.push({ id: "foot", x: Math.max(pl.x + 1, rockEdge(pm.y - 10) - 1), y: pm.y + 5 });
  if (A.me.mode === "climb" && pm.y > pl.y + 8 && !mids.length && !R) {
    const ft = pins.find(q => q.id === "foot");
    pins.push({
      id: "drop",
      x: ft ? Math.max(pl.x + 1, rockEdge(pl.y + 20) - 1) : pl.x + 1,
      y: Math.min(pl.y + 20, (pl.y + pm.y) / 2)
    });
  }
  if (
    A.me.mode === "stand" &&
    A.me.hi > 0 &&
    A.me.hi < IDX_TOP &&
    (A.mate.mode === "climb" || A.mate.mode === "fall") &&
    pm.y > pl.y + 30
  )
    pins.push({ id: "lip", x: LEDGE_TIP + campDX(A.me.hi) + 3, y: -A.me.hi * HS + 1 });
  pins.push({ id: "me", x: pl.x, y: pl.y });
  if (R && (R.r === A.me || R.r === A.mate)) {
    const q = { id: "runner", x: R.x, y: R.y };
    if (R.r === A.me) pins.splice(pins.length - 1, 0, q);
    else pins.splice(1, 0, q);
  }
  return pins;
}
// how many pitches up the route a height is, with the fraction of the way to the next
function pitchAtY(exp, y) {
  const n = typeof total === "function" ? total(exp) : 0;
  let y0 = 0;
  for (let p = 1; p <= n; p++) {
    const y1 = -idxOf(exp, p) * HS;
    if (y >= y1) return p - 1 + (y0 - y) / Math.max(1, y0 - y1);
    y0 = y1;
  }
  return n;
}
// the give the rope's rule leaves: all of it level with each other, none at MAX_GAP pitches apart
function ropeSlack() {
  const A = FX.A,
    lim = typeof MAX_GAP === "number" ? MAX_GAP : 3,
    gap = Math.abs(pitchAtY(FX.exp, A.me.N.y) - pitchAtY(FX.exp, A.mate.N.y));
  return clamp(1 - (gap - 0.25) / (lim - 0.25), 0, 1);
}
function ropeStep(dt) {
  const A = FX.A,
    c = FX.cam;
  if (c) {
    const oyF = c.my - c.y;
    FX.sub = oyF - R0(oyF);
  }
  FX.dry = true;
  try {
    A.mate.draw(FX.g, FX.time, 0, 0);
    A.me.draw(FX.g, FX.time, 0, 0);
  } finally {
    FX.dry = false;
  }
  const pins = ropePins(),
    up = r => r.mode === "climb" || r.mode === "fall",
    was = FX.ropeSlack;
  FX.pins = pins;
  FX.ropeSlack = ropeSlack();
  // (the rope coming tight as the two reach its limit: a quiet creak, once; not on a jerk or a catch, which have their own)
  if (FX.mode === "game" && was > 0.08 && FX.ropeSlack <= 0.02 && pins.length && FX.time - (FX.ropeJerk ?? -9) > 1)
    sfx("creak");
  FX.rope.update(pins, dt, {
    slack: FX.ropeSlack,
    ground: !up(A.me) && !up(A.mate) ? Math.max(A.me.gy, A.mate.gy) : null,
    loose: A.me.mode === "fall" && !(A.me.fall && A.me.fall.caught)
  });
}
export function frame(now) {
  const cv = FX.cv;
  if (!cv || !cv.isConnected) {
    FX.raf = 0;
    FX.cv = null;
    return;
  }
  if (!FX.campBusy) FX.skipCamp = false;
  // (the scene's pace: faster while sequences are queued up behind the one playing, or camp is being skipped; the
  // pace eases to its new rate over about a third of a second, so the climbers never lurch into or out of it)
  const want = Math.max(FX.campBusy && FX.skipCamp ? 4 : 1, DIR.q.length ? 1.8 : 1),
    raw = Math.min(0.05, Math.max(0, (now - (FX.last || now)) / 1000));
  FX.speed = FX.speed == null ? want : FX.speed + (want - FX.speed) * Math.min(1, raw * 8);
  if (Math.abs(FX.speed - want) < 0.01) FX.speed = want;
  let dt = raw * FX.speed;
  FX.last = now;
  // (the rope lab in test.html: the scene slowed, or paused and stepped a frame at a time)
  if (FX.lab) {
    if (FX.lab.pause) {
      dt = FX.lab.step > 0 ? (FX.lab.step--, 1 / 60) : 0;
    } else dt *= FX.lab.rate || 1;
  }
  FX.time += dt;
  FX.dt = dt;
  const t = FX.time;
  for (const w of FX.tw.slice()) {
    if (w.ch && FX.ch[w.ch] !== w.id) {
      FX.tw.splice(FX.tw.indexOf(w), 1);
      w.res(false);
      continue;
    }
    w.el = (w.el || 0) + dt * 1000;
    const k = w.ms ? clamp(w.el / w.ms, 0, 1) : 1;
    w.fn(k);
    if (k >= 1) {
      FX.tw.splice(FX.tw.indexOf(w), 1);
      w.res(true);
    }
  }
  const A = FX.A;
  if (FX.exp) {
    A.me.update(dt);
    A.mate.update(dt);
  }
  stepParts(dt);
  stepAmbient(dt);
  updateCam(dt);
  if (FX.exp) ropeStep(dt);
  FX.storm = (FX.storm || 0) + ((FX.stormOn ? 1 : 0) - (FX.storm || 0)) * Math.min(1, dt * 1.5);
  // (the environment's sound follows the view: how high it is, night at camp, a storm, snow on the ledges)
  ambAt(FX.mode === "game" && FX.cam ? uOf(FX.cam.y) : 0, !!FX.camp, {
    night: FX.night || 0,
    storm: FX.storm,
    snow: !FX.noSnow
  });
  if (FX.visible && !document.hidden) paint(t);
  FX.raf = requestAnimationFrame(frame);
}
// paint rock chunks near the camera when the browser is idle, so climbing never stalls on them
// the prefetcher: between frames, a few milliseconds at a time, it paints the chunks two screens around the view,
// nearest first, so the climb almost never meets a chunk that isn't ready
export function prefetch() {
  const idle = window.requestIdleCallback;
  const step = dl => {
    const c = FX.cam,
      until = performance.now() + (dl && dl.timeRemaining ? Math.min(dl.timeRemaining(), 8) : 5);
    if (c && FX.cv) {
      let B = FX.build;
      if (B && (B.gen !== FX.chunkGen || FX.chunks.get(B.ci)?.key === chunkKey())) B = FX.build = null;
      if (!B) {
        const [n1, n2] = chunkRange(c.y - 2 * FX.vh - CHK, c.y + 2 * FX.vh + CHK),
          mid = chunkRange(c.y, c.y)[0],
          todo = [];
        const key = chunkKey();
        for (let ci = n1; ci <= n2; ci++) if (FX.chunks.get(ci)?.key !== key) todo.push(ci);
        todo.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
        if (todo.length) B = FX.build = { ci: todo[0], it: paintChunkGen(todo[0]), gen: FX.chunkGen };
      }
      while (B && performance.now() < until) {
        const r = B.it.next();
        if (r.done) {
          // (kept only if nothing it depends on changed while it was painted: js/scene/cliff.js chunk() checks too)
          if (B.gen === FX.chunkGen) FX.chunks.set(B.ci, r.value);
          if (FX.chunks.size > 24) FX.chunks.delete(FX.chunks.keys().next().value);
          FX.build = B = null;
        }
      }
    }
    if (idle) idle(step, { timeout: 200 });
    else setTimeout(() => step(null), 16);
  };
  if (idle) idle(step, { timeout: 200 });
  else setTimeout(() => step(null), 16);
}
function paint(t) {
  const g = FX.g,
    w = FX.vw,
    h = FX.vh;
  if (!FX.cam || !FX.exp) return;
  const S = FX.split;
  if (!S || !S.panes) {
    paintView(t, FX.cam, FX.ox, w, h);
    if (FX.offPair) paintOffTag();
    return;
  }
  // split: each half painted with its own camera, clipped to its pane; a divider and a tag on each
  for (const P of S.panes) {
    g.save();
    g.beginPath();
    g.rect(P.x, 0, P.w, h);
    g.clip();
    g.translate(P.x, 0);
    paintView(t, P.cam, P.ox, P.w, h, P);
    g.restore();
  }
  const k = clamp((FX.time - S.t0) / 0.3, 0, 1),
    A = FX.area,
    px = FX.px,
    ay = R0(A.y / px),
    ah = R0(A.h / px),
    dx = S.panes[1].x - 1,
    len = R0(h * smooth(k));
  // (the divider is the rope between the two panes: straight when it's tight, a gentle wave while it has give)
  {
    const T = ropeTones(),
      amp = (FX.ropeSlack || 0) * 1.5;
    rect(g, dx - 2, 0, 5, len, INK);
    for (let y = 0; y < len; y++) {
      const x = dx + R0(Math.sin(y / 11) * amp);
      g.fillStyle = T.s;
      g.fillRect(x + 1, y, 1, 1);
      g.fillStyle = y % 6 === 2 ? T.l : T.m;
      g.fillRect(x, y, 1, 1);
    }
  }
  S.panes.forEach((P, i) => {
    const tag = "P" + (i + 1),
      x = P.x + 5,
      y = ay + 5,
      wd = PF.width ? PF.width(tag) : 12;
    rect(g, x - 2, y - 2, wd + 12, 11, INK);
    rect(g, x - 1, y - 1, wd + 10, 9, i ? "#e8a33b" : "#c4262a");
    rect(g, x + 1, y + 1, 3, 5, C.cream);
    PF.draw(g, tag, x + 6, y + 1, C.cream);
  });
}
// the partner out of view (above or below the open area): a tag at that edge, straight above or below them, in their
// player colour with an arrow pointing their way, so the player always knows where the other end of the rope is
function paintOffTag() {
  const g = FX.g,
    own = FX.own || FX.A.me,
    r = FX.pair && FX.pair.find(x => x !== own);
  if (!r || r.hidden || !FX.cam) return;
  const A = FX.area,
    px = FX.px,
    ay = R0(A.y / px),
    ax = R0(A.x / px),
    aw = R0(A.w / px),
    oy = R0(FX.cam.my - FX.cam.y),
    sy = r.N.y + oy;
  // (the camera plans for the smallest open space this screen has, but the tag goes by what is really in sight now:
  // the climb down to the top of the question sheet as it is at this moment)
  let vb = (A.y + A.h) / px;
  {
    const pn = document.getElementById("panel"),
      pr = pn && pn.getBoundingClientRect(),
      cr = FX.cv.getBoundingClientRect();
    if (pr && pr.height && pr.width > cr.width * 0.6 && pr.top > cr.top + cr.height * 0.25)
      vb = Math.max(vb, (pr.top - cr.top) / px);
  }
  const ah = R0(vb) - ay,
    up = sy - HEAD * 0.5 < ay,
    down = sy - HEAD * 0.4 > ay + ah;
  if (!up && !down) return;
  const i = FX.pair.indexOf(r),
    tag = "P" + (i + 1),
    wd = PF.width ? PF.width(tag) : 12,
    bw = wd + 16,
    bh = 11;
  const x = clamp(R0(r.N.x + FX.ox) - (bw >> 1), ax + 3, ax + aw - bw - 3),
    y = up ? ay + 4 : ay + ah - bh - 4;
  // (a gentle bob toward them, none for reduced motion)
  const b = RM.matches ? 0 : R0(Math.sin(FX.time * 4) * 1.2) * (up ? -1 : 1);
  rect(g, x - 1, y - 1 + b, bw + 2, bh + 2, INK);
  rect(g, x, y + b, bw, bh, i ? "#e8a33b" : "#c4262a");
  PF.draw(g, tag, x + 3, y + 2 + b, C.cream);
  // the arrow: a small solid triangle in cream after the tag's letters
  const tx = x + wd + 7,
    ty = y + 2 + b;
  for (let k = 0; k < 4; k++) {
    const yy = up ? ty + 1 + k : ty + 5 - k;
    g.fillStyle = C.cream;
    g.fillRect(tx + 3 - k, yy, 1 + 2 * k, 1);
  }
}
// one view of the scene: camera c, the wall's across offset ox, w by h canvas pixels from the view's left edge
// (pane: one half of the split view, which shows only its own climber's end of the rope, fading out toward the
// divider; the divider carries the rope between them)
export function paintView(t, c, ox0, w, h, pane) {
  const g = FX.g;
  // (a shake is a jolt along the blow, mostly up and down, dying away: the same in both halves of a split view, and
  // none at all for anyone who asks for less motion)
  const sa = RM.matches ? 0 : FX.shake * 2.6,
    sp = FX.time * 34,
    sx = R0(sa * 0.35 * Math.sin(sp * 1.3)),
    sy = R0(sa * Math.cos(sp));
  // screen = world + (ox, oy): every offset is a whole pixel, so nothing ever shimmers
  const oyF = c.my - c.y,
    ox = ox0 + sx,
    oy = R0(oyF) + sy,
    vy0 = -oy,
    vy1 = h - oy,
    u = uOf(c.y);
  // the valley sinks as the team climbs: each layer by its own share of the camera's height
  const climb = -c.y,
    art = ART.valley;
  if (art) drawValley(g, w, h, climb);
  else drawSky(g, w, h, u);
  // drifting clouds stay in the open sky (over the backdrop, only above its peaks)
  const cloudMax = h * 0.7;
  for (let k = 0; k < 6; k++) {
    const span = w * 1.6,
      at = hash(k, 1) * span + t * (1.2 + hash(k, 3) * 1.5) + parX(PAR.clouds),
      cx = R0((((at % span) + span) % span) - w * 0.3),
      cy = R0(h * (0.08 + hash(k, 4) * 0.3) + climb * 0.08);
    if (cy < cloudMax) drawCloud(g, cx, cy, 0.8 + hash(k, 2) * 0.6, k);
  }
  if (!art)
    for (const L of FX.layers) {
      const y = R0(climb * L.par);
      if (y < h) g.drawImage(L.c, 0, y);
    }
  // birds cross the sky in front of the valley's ranges and behind the mountain being climbed: drawn before its wall,
  // camps and summit, so they fly behind it and out the other side
  for (const b of FX.birds)
    for (let i = 0; i < b.n; i++)
      g.drawImage(
        sprites().bird[Math.floor(b.t * 7 + i * 1.3) % 4],
        R0(b.x - i * 13),
        R0(b.y * h + (i % 2 ? 5 : -2) * i + Math.sin(b.t * 1.4 + i) * 2)
      );
  if (vy1 > -215) {
    const B = baseLayer(ox0, w);
    g.drawImage(B.c, B.x0 + ox, B.y0 + oy);
  }
  const [c1, c2] = chunkRange(vy0, vy1);
  for (let ci = c1; ci <= c2; ci++) {
    const c = chunk(ci);
    g.drawImage(c, (c.x0 || 0) - CHK_X0 + ox, -(ci + 1) * CHK + oy);
  }
  for (const [kk, ix] of [
    ["c1", IDX_C1],
    ["c2", IDX_C2]
  ]) {
    const y = -ix * HS;
    if (y > vy0 - 70 && y < vy1 + 30) drawCamp(g, kk, y, t, ox, oy);
  }
  if (vy0 < summitBottom()) drawSummit(g, t, ox, oy);
  // the next pitch's goal: a little gold pennant pinned to the rock at the route, with the pitch's number beside it
  // (outlined, so it reads against the busy granite)
  if (FX.label) {
    const i = FX.label.i,
      [hx, hy] = holdXY(FX.exp.choice, i),
      x = hx + 6 + ox,
      y = hy + oy,
      txt = FX.label.text,
      F = pennant(9, 7, C.gold, "goal");
    rect(g, x - 1, y - 12, 3, 13, INK);
    rect(g, x, y - 11, 1, 11, C.metal);
    g.drawImage(F[RM.matches ? 0 : Math.floor(t * 6) % 4], x + 2, y - 13);
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [1, 1]
    ])
      PF.draw(g, txt, x + 13 + dx, y - 9 + dy, INK);
    PF.draw(g, txt, x + 13, y - 9, C.cream);
  }
  // (the climbers keep the camera's fraction of a pixel, so the one it follows holds still on screen rather than
  // flickering a pixel up and down as their rounding and the camera's take turns)
  FX.sub = oyF - R0(oyF);
  drawHook(g, ox, oy);
  FX.rope.draw(g, ox, oy, pane ? { from: 1, fromEnd: pane.r === FX.A.me, len: 70, fade: 16 } : {});
  FX.A.mate.draw(g, t, ox, oy);
  FX.A.me.draw(g, t, ox, oy);
  FX.rope.knots(g, ox, oy);
  // (the rugged wall's trial: moss, grass, stones and vines in front of the climbers where they touch the rock)
  drawWallFront(g, ox, oy, vy0, vy1);
  drawPoofs(g, ox, oy);
  if (FX.night > 0) drawNight(g, w, h, t, ox, oy);
  if (FX.storm > 0.01) drawStorm(g, w, h, t);
  drawParts(g, ox, oy, t); // (after the night, so the sleepers' z's stay bright)
  drawDelivery(g, t, ox, oy); // (the summit prize: js/scene/delivery.js)
}
// a storm on the wall (a wall event): the light goes grey and rain drives across in slanting streaks
function drawStorm(g, w, h, t) {
  const k = FX.storm;
  g.fillStyle = `rgba(30,38,52,${(0.3 * k).toFixed(3)})`;
  g.fillRect(0, 0, w, h);
  // each drop falls its whole way down along one slanting line, then starts again somewhere new: never a jump mid-fall
  g.fillStyle = `rgba(200,214,232,${(0.5 * k).toFixed(3)})`;
  const n = Math.round(70 * k),
    H = h + 40;
  for (let i = 0; i < n; i++) {
    const sp = 150 + hash(i, 31) * 60,
      ph = t * sp + hash(i, 33) * H,
      cyc = Math.floor(ph / H),
      y = ph - cyc * H - 20,
      x0 = hash(i, cyc * 7 + 1) * (w + 80);
    for (let j = 0; j < 7; j++) {
      const yy = y - j,
        xx = x0 - yy * 0.32;
      if (xx >= 0 && xx < w && yy >= 0 && yy < h) g.fillRect(R0(xx), R0(yy), 1, 1);
    }
  }
}
// night at camp: the whole scene sinks into deep blue, stars come out over the valley, and the tent and its
// lantern glow through it
function drawNight(g, w, h, t, ox, oy) {
  const n = FX.night,
    cp = FX.camp;
  g.fillStyle = `rgba(6,10,32,${(0.66 * n).toFixed(3)})`;
  g.fillRect(0, 0, w, h);
  const edge = ox - 20;
  for (let i = 0; i < 70; i++) {
    const sx = R0(hash(i, 21) * w),
      sy = R0(hash(i, 22) * h * 0.55);
    if (sx > edge) continue;
    if (hash(i, 23) * 1.3 > n) continue;
    const tw = Math.sin(t * 2 + i * 1.7) > 0.7;
    dot(g, sx, sy, tw ? "#ffffff" : "#c9d6f2");
  }
  if (!cp) return;
  const S = campSpots(cp.ix),
    cy = cp.cy;
  // (the tent glows through the dark only once both are inside it; while they still stand at its door, redrawing
  // it would show it through them)
  if (cp.tent > 0 && cp.sleep) {
    g.globalAlpha = 0.55 * n;
    drawTentRise(g, S.tentX + ox, cy + oy, cp.tent);
    g.globalAlpha = 1;
  }
  // (the lantern at the tent door burns through the night)
  if (cp.tent >= TENT_UP && ART.props && ART.props.lantern) {
    const lx = S.door - 12 + ox,
      ly = cy - 9 + oy;
    for (const [r, a] of [
      [13, 0.1],
      [8, 0.16],
      [4, 0.22]
    ]) {
      g.globalAlpha = a * n;
      pdisc(g, lx, ly, r, "#ffd27a");
    }
    g.globalAlpha = 1;
    prop(g, "lantern", S.door - 18 + ox, cy + 1 + oy);
  }
}
