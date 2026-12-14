import { LS } from "../core/store.js";
import { FX, HS, IDX_C1, IDX_C2, TOPY } from "./state.js";
import { R0, clamp, fbm, hash, smooth } from "./pixels.js";
/* ---------- the rugged wall: tried and kept (the owner, 2026-12-14: "I like the new wall") ----------
   The face the climbers climb is a near-straight line (js/scene/cliff.js rockEdge: the climbing frames are drawn for
   a vertical wall), which read as an artificial wall against the sky. This dresses the mountain around that line
   without moving it: a low broken rock edge standing out behind it, so its silhouette is broken and the climbers climb in front of
   rock instead of beside the sky (bulge, bulgePx, painted into the wall's chunks); and moss, grass, stones and vines
   in front of the climbers where they touch the rock (js/scene/rugged-front.js). (Shelves and hollows drawn onto the
   face were tried and dropped: the maps' rock paintings have their own, and drawn ones looked stuck on.) The climbers, their frames and their positions are untouched.
   The classic wall stays as a fallback: ?wall=classic in the address (remembered on this device; ?wall=rugged
   switches it back), or RUG.on's default below. */
const pick = () => {
  const q = typeof location !== "undefined" && new URLSearchParams(location.search).get("wall");
  if (q === "classic" || q === "rugged") LS.set("wall", q);
  return (q || LS.get("wall", "rugged")) !== "classic";
};
export const RUG = { on: pick() };
export function setRugged(on) {
  RUG.on = !!on;
  LS.set("wall", on ? "rugged" : "classic");
  FX.chunks?.clear();
  FX.chunkGen = (FX.chunkGen || 0) + 1;
}

// (how far a point is from the nearer camp, where the ledges must sit square on the face: no boulders there)
const nearCamp = y => Math.min(Math.abs(y + IDX_C1 * HS), Math.abs(y + IDX_C2 * HS));
/* how far the rock stands out left of the climbing line at height wy, in pixels: a low, broken rock edge, not
   boulders. A slow wander (a couple of pixels, now and then up to MAX) with smaller breaks on it, held for a few rows at a time and
   then stepping, so it reads as fractured rock rather than smooth swellings; at most MAX. None round the camps, the
   summit or the foot of the wall. (The first try was three rows of round boulders up to 50 px out: the owner, 2026-12-14,
   "way too extreme ... it almost looks like fins sticking out".) */
const MAX = 18;
export function bulge(wy) {
  if (!RUG.on || wy > -6 || wy < TOPY + 90) return 0;
  const fade =
    smooth(clamp((nearCamp(wy) - 30) / 70, 0, 1)) *
    smooth(clamp((wy - TOPY - 90) / 140, 0, 1)) *
    smooth(clamp((-wy - 6) / 50, 0, 1));
  if (!fade) return 0;
  // (held for 2 to 5 rows, then a step: the length of each hold from the row band's own hash)
  const q = Math.floor(wy / 4),
    y = q * 4 + (hash(q, 321) < 0.5 ? 0 : 2),
    b = 7 + (fbm(y * 0.011 + 5) - 0.5) * 22 + (fbm(y * 0.045 + 2) - 0.5) * 9 + (hash(q, 322) - 0.5) * 3;
  return R0(clamp(b, 2, MAX) * fade);
}

// the map's own plants, by theme: grass (dark, mid, light), whether its heights carry snow, and its kind of ground
export const VEG = {
  green: { g: ["#2f5a26", "#4c8a34", "#7cb84a"], snowHigh: true },
  jade: { g: ["#22553a", "#3e8a4e", "#7ac06a"] },
  canyon: { g: ["#6e4a22", "#a8783a", "#d8b064"], dry: true },
  frost: { g: ["#29484f", "#4a7a7a", "#8ab8b0"], snow: true },
  ember: { g: ["#3a3034", "#5e5052", "#8a7a76"], dry: true, embers: true },
  aurora: { g: ["#2a3a5a", "#46608a", "#8aa8d0"], snow: true }
};
export const vegOf = () => VEG[FX.theme] || VEG.green;
// (is it snowy at this height on this map?)
export const snowyAt = u => {
  const V = vegOf();
  return !!V.snow || (!!V.snowHigh && !FX.noSnow && u > 0.7);
};
const hexRGB = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const SNOW = [236, 242, 248],
  SNOWS = [170, 186, 210];
/* one pixel of a boulder: the wall's own rock (base, from the painting under it) shaded as a round stone growing out
   of the face behind the climbing line: as bright as the face where it meets it, darker as it curves away, its top
   edge lit (or under moss or snow), its underside dark, an outline of the face's own ink */
export function bulgePx(wx, wy, L, B, base, u) {
  const out = L - wx,
    ink = hexRGB(FX.wallTile ? FX.wallTile.ink : "#1a1410");
  if (out >= B) return ink;
  const above = bulge(wy - 1),
    above2 = bulge(wy - 2),
    below = bulge(wy + 1),
    below3 = bulge(wy + 3);
  if (out >= above) {
    // (the top of a boulder: a lit rim, or a cap of snow or moss)
    // (snow on about half the boulders: on every one they stacked up the edge like a ladder)
    if (snowyAt(u) && hash(R0(wy / 7), 340) < 0.5) return SNOW;
    if (!vegOf().dry && hash(wx * 3 + wy, 330) < 0.55) return hexRGB(vegOf().g[hash(wx, wy) < 0.5 ? 1 : 2]);
    return base.map(k => Math.min(255, k * 1.35 + 18) | 0);
  }
  if (out >= above2)
    return snowyAt(u) && hash(R0((wy - 1) / 7), 340) < 0.5 ? SNOWS : base.map(k => Math.min(255, k * 1.12) | 0);
  if (out >= below) return ink;
  if (out >= below3) return base.map(k => (k * 0.42) | 0);
  // (the same rock as the face where it meets it, so they read as one mass, darkening as it curves away out to its
  // side, which catches a little light again)
  const depth = out / Math.max(1, B),
    k = 0.96 - 0.36 * smooth(clamp(depth, 0, 1)) + (out >= B - 2 ? 0.1 : 0);
  return base.map(c => (c * k) | 0);
}
