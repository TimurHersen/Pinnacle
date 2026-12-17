import { FX, HS, IDX_C1, IDX_C2, TOPY } from "./state.js";
import { R0, clamp, hash, mk } from "./pixels.js";
import { ART } from "./art.js";
import { rockEdge, uOf, wallRGB } from "./cliff.js";
import { RUG, snowyAt, vegOf } from "./rugged-wall.js";
/* ---------- the rugged wall's front: what grows and lies on the rock in front of the climbers (a trial: see
   js/scene/rugged-wall.js) ----------
   Drawn after the climbers (js/scene/paint.js paintView), so where they touch the rock a tuft of grass, a cushion of
   moss, a stone or a snow pillow sits over their hands or boots now and then, and a vine hangs past them: they read as
   on the mountain, not beside it. Small and sparse (one spot in three or so, none taller than a boot), so they never
   hide a move; none round the camps or the summit. Each spot is one small picture made once, from the map's own
   plants (VEG) and the rock's own colours under it. */
const STEP = 66;
const nearCamp = y => Math.min(Math.abs(y + IDX_C1 * HS), Math.abs(y + IDX_C2 * HS));
const CACHE = new Map();
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const tone = (c, k, add = 0) => c.map(v => clamp(v * k + add, 0, 255));
const hexRGB = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

