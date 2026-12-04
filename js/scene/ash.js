// Ash and the strand: now and then (about every two minutes) a thin white strand of thread comes floating on the
// wind, drifts past Ember's shoulder just over Ash's head and away, and Ash, her grey cat, reaches up and swipes at
// it as it goes by. Ash is part of Ember's drawn frames, so where she is on each one comes from
// assets/climbers/redcat/ash.json (art/tools/ash.py); her stretch redraws her own pixels a pixel higher, and the paw
// and the strand are drawn here, over the frame, mirrored with it.
import { asset } from "../core/base.js";
import { mk } from "./pixels.js";

let SPOT = null,
  asked = false;
const KEY = /assets\/climbers\/redcat\/([^/?]+)\/(\d+)\.png/,
  CAT = new Map(),
  THREAD = "#f6f4ee",
  THREAD_DK = "#c8c4bb",
  FUR = "#6c707a",
  FUR_DK = "#3d4047",
  PAD = "#e6a3a8",
  MOUTH = "#2a1418",
  TONGUE = "#e07f8f";

function spots() {
  if (!asked) {
    asked = true;
    fetch(asset("assets/climbers/redcat/ash.json"))
      .then(r => r.json())
      .then(j => (SPOT = j))
      .catch(() => (SPOT = {}));
  }
  return SPOT;
}
// Ash's own pixels on this frame (her grey fur and its dark strokes, inside her box), to draw her a pixel higher,
// and her face: her two yellow eyes are the first pair of yellow pixels a few apart near the top of her box (the
// harness's gold is lower down). The eyes go into her layer too, so they rise with her. Returns { c, face } where
// face is [x between the eyes, eye row] in the frame, or null if no eyes were found.
function catLayer(img, s, k) {
  if (CAT.has(k)) return CAT.get(k);
  const [, , , x0, y0, x1, y1] = s,
    w = x1 - x0,
    h = y1 - y0,
    [c, g] = mk(w, h);
  g.drawImage(img, x0, y0, w, h, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h),
    p = d.data,
    yellow = i => p[i + 3] > 200 && p[i] > 190 && p[i + 1] > 140 && p[i] - p[i + 2] > 50;
  let face = null;
  for (let y = 0; y < Math.min(h, 7) && !face; y++) {
    const xs = [];
    for (let x = 0; x < w; x++) if (yellow((y * w + x) * 4)) xs.push(x);
    for (let i = 0; i + 1 < xs.length && !face; i++)
      if (xs[i + 1] - xs[i] >= 2 && xs[i + 1] - xs[i] <= 5)
        face = [x0 + (xs[i] + xs[i + 1]) / 2, y0 + y, xs[i], xs[i + 1], y];
  }
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i],
      gg = p[i + 1],
      b = p[i + 2],
      sat = Math.max(r, gg, b) - Math.min(r, gg, b),
      lum = (r + gg + b) / 3,
      x = (i / 4) % w,
      y = Math.floor(i / 4 / w),
      eye = face && y === face[4] && (x === face[2] || x === face[3]);
    if (!eye && (p[i + 3] < 200 || sat > 30 || lum < 34 || lum > 175)) p[i + 3] = 0;
  }
  g.putImageData(d, 0, 0);
  const v = { c, face: face && [face[0], face[1]] };
  CAT.set(k, v);
  return v;
}
// The strand's visit: P seconds apart, D seconds long (per climber, by phase). Returns how far it has drifted
// (0 coming in, 1 gone) or -1 while there is none.
const P = 120,
  D = 6;
function visit(t, ph) {
  const u = t + ph * 37,
    s = u - Math.floor(u / P) * P;
  return s < D ? s / D : -1;
}
// Ash's swipes as the strand passes over her: three stretches (0..1 and back) as it comes down to her
function swipe(p) {
  const s = p * D - 0.6 * D,
    one = k => (k >= 0 && k < 0.42 ? Math.sin((k / 0.42) * Math.PI) : 0);
  return Math.max(one(s + 0.3), one(s - 0.25), one(s - 0.75));
}

