// Ash and the loose thread: a short end of thread has come loose at Ember's shoulder and blows behind Ash, her
// grey cat. Every two minutes or so she notices it and stretches up to bat at it a few times; a hit flicks it away.
// Ash is part of Ember's drawn frames, so where she is on each one comes from assets/climbers/redcat/ash.json
// (art/tools/ash.py); her stretch redraws her own pixels a pixel higher, and the paw and the thread are drawn here,
// over the frame, mirrored with it.
import { asset } from "../core/base.js";
import { mk } from "./pixels.js";

let SPOT = null,
  asked = false;
const KEY = /assets\/climbers\/redcat\/([^/?]+)\/(\d+)\.png/,
  CAT = new Map(),
  THREAD = "#ffd04a",
  THREAD_DK = "#a8741a",
  PAW = "#aeb3bc",
  PAW_DK = "#5c6069",
  PAD = "#e6a3a8";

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
// Ash's own pixels on this frame (her grey fur and its dark strokes, inside her box), to draw her a pixel higher
function catLayer(img, s, k) {
  if (CAT.has(k)) return CAT.get(k);
  const [, , , x0, y0, x1, y1] = s,
    w = x1 - x0,
    h = y1 - y0,
    [c, g] = mk(w, h);
  g.drawImage(img, x0, y0, w, h, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h),
    p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i],
      gg = p[i + 1],
      b = p[i + 2],
      sat = Math.max(r, gg, b) - Math.min(r, gg, b),
      lum = (r + gg + b) / 3;
    if (p[i + 3] < 200 || sat > 30 || lum < 34 || lum > 175) p[i + 3] = 0;
  }
  g.putImageData(d, 0, 0);
  CAT.set(k, c);
  return c;
}
// where Ash is in her play: 0 is ignoring the thread; a swipe is a stretch (0..1 and back) with the paw out. She
// leaves it alone for about two minutes at a time, then notices it and bats at it three times in a few seconds.
function play(t, ph) {
  const P = 120,
    u = t + ph * 37,
    s = u - Math.floor(u / P) * P,
    one = k => (k >= 0 && k < 0.42 ? Math.sin((k / 0.42) * Math.PI) : 0);
  return Math.max(one(s), one(s - 0.7), one(s - 1.5));
}

// Over Ember's frame img, drawn at (px, py) (W wide, mirrored when flip), at scene time t; ph is the climber's own
// phase so two Embers don't move together.
export function drawAsh(g, img, px, py, flip, t, ph) {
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
    pounce = play(t, ph),
    up = pounce > 0.35 ? 1 : 0;
  // the thread: a short loose end off the shoulder strap behind Ash's neck, blowing back a little in the wind (Ash
  // is drawn again over its root, so it comes out from under her); a swipe that reaches it flicks it up
  const ax = hx - 2 * f,
    ay = hy + 3,
    len = 6,
    dx = -0.55 * f,
    dy = -0.85,
    kick = pounce * 1.5,
    N = 12;
  let last = null;
  for (let j = 0; j <= N; j++) {
    const q = j / N,
      wave = Math.sin(t * 2.2 - q * 3 + ph) * 0.8 * q,
      x = ax + dx * len * q + -dy * wave - f * kick * q * q * 0.6,
      y = ay + dy * len * q + dx * wave * f - kick * q * q,
      xi = Math.round(x),
      yi = Math.round(y);
    if (last && last[0] === xi && last[1] === yi) continue;
    dot(xi, yi, q < 0.25 ? THREAD_DK : THREAD); // (darker where it comes out of the seam)
    last = [xi, yi];
  }
  // Ash over the thread's root, and a pixel higher as she stretches for it
  {
    const c = catLayer(img, s, k);
    if (flip) {
      g.save();
      g.translate(px + W, 0);
      g.scale(-1, 1);
      g.drawImage(c, s[3], py + s[4] - up);
      g.restore();
    } else g.drawImage(c, px + s[3], py + s[4] - up);
  }
  // the paw: up from her head towards the thread's end, a soft grey paw with a pink pad
  if (pounce > 0.15) {
    const k = Math.min(1, pounce * 1.25),
      bx = hx + f,
      by = hy - up,
      tx = bx + (ax + dx * len - bx) * k,
      ty = by + (ay + dy * len - 1 - by) * k;
    for (let j = 0; j <= 4; j++) {
      const x = bx + (tx - bx) * (j / 4),
        y = by + (ty - by) * (j / 4);
      dot(x, y, PAW_DK);
      dot(x + f, y, PAW_DK);
    }
    dot(tx, ty - 1, PAW);
    dot(tx + f, ty - 1, PAW);
    dot(tx, ty, PAW);
    dot(tx + f, ty, PAD);
  }
}