// what grows at spot s on this map, at this height: its kind, and where it sits against the climbing line
function kindOf(s, u) {
  const V = vegOf(),
    r = hash(s, 601),
    snowy = snowyAt(u);
  if (snowy) return r < 0.45 ? "snow" : r < 0.75 ? "stone" : V.snow ? "tuft" : "snow";
  if (V.dry) return r < 0.45 ? "tuft" : r < 0.85 ? "stone" : "tuft";
  return r < 0.3 ? "tuft" : r < 0.55 ? "moss" : r < 0.78 ? "stone" : "vine";
}
// the picture for spot s: a small canvas and its anchor (the point that sits on the climbing line)
function spot(s, kind, wy) {
  const key = [FX.theme, ART.zonesV, kind, s].join("|");
  if (CACHE.has(key)) return CACHE.get(key);
  const V = vegOf(),
    G = V.g.map(hexRGB),
    rnd = k => hash(s * 17 + k, 611),
    ink = hexRGB(FX.wallTile ? FX.wallTile.ink : "#1a1410");
  let out;
  if (kind === "tuft") {
    // grass (or dry grass, or ash) springing from the rock's edge, leaning out
    const w = 7 + R0(rnd(1) * 5),
      h = 5 + R0(rnd(2) * 4),
      [c, g] = mk(w + 2, h + 1);
    for (let t = 0; t < w; t++) {
      const bh = Math.max(2, R0(h * (0.5 + 0.5 * Math.sin((t / w) * Math.PI)) * (0.7 + rnd(10 + t) * 0.4)));
      for (let y = 0; y < bh; y++) {
        const lean = R0((y / bh) * (t < w / 2 ? -1.5 : -0.5));
        g.fillStyle = rgba(y > bh - 2 ? G[0] : y < 2 ? G[2] : G[1]);
        g.fillRect(t + 1 + lean, h - y, 1, 1);
      }
    }
    out = { c, ax: R0(w * 0.6), ay: h };
  } else if (kind === "moss" || kind === "snow") {
    // a cushion of moss (or a pillow of snow) over the edge, rounded, darker underneath
    const w = 9 + R0(rnd(1) * 7),
      h = 3 + R0(rnd(2) * 3),
      [c, g] = mk(w, h + 1),
      P =
        kind === "snow"
          ? [
              [150, 168, 196],
              [214, 224, 236],
              [246, 249, 252]
            ]
          : G;
    for (let y = 0; y <= h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x - w / 2 + 0.5) / (w / 2),
          dy = (h - y + 0.5) / (h + 0.5),
          r = dx * dx + dy * dy * 0.9;
        if (r > 1 || (r > 0.82 && rnd(20 + x * 7 + y) < 0.5)) continue;
        g.fillStyle = rgba(y >= h - 1 ? P[0] : r < 0.45 && dx < 0.25 ? P[2] : P[1]);
        g.fillRect(x, y, 1, 1);
      }
    out = { c, ax: R0(w * 0.55), ay: h - 1 };
  } else if (kind === "stone") {
    // a stone lodged against the face: the rock's own colour, lit on its top, dark beneath, outlined in its ink,
    // with a little moss (or snow, or on ember an ember's glow) on top
    const w = 7 + R0(rnd(1) * 6),
      h = 5 + R0(rnd(2) * 3),
      [c, g] = mk(w + 2, h + 3),
      base = ART.zones ? wallRGB(R0(rockEdge(wy) + 30 + rnd(3) * 40), R0(wy)) : [110, 104, 96];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x - w / 2 + 0.5) / (w / 2),
          dy = (y - h / 2 + 0.5) / (h / 2),
          r = dx * dx + dy * dy;
        if (r > 1) continue;
        const edge = r > 0.72;
        g.fillStyle = rgba(
          edge ? ink : dy < -0.35 && dx < 0.3 ? tone(base, 1.35, 16) : dy > 0.35 ? tone(base, 0.55) : base
        );
        g.fillRect(x + 1, y + 2, 1, 1);
      }
    if (snowyAt(uOf(wy))) {
      g.fillStyle = rgba([240, 245, 250]);
      g.fillRect(2, 1, w - 2, 2);
    } else if (V.embers) {
      g.fillStyle = "#f08a2a";
      g.fillRect(1 + R0(w * 0.6), 2 + R0(h * 0.6), 1, 1);
    } else if (!V.dry) {
      g.fillStyle = rgba(G[1]);
      g.fillRect(2, 1, w - 3, 2);
      g.fillStyle = rgba(G[2]);
      g.fillRect(3, 1, w - 6, 1);
    }
    out = { c, ax: w + 1, ay: h + 1 };
  } else {
    // a vine hanging from a crack at the edge, leaves on alternate sides
    const len = 14 + R0(rnd(1) * 22),
      [c, g] = mk(9, len + 2);
    let x = 4;
    for (let y = 0; y < len; y++) {
      if (rnd(10 + y) < 0.18) x = clamp(x + (rnd(30 + y) < 0.5 ? -1 : 1), 2, 6);
      g.fillStyle = rgba(G[0]);
      g.fillRect(x, y, 1, 1);
      if (y % 4 === 2 && y < len - 2) {
        const sd = (y >> 2) % 2 ? 1 : -1;
        g.fillStyle = rgba(G[1]);
        g.fillRect(x + sd, y, 1, 1);
        g.fillRect(x + sd * 2, y + 1, 1, 1);
        g.fillStyle = rgba(G[2]);
        g.fillRect(x + sd, y - 1, 1, 1);
      }
    }
    out = { c, ax: 5, ay: 0 };
  }
  CACHE.set(key, out);
  if (CACHE.size > 400) CACHE.delete(CACHE.keys().next().value);
  return out;
}
/* draws the spots in view (world rows vy0 to vy1, the screen offset ox, oy) */
export function drawWallFront(g, ox, oy, vy0, vy1) {
  if (!RUG.on || !FX.wallTile || !ART.zones) return;
  const heads = [FX.A?.me, FX.A?.mate].map(r => r?.lastDraw?.head).filter(Boolean);
  for (let s = Math.floor((vy0 - 40) / STEP); s <= Math.floor((vy1 + 40) / STEP); s++) {
    if (hash(s, 600) > 0.62) continue;
    const wy = s * STEP + R0(hash(s, 602) * (STEP - 20)),
      u = uOf(wy);
    if (wy > -10 || wy < TOPY + 110 || nearCamp(wy) < 70) continue;
    const kind = kindOf(s, u),
      S = spot(s, kind, wy),
      // (where it sits: a stone just outside the line, the rest on it, a vine from a crack just inside)
      dx = kind === "stone" ? -1 : kind === "vine" ? -3 : R0((hash(s, 603) - 0.5) * 4);
    const x = rockEdge(wy) + dx - S.ax,
      y = wy - S.ay;
    // (none over a climber's head, where a cushion of moss reads as a hat; hands and boots keep theirs)
    if (heads.some(([x0, y0, x1, y1]) => x < x1 && x + S.c.width > x0 && y < y1 && y + S.c.height > y0)) continue;
    g.drawImage(S.c, x + ox, y + oy);
  }
}