// Over Ember's frame img, drawn at (px, py) (W wide, mirrored when flip), at scene time t; ph is the climber's own
// phase so two Embers don't move together.
export function drawAsh(g, img, px, py, flip, t, ph) {
  const p = visit(t, ph);
  if (p < 0) return;
  const m = KEY.exec(img?.src || ""),
    S = m && spots();
  if (!S) return;
  const k = `${m[1]}/${m[2]}`,
    s = S[k];
  if (!s) return;
  const W = img.width,
    X = x => (flip ? px + W - 1 - x : px + x),
    dot = (x, y, c) => {
      g.fillStyle = c;
      g.fillRect(Math.round(X(x)), Math.round(py + y), 1, 1);
    };
  const [hx, hy, f] = s,
    cat = catLayer(img, s, k),
    pounce = swipe(p),
    up = pounce > 0.35 ? 1 : 0;
  // Ash, a pixel higher as she stretches for it
  {
    const { c } = cat;
    if (flip) {
      g.save();
      g.translate(px + W, 0);
      g.scale(-1, 1);
      g.drawImage(c, s[3], py + s[4] - up);
      g.restore();
    } else g.drawImage(c, px + s[3], py + s[4] - up);
  }
  // her mouth, open in excitement while she's after it: dark with a pink tongue, under her nose
  if (cat.face && pounce > 0.05) {
    const [mx, ey] = cat.face;
    dot(mx, ey + 2 - up, MOUTH);
    dot(mx, ey + 3 - up, TONGUE);
  }
  // the strand: blown in from in front of Ember, high over her head, then down behind it to Ash and off behind,
  // bobbing on the wind; its tail trails out behind its head and ripples. A swipe that reaches it flicks it up.
  const sm = (a, b) => {
      const v = Math.min(1, Math.max(0, (p - a) / (b - a)));
      return v * v * (3 - 2 * v);
    },
    cx = hx + f * (30 - 60 * p),
    cy = hy - 17 + 12 * sm(0.46, 0.6) - 5 * sm(0.8, 1) + Math.sin(p * 9 + ph) * 1.3 - pounce * 2,
    L = 7;
  let last = null,
    near = null;
  for (let j = 0; j <= L * 2; j++) {
    const q = j / (L * 2),
      x = cx + f * q * L,
      y = cy + Math.sin(t * 7 - q * 5 + ph) * 1.1 * q + q * 1.2,
      xi = Math.round(x),
      yi = Math.round(y);
    if (last && last[0] === xi && last[1] === yi) continue;
    dot(xi, yi, q > 0.7 ? THREAD_DK : THREAD);
    const d = Math.hypot(xi - hx, yi - hy);
    if (!near || d < near[2]) near = [xi, yi, d];
    last = [xi, yi];
  }
  // the swipe: a front paw shoots up from her chest, beside her face, at the nearest bit of the strand (reaching
  // at most 12 pixels; if it's further she misses), left and right paw in turn; grey fur with a darker edge and the
  // paw open at the end, pink pads up
  if (pounce > 0.12 && near) {
    const side = Math.floor(p * D * 1.8) % 2 ? 1 : -1,
      [mx, ey] = cat.face || [hx, hy],
      r = Math.min(1, pounce * 1.3),
      bx = mx + side * 2,
      by = ey + 4 - up,
      vx = near[0] - bx,
      vy = near[1] + 1 - by,
      n = Math.hypot(vx, vy) || 1,
      L = Math.min(12, n) * r,
      ux = vx / n,
      uy = vy / n,
      tx = bx + ux * L,
      ty = by + uy * L;
    for (let j = 0; j <= Math.ceil(L); j++) {
      const x = bx + ux * j,
        y = by + uy * j;
      dot(x + side, y, FUR_DK);
      dot(x, y, FUR);
    }
    dot(tx - 1, ty - 1, FUR);
    dot(tx, ty - 1, FUR);
    dot(tx + 1, ty - 1, FUR_DK);
    dot(tx, ty - 2, PAD);
    dot(tx - 1, ty - 2, FUR_DK);
  }
}
