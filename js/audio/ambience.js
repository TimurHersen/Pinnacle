import { SND, loadBuf, loadSprite, sfx } from "./sfx.js";
import { SPRITES } from "./sfx-sprites.js";
/* ---------- the environment: wind, water, birds, rain, the camp at night ----------
   Beds (assets/sfx/bed-*: 20-second seamless stereo loops) play on the ambience layer, under everything, and are
   crossfaded slowly as the scene changes: each map has its own ground ("low"), every mountain the same open wind high
   up ("alpine", which takes over with height), its own night at camp, rain in a storm. Spot sounds (a bird, a hawk, ice
   cracking) come now and then at random, never in a pattern, and only where they belong.
   The screens say where we are (AMB.scene, from render.js and lobby.js); the climb says, every frame, how high the
   view is, whether it is night at camp and whether a storm is on (ambAt, from paint.js). Beds nobody needs are faded
   out, stopped and let go after a while: a decoded bed is a few megabytes. */
// per map (0 Greenvale, 1 Jade Peaks, 2 Sunstone Canyons, 3 Frostreach, 4 Emberlands, 5 Aurora Reach)
const LOW = ["meadow", "meadow", "dry", "ice", "ember", "ice"];
const NIGHT = ["night", "night", "night", "nightcold", "ember", "nightcold"];
const SPOTS = [["bird"], ["coo", "bird"], ["hawk"], ["icecreak"], ["rumble"], ["shimmer"]];
// (the snowy maps: steps on a ledge crunch; elsewhere only high up on a mountain that turns wintry)
const SNOWY = [false, false, false, true, false, true];
const W = { mode: "off", map: 0, u: 0, camp: false, night: 0, storm: 0, snow: false, next: 0 };
const BEDS = {}; // name -> { src, g, want, quiet (seconds at nothing) }
export const AMB = {
  // where we are: "title", "map", "climb", "camp", "summit", or "off"
  scene(mode, map) {
    W.mode = mode || "off";
    if (map != null) W.map = Math.max(0, Math.min(LOW.length - 1, map | 0));
  }
};
// every frame of the climb: u the view's height on the mountain (0 the meadow, 1 the top), camp at a camp, o.night
// 0-1 the dusk at camp, o.storm 0-1, o.snow the art has turned wintry
export function ambAt(u, camp, o) {
  o = o || {};
  W.u = Math.max(0, Math.min(1, u || 0));
  W.camp = !!camp;
  W.night = o.night || 0;
  W.storm = o.storm || 0;
  SND.snow = SNOWY[W.map] || (!!o.snow && W.u > 0.5);
}
// what each bed should be at now (0-1, before the ambience volume)
function targets() {
  const T = {},
    add = (k, v) => v > 0.001 && (T[k] = Math.max(T[k] || 0, v));
  if (document.hidden || !SND.on) return T;
  const m = W.mode,
    low = LOW[W.map];
  if (m === "title") add("title", 0.8);
  else if (m === "map") add(low, 0.55);
  else if (m === "summit") add("alpine", 0.55);
  else if (m === "climb" || m === "camp") {
    const u = W.u,
      dark = W.camp ? W.night : 0;
    add(low, Math.pow(1 - u, 1.2) * (1 - 0.75 * dark));
    add("alpine", Math.pow(u, 1.3) * (0.5 + 0.5 * u) * (1 - 0.6 * dark));
    add(NIGHT[W.map], dark * 0.9);
    add("rain", W.storm * 0.9);
  }
  return T;
}
let lastT = 0;
function tick() {
  const c = SND.ctx;
  if (!c || c.state !== "running" || !SND.amb) return;
  const now = c.currentTime,
    dt = Math.min(1, now - (lastT || now));
  lastT = now;
  const T = targets();
  for (const k of new Set([...Object.keys(T), ...Object.keys(BEDS)])) {
    const want = T[k] || 0;
    let b = BEDS[k];
    if (!b) {
      if (!want) continue;
      b = BEDS[k] = { src: null, g: null, want: -1, quiet: 0, loading: false };
    }
    if (want && !b.src && !b.loading) start(k, b);
    if (b.g && Math.abs(want - b.want) > 0.01) {
      // (slow fades: the air changes, it doesn't switch; a little quicker when a screen changes)
      b.g.gain.setTargetAtTime(want, now, want > b.want ? 1.6 : 1.1);
      b.want = want;
    }
    b.quiet = want ? 0 : b.quiet + dt;
    if (b.src && b.quiet > 8) stop(k, b);
  }
  spots(now);
}
async function start(k, b) {
  b.loading = true;
  const buf = await loadBuf("bed-" + k);
  b.loading = false;
  const c = SND.ctx;
  if (!buf || !c || b.src) return;
  const src = c.createBufferSource(),
    g = c.createGain();
  src.buffer = buf;
  src.loop = true;
  g.gain.value = 0;
  src.connect(g);
  g.connect(SND.amb);
  src.start(c.currentTime + 0.05, Math.random() * buf.duration); // (from anywhere in it: never the same opening)
  b.src = src;
  b.g = g;
  b.want = 0;
}
function stop(k, b) {
  try {
    b.src.stop();
    b.src.disconnect();
    b.g.disconnect();
  } catch (e) {}
  delete BEDS[k];
}
// a spot sound now and then: on the climb (not at night, not in a storm), 12-40 s apart, panned somewhere off to a
// side and a little different in level each time; a gust passes high on the mountain
function spots(now) {
  const climbing = W.mode === "climb" && !(W.camp && W.night > 0.3) && W.storm < 0.3;
  if (!climbing || document.hidden) {
    W.next = 0;
    return;
  }
  if (!W.next) W.next = now + 6 + Math.random() * 10;
  if (now < W.next) return;
  W.next = now + 12 + Math.random() * 28;
  const pool = W.u > 0.6 ? ["gust", ...(W.u < 0.8 ? SPOTS[W.map] : [])] : SPOTS[W.map];
  const k = pool[Math.floor(Math.random() * pool.length)];
  const g = SPRITES[k] && SPRITES[k].g;
  if (!g) return;
  if (!SND.buf[g]) {
    loadSprite(g); // (its first time: fetched now, heard the next time round)
    return;
  }
  sfx(k, { pan: (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.5), gain: 0.6 + Math.random() * 0.4 });
}
// (four times a second is plenty for fades of a second or more; the page hidden: everything fades, back: it returns)
setInterval(tick, 250);
document.addEventListener("visibilitychange", tick);
