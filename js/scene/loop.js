import { LS } from "../core/store.js";
import { $ } from "../core/base.js";
import { tapNext } from "../ui/tips.js";
import { SND, sfx, sndStart, sndVolumes } from "../audio/sfx.js";
import { FX, RM } from "./state.js";
import { makeLayers } from "./backdrop.js";
import { holdXY, restSpot } from "./route.js";
import { LOOK } from "./climber-art.js";
import { Rig } from "./rig.js";
import { Rope } from "./rope.js";
import { campSpots } from "./camp-art.js";
import { uOf } from "./cliff.js";
import { spindrift } from "./effects.js";
import { frame, prefetch } from "./paint.js";
import { dirReset } from "./director.js";
/* ---------- setup, loop and frame ---------- */
export function ensureScene() {
  const cv = $("#topo");
  if (!cv) return false;
  if (FX.cv === cv) return true;
  // (a tap on the scene while camp is being made or broken runs it on faster)
  // (and once a climb has played out, a tap goes on to the next question)
  cv.addEventListener("pointerdown", () => {
    if (FX.campBusy && !FX.skipCamp) {
      FX.skipCamp = true;
      sfx("pop");
    } else if (typeof tapNext === "function") tapNext();
  });
  FX.cv = cv;
  FX.g = cv.getContext("2d");
  FX.mode = "";
  FX.state = null;
  for (const w of FX.tw || []) w.res(false);
  FX.tw = [];
  dirReset();
  FX.cam = null;
  FX.parts = [];
  FX.pops = [];
  FX.rope = new Rope();
  FX.label = null;
  FX.pins = [];
  // one canvas pixel per art pixel, scaled up by a whole number: about 300 art pixels tall on any screen
  // (the pixel scale is chosen so the part of the screen left for the climb holds about two climbers' height: on a
  // wide screen the question panel takes the bottom half, on the big screen a column down the right, on a phone
  // the bottom sheet; whole pixels only, never below 2)
  // (on a phone, whose screen has two or three device pixels to each CSS pixel, the scale is a whole number of
  // device pixels instead: every art pixel is still a crisp block of the screen's own pixels, but the scale can be
  // 1.33 or 1.5 CSS pixels where whole CSS pixels would jump from 1 to 2. The part of a phone's screen above the
  // question sheet (two fifths of its height and up) then holds about 280 art pixels: two climbers a pitch apart fit in it
  // together, where at 2 CSS pixels they rarely did and the view kept splitting)
  const box = cv.parentElement || cv,
    fit = () => {
      const r = box.getBoundingClientRect(),
        W = Math.max(1, r.width),
        H = Math.max(1, r.height),
        tv = document.body.classList.contains("tv");
      const wide = W >= 900 && H >= 521,
        openH = wide ? H - 200 : H,
        dpr = window.devicePixelRatio || 1;
      // (on the big screen, the scale that fits two climbers three pitches apart, about 420 art pixels, in one view)
      let px =
        tv && wide
          ? Math.max(2, Math.floor(openH / 420))
          : Math.max(2, Math.round(Math.min(openH / (wide ? 280 : 300), (wide ? W * 0.62 : W) / 190)));
      if (!wide && !tv && dpr >= 1.75) {
        const k = Math.max(Math.ceil(dpr), Math.round(Math.min((H * 0.42) / 280, W / 190) * dpr));
        px = k / dpr;
      }
      // (zoomed out while the two are far apart: a whole device pixel less per art pixel for each step, down to half the
      // usual size at most and never below two device pixels, so the art stays crisp all the way; see updateCam)
      {
        const k = Math.round(px * dpr),
          kmin = tv ? k : Math.max(dpr >= 1.75 ? 2 : 1, Math.ceil(k * 0.5));
        FX.zoomMax = k - kmin;
        FX.pxBase = px;
        FX.dpr = dpr;
        if (FX.zoom > 0) px = Math.max(kmin, k - Math.min(FX.zoom, FX.zoomMax)) / dpr;
      }
      if (W === FX.W && H === FX.H && px === FX.px && FX.layers) return;
      FX.W = W;
      FX.H = H;
      FX.px = px;
      FX.vw = Math.ceil(W / px);
      FX.vh = Math.ceil(H / px);
      cv.width = FX.vw;
      cv.height = FX.vh;
      cv.style.width = FX.vw * px + "px";
      cv.style.height = FX.vh * px + "px";
      FX.g.imageSmoothingEnabled = false;
      FX.layers = makeLayers(FX.vw, FX.vh);
      FX.areaAt = 0;
      FX.base = null;
      const ww = FX.vw + 60;
      if (ww > (FX.wallW || 0)) {
        FX.wallW = ww;
        FX.chunks.clear();
        FX.chunkGen = (FX.chunkGen || 0) + 1;
      }
    };
  FX.fit = fit;
  fit();
  try {
    new ResizeObserver(fit).observe(box);
  } catch (e) {
    addEventListener("resize", fit);
  }
  FX.visible = true;
  try {
    const io = new IntersectionObserver(es => {
      if (es[0].target !== FX.cv) {
        io.disconnect();
        return;
      }
      FX.visible = es[0].isIntersecting;
    });
    io.observe(cv);
  } catch (e) {}
  const btn = $("#sndBtn");
  if (btn) {
    const sync = () => btn.setAttribute("aria-pressed", SND.on ? "true" : "false");
    sync();
    btn.onclick = () => {
      SND.on = !SND.on;
      LS.set("sound", SND.on);
      sync();
      if (SND.on) sndStart();
      if (typeof sndVolumes === "function") sndVolumes();
    };
  }
  // (where each stands on the meadow, a ledge or the top depends on their role: the leader by the wall, the belayer back)
  const me = new Rig(LOOK.me, i => holdXY(FX.exp.choice, i), null),
    mate = new Rig(LOOK.mate, i => holdXY(FX.exp.choice, i), null);
  for (const r of [me, mate]) r.rest = i => restSpot(i, FX.A && FX.A.me === r ? 0 : 1);
  FX.A = { me, mate };
  FX.rigs = [me, mate];
  FX.fxEl = $("#fx");
  if (!FX.raf) FX.raf = requestAnimationFrame(frame);
  if (!FX.pre) {
    FX.pre = 1;
    prefetch();
  }
  return true;
}
export function stepAmbient(dt) {
  FX.nextBird -= dt;
  if (FX.nextBird < 0 && !RM.matches) {
    FX.nextBird = 14 + Math.random() * 16;
    FX.birds.push({
      x: -12,
      y: 0.12 + Math.random() * 0.3,
      v: 11 + Math.random() * 6,
      n: 1 + ((Math.random() * 3) | 0),
      t: 0
    });
  }
  FX.birds = FX.birds.filter(b => {
    b.x += b.v * dt;
    b.t += dt;
    return b.x < FX.vw + 30;
  });
  const c = FX.cam;
  if (!c) return;
  // high on a snowy mountain (each map's art set says from how high: FX.drift), now and then a gust blows spindrift across the face, with its sound
  if (
    FX.mode === "game" &&
    FX.drift != null &&
    !RM.matches &&
    uOf(c.y) > FX.drift &&
    (FX.nextGust = (FX.nextGust ?? 8) - dt) < 0
  ) {
    FX.nextGust = 10 + Math.random() * 14;
    const y0 = c.y - c.my;
    spindrift(-FX.ox, FX.vw - FX.ox, y0, y0 + FX.vh);
    sfx("gust", { pan: -0.4, gain: 0.55 });
  }
  const cp = FX.camp;
  // while the team sleeps, a "z" drifts up from the tent now and then
  if (cp && cp.sleep && !RM.matches && (FX.nextZ = (FX.nextZ || 0) - dt) < 0) {
    FX.nextZ = 1.4;
    const S = campSpots(cp.ix);
    FX.pops.push({ x: S.door + 8, y: cp.cy - 6, text: "z", t: 0 });
  }
}
// the part of the window the cards and bar leave open, in CSS px: the camera frames the climb inside it
// (below the HUD when it shows, so the portraits and the altitude box never sit over the leader)
export function sceneArea() {
  const W = FX.W,
    H = FX.H,
    wide = W >= 900,
    hud = $("#hud"),
    hb = hud && !hud.hidden ? hud.getBoundingClientRect().bottom + 8 : 0,
    top = Math.max(64, hb),
    m = $("#main");
  let a = { x: 0, y: top, w: W, h: H - top };
  // (beside the lobby's column on wide screens; above the bottom question panel in a climb and on phones)
  const r = m && m.getBoundingClientRect(),
    dock = m && m.classList.contains("game2");
  // (a phone on its side has the panel as a column down the left edge instead: the climb is framed beside it)
  // (and on the big screen the panel is a column down the right edge: the climb has the rest, full height)
  // (on a desktop the question and its result dock along the bottom, narrower than the screen (css/climb-desktop.css):
  // the climb is framed above the card, not beside it)
  const cl = document.body.classList,
    // (a phone on its side too, once the card sits along the bottom as on the reference: css/climb-phone.css)
    bottomDock =
      (wide || (!!r && r.top > H * 0.3)) &&
      dock &&
      !cl.contains("tv") &&
      (cl.contains("ph-answer") || cl.contains("ph-reveal")) &&
      !!r &&
      r.bottom > H * 0.8;
  if (r && r.width > 0 && r.height > 0) {
    if (bottomDock) {
      bottomArea(a, r, W, H, top);
    } else if (r.width < W * 0.7 && r.left > W * 0.4) {
      a.w = Math.max(240, r.left - 8);
      a.y = Math.max(64, hb);
      a.h = H - a.y;
    } else if ((wide && !dock) || r.width < W * 0.7) {
      a.x = Math.min(W - 240, r.right + 8);
      a.w = W - a.x;
    }
    // (under a card along the bottom: bottomArea)
    else bottomArea(a, r, W, H, top);
  }
  // (a first-climb tip laid over the climb takes its part of the view: the climbers are framed clear of it)
  const co = $("#coach");
  if (co && !co.hidden && co.parentNode === document.body) {
    const c = co.getBoundingClientRect();
    if (c.width && c.left > a.x + 240 && c.left < a.x + a.w) a.w = Math.min(a.w, c.left - 8 - a.x);
    else if (c.height && c.right > a.x && c.left < a.x + a.w && c.top > a.y + 150 && c.top < a.y + a.h)
      a.h = Math.min(a.h, c.top - 8 - a.y);
  }
  return a;
}
// the climb's space above a card docked along the bottom. The space left changes with every phase (a short count, the
// answers, the result); framing the climb in whatever was left re-centred the view each time, so it panned up and
// down all through a round. The climb is framed in the smallest space seen at this screen size instead, the one the
// tallest card leaves, and the view holds still whatever the card does. A result folded to a strip (a phone's, or a
// computer's when the two are far apart) is a second, roomier frame: the climb gets the space while it moves. The smallest space is counted afresh from each new
// question: kept for good, one long question or result left every shorter one after it with a wide empty gap
// between the ground and the card. Within a question the view still holds still.
function bottomArea(a, r, W, H, top) {
  const open = Math.max(150, r.top - top),
    cl = document.body.classList,
    k = W + "x" + H + (cl.contains("qfold") ? ":fold" : "") + (cl.contains("qroom") ? ":room" : ""),
    M = (FX.areaMin = FX.areaMin || {}),
    ask = document.body.classList.contains("ph-answer");
  if (ask && !FX.areaAsk) delete M[k];
  FX.areaAsk = ask;
  if (!(k in M) || open < M[k]) M[k] = open;
  a.h = Math.max(150, M[k]);
}
// a critically damped spring: eases into a move and settles without overshoot (implicit, so stable at any dt)
export function damp(x, v, to, w, dt) {
  const f = 1 + 2 * dt * w,
    hw = dt * w * w,
    d = 1 / (f + dt * hw);
  return [(f * x + dt * v + dt * hw * to) * d, (v + hw * (to - x)) * d];
}
