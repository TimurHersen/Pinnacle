// Ash and the strand: now and then (about every two minutes) a thin white strand of thread comes floating on the
// wind, over Ember's head and down to hover over Ash, her grey cat, who bats at it three times, mouth open, a front
// paw up, before it drifts away. Ash is part of Ember's drawn frames, so where she is on each one comes from
// assets/climbers/redcat/ash.json (art/tools/ash.py). Her swipe is a drawn pose, assets/climbers/redcat/ash-reach.png
// (PixelLab, see art/reference/ash-reach/): while she swipes, the frame is swapped for one with the drawn Ash taken
// out and the reaching Ash put in her place, lined up by her head. The strand is drawn here, over the frame.
import { asset } from "../core/base.js";
import { itemById } from "../data/wardrobe.js";
import { mk } from "./pixels.js";

let SPOT = null,
  asked = false,
  REACH = null;
const KEY = /assets\/climbers\/redcat\/([^/?]+)\/(\d+)\.png/,
  // (where the reaching Ash's top-left goes from Ash's head as ash.json gives it, with Ember to her right; each
  // frame then moves it up to FIT pixels to cover the drawn Ash best; and the tip of her raised paw in the sprite)
  REL = [-9.3, -16.2],
  FIT = [7, 3],
  TIP = [12.5, 2],
  PLACE = new Map(),
  // (only her head and shoulders are swapped: the rows above this far below her head)
  CUT = 5,
  // (clips where she doesn't swipe: she's holding on)
  BUSY = /^(tumble|fall|kneel)$/,
  OLD = new Map(),
  SWAP = new WeakMap(),
  THREAD = "#f6f4ee",
  THREAD_DK = "#c8c4bb";

function spots() {
  if (!asked) {
    asked = true;
    fetch(asset("assets/climbers/redcat/ash.json"))
      .then(r => r.json())
      .then(j => (SPOT = j))
      .catch(() => (SPOT = {}));
    const im = new Image();
    im.onload = () => (REACH = im);
    im.src = asset("assets/climbers/redcat/ash-reach.png");
  }
  return SPOT;
}
// where Ash is on this frame: [head x, head y, facing, x0, y0, x1, y1], or null
function spotOf(img) {
  const m = KEY.exec(img?.src || ""),
    S = m && spots();
  return S ? S[`${m[1]}/${m[2]}`] || null : null;
}

// The drawn Ash's head and shoulders on this frame (rows above cut), as a mask over her box: her fur is the biggest
// patch of light grey (its mottling bridged: pixels up to two apart join), her dark outline and strokes are the
// dark greys next to it, and the small spots it encloses are her eyes and nose. Only her top half is swapped: the
// rest of her lies over the backpack, where nothing is drawn underneath her.
function oldAsh(img, s, k, cut) {
  if (OLD.has(k)) return OLD.get(k);
  const [, , , x0, y0, x1, y1] = s,
    w = x1 - x0,
    h = y1 - y0,
    [, g] = mk(w, h);
  g.drawImage(img, x0, y0, w, h, 0, 0, w, h);
  const p = g.getImageData(0, 0, w, h).data,
    kind = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = p[i * 4],
      gg = p[i * 4 + 1],
      b = p[i * 4 + 2],
      lum = (r + gg + b) / 3,
      grey = p[i * 4 + 3] > 200 && Math.max(r, gg, b) - Math.min(r, gg, b) < 30;
    kind[i] = grey && lum > 60 && lum < 170 ? 1 : grey && lum > 15 ? 2 : 0;
  }
  const lab = new Int32Array(w * h),
    near = (i, d, f) => {
      const x = i % w,
        y = (i / w) | 0;
      for (let dy = -d; dy <= d; dy++)
        for (let dx = -d; dx <= d; dx++) {
          const X = x + dx,
            Y = y + dy;
          if ((dx || dy) && X >= 0 && Y >= 0 && X < w && Y < h) f(Y * w + X);
        }
    },
    flood = (start, id, ok, d) => {
      const st = [start];
      let n = 0;
      lab[start] = id;
      while (st.length) {
        const i = st.pop();
        n++;
        near(i, d, j => {
          if (!lab[j] && ok(j)) {
            lab[j] = id;
            st.push(j);
          }
        });
      }
      return n;
    };
  let best = 0,
    bestN = 0,
    id = 0;
  for (let i = 0; i < w * h; i++)
    if (kind[i] === 1 && !lab[i]) {
      const n = flood(i, ++id, j => kind[j] === 1, 2);
      if (n > bestN) [best, bestN] = [id, n];
    }
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (lab[i] === best) out[i] = 1;
  for (let i = 0; i < w * h; i++)
    if (kind[i] === 2 && !out[i]) {
      let by = false;
      near(i, 2, j => (by ||= lab[j] === best));
      if (by) out[i] = 1;
    }
  // (the small spots it encloses: not a bigger shape, like the backpack's ring)
  lab.fill(0);
  for (let i = 0; i < w * h; i++) if (out[i]) lab[i] = -1;
  let hole = 0;
  for (let i = 0; i < w * h; i++)
    if (!lab[i]) {
      const n = flood(i, ++hole, j => !lab[j], 1);
      let edge = false;
      if (n <= 6)
        for (let j = 0; j < w * h; j++)
          if (lab[j] === hole && (j % w === 0 || j % w === w - 1 || j < w || j >= w * (h - 1))) edge = true;
      if (n <= 6 && !edge) for (let j = 0; j < w * h; j++) if (lab[j] === hole) out[j] = 1;
    }
  for (let i = 0; i < w * h; i++) if (y0 + ((i / w) | 0) >= cut) out[i] = 0;
  OLD.set(k, out);
  return out;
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
// Ash's three swipes while the strand hovers over her (0..1 and back each)
function swipe(p) {
  const s = p * D,
    one = k => (k >= 0 && k < 0.42 ? Math.sin((k / 0.42) * Math.PI) : 0);
  return Math.max(one(s - 3.1), one(s - 3.6), one(s - 4.1));
}
// Where the reaching Ash goes on this frame (top-left, mirrored when Ember is to her left, and how many of her rows
// are used): the spot near her head where she covers the most of the drawn Ash's head and shoulders, and the least
// of Ember, so no bit of the old Ash or gap shows.
function placeOf(img, s, k) {
  if (PLACE.has(k)) return PLACE.get(k);
  const [hx, hy, f, x0, y0, x1] = s,
    cut = Math.round(hy) + CUT,
    old = oldAsh(img, s, k, cut),
    w = x1 - x0,
    W = img.width,
    H = img.height,
    [, g] = mk(W, H),
    [, sg] = mk(REACH.width, REACH.height);
  g.drawImage(img, 0, 0);
  sg.drawImage(REACH, 0, 0);
  const fa = g.getImageData(0, 0, W, H).data,
    sa = sg.getImageData(0, 0, REACH.width, REACH.height).data,
    rw = REACH.width,
    isOld = (x, y) => x >= x0 && x < x1 && y >= y0 && old[(y - y0) * w + x - x0],
    by = Math.round(hy + REL[1]);
  let oldN = 0;
  old.forEach(v => (oldN += v));
  let best = null;
  // (both ways round: as drawn, paw up by Ember's head, or mirrored, paw up into the open air on her far side)
  for (const o of [f, -f]) {
    const bx = o > 0 ? Math.round(hx + REL[0]) : Math.round(hx - REL[0]) + 1 - rw;
    for (let dy = -FIT[1]; dy < FIT[1]; dy++)
      for (let dx = -FIT[0]; dx <= FIT[0]; dx++) {
        const X = bx + dx,
          Y = by + dy,
          rh = Math.min(REACH.height, cut - Y);
        if (rh <= 0) continue;
        let cover = 0,
          over = 0;
        for (let y = 0; y < rh; y++)
          for (let x = 0; x < rw; x++) {
            if (!sa[(y * rw + (o > 0 ? x : rw - 1 - x)) * 4 + 3]) continue;
            const fx = X + x,
              fy = Y + y;
            if (fx < 0 || fy < 0 || fx >= W || fy >= H) continue;
            if (isOld(fx, fy)) cover++;
            else if (fa[(fy * W + fx) * 4 + 3]) over++;
          }
        // (an old pixel left showing counts against it as much as one covered counts for it; one over Ember too)
        const sc = 2 * cover - oldN - over;
        if (!best || sc > best[0]) best = [sc, X, Y, rh, o];
      }
  }
  const v = best && { x: best[1], y: best[2], rows: best[3], f: best[4], cut };
  PLACE.set(k, v);
  return v;
}
const reaching = (t, ph) => {
  const p = visit(t, ph);
  return p >= 0 && swipe(p) > 0.3;
};

// Ember's frame img with Ash reaching up, mid-swipe: getSrc() gives the frame as it would be drawn (with clothes;
// only asked for while she swipes) and the result is mirrored when flip. Null when Ash isn't swiping, or her place
// on this frame isn't known.
/* Ash's own wearables (js/data/wardrobe.js, slot "pet"): small pictures (art/tools/pet-wear.py) set on her head where
   ash.json puts it, as a layer the size of the frame. Where Ash sits behind Ember, Ember's red hair and her face stay
   in front of the piece: its pixels over them are left out. null while the picture or ash.json is still loading. */
const HATS = new Map(),
  HAT_ART = new Map();
export function ashHat(img, id) {
  const it = itemById(id),
    s = spotOf(img);
  if (!it || !s || !loaded(img)) return s === null && SPOT ? false : null;
  let art = HAT_ART.get(id);
  if (!art) {
    art = new Image();
    art.src = asset(`assets/clothes/pet/${id}.png`);
    HAT_ART.set(id, art);
  }
  if (!art.complete || !art.naturalWidth) return null;
  const k = img.src + "|" + id;
  if (HATS.has(k)) return HATS.get(k);
  const W = img.width,
    H = img.height,
    [c, g] = mk(W, H),
    ox = Math.round(s[0]) - it.at[0],
    oy = Math.round(s[1]) - it.at[1];
  g.drawImage(img, 0, 0);
  const under = g.getImageData(0, 0, W, H).data;
  g.clearRect(0, 0, W, H);
  g.drawImage(art, ox, oy);
  const d = g.getImageData(0, 0, W, H),
    p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const [r, gg, b, a] = [under[i], under[i + 1], under[i + 2], under[i + 3]];
    if (a > 40 && ((r > 110 && gg < r * 0.55) || (r > 190 && gg > 140 && b > 100))) p[i + 3] = 0;
  }
  g.putImageData(d, 0, 0);
  HATS.set(k, c);
  return c;
}
const loaded = im => im.complete !== false && im.width > 0;

export function ashFrame(img, getSrc, flip, t, ph) {
  if (!reaching(t, ph) || !REACH) return null;
  const s = spotOf(img),
    m = KEY.exec(img.src);
  if (!s || BUSY.test(m[1])) return null;
  const src = getSrc();
  if (!src?.width) return null;
  let per = SWAP.get(src);
  if (!per) SWAP.set(src, (per = {}));
  const pk = flip ? "l" : "r";
  if (per[pk]) return per[pk];
  const k = `${m[1]}/${m[2]}`,
    [, hy, , x0, y0, x1] = s,
    cut = Math.round(hy) + CUT,
    W = src.width,
    H = src.height,
    [c, g] = mk(W, H);
  g.drawImage(src, 0, 0);
  // take the drawn Ash's head and shoulders out...
  const mask = oldAsh(img, s, k, cut),
    w = x1 - x0,
    d = g.getImageData(0, 0, W, H),
    p = d.data;
  for (let i = 0; i < mask.length; i++) if (mask[i]) p[((y0 + ((i / w) | 0)) * W + x0 + (i % w)) * 4 + 3] = 0;
  g.putImageData(d, 0, 0);
  // ...and put the reaching one in its place (mirrored when that fits her better)
  const at = placeOf(img, s, k);
  if (at) {
    g.save();
    if (at.f < 0) {
      g.translate(at.x + REACH.width, 0);
      g.scale(-1, 1);
      g.drawImage(REACH, 0, 0, REACH.width, at.rows, 0, at.y, REACH.width, at.rows);
    } else g.drawImage(REACH, 0, 0, REACH.width, at.rows, at.x, at.y, REACH.width, at.rows);
    g.restore();
  }
  // (her piece stays on her head: the reaching Ash is lined up by her head, so it goes back on over her)
  const hat = src.pet && ashHat(img, src.pet);
  if (hat) g.drawImage(hat, 0, 0);
  let out = c;
  if (flip) {
    const [fc, fg] = mk(W, H);
    fg.translate(W, 0);
    fg.scale(-1, 1);
    fg.drawImage(c, 0, 0);
    out = fc;
  }
  if (src.fig) out.fig = flip ? { ...src.fig, cx: W - 1 - src.fig.cx, fx: W - 1 - src.fig.fx } : src.fig;
  per[pk] = out;
  return out;
}

// The strand, over Ember's frame img drawn at (px, py) (W wide, mirrored when flip), at scene time t; ph is the
// climber's own phase so two Embers don't move together.
export function drawAsh(g, img, px, py, flip, t, ph) {
  const p = visit(t, ph);
  if (p < 0) return;
  const s = spotOf(img);
  if (!s) return;
  const W = img.width,
    X = x => (flip ? px + W - 1 - x : px + x),
    dot = (x, y, c) => {
      g.fillStyle = c;
      g.fillRect(Math.round(X(x)), Math.round(py + y), 1, 1);
    };
  const [hx, hy, f] = s,
    pounce = swipe(p),
    // (the tip of her raised paw where the reaching Ash goes on this frame; about there if she isn't placed yet)
    at = REACH && !BUSY.test(KEY.exec(img.src)[1]) && placeOf(img, s, KEY.exec(img.src).slice(1).join("/")),
    tip = at
      ? [at.x + (at.f > 0 ? TIP[0] : REACH.width - 1 - TIP[0]), at.y + TIP[1]]
      : [hx + f * (REL[0] + 4 + TIP[0]), hy + REL[1] + TIP[1]];
  // its path, from Ember's front (x towards her side of Ash): in high from in front of her, over her head, down
  // to hover just over the tip of Ash's raised paw while she bats at it, then off behind and away on the wind
  const K = [
      [0, hx + f * 30, hy - 22],
      [0.42, hx + f * 2, hy - 20],
      [0.52, tip[0] - f * 4, tip[1] + 0.5],
      [0.74, tip[0] - f * 5, tip[1] + 0.5],
      [1, hx - f * 36, hy - 25]
    ],
    j = Math.max(
      1,
      K.findIndex(k => k[0] >= p)
    ),
    [a, b] = [K[j - 1], K[j]],
    u = Math.min(1, Math.max(0, (p - a[0]) / (b[0] - a[0]))),
    v = u * u * (3 - 2 * u),
    cx = a[1] + (b[1] - a[1]) * v,
    cy = a[2] + (b[2] - a[2]) * v + Math.sin(p * 9 + ph) * 0.6 - pounce * 1.5,
    L = 8;
  // (a thin strand rising gently towards its tail, rippling in the wind)
  let last = null;
  for (let n = 0; n <= L * 2; n++) {
    const q = n / (L * 2),
      xi = Math.round(cx + f * q * L),
      yi = Math.round(cy - q * 2.5 + Math.sin(t * 7 - q * 5 + ph) * 0.9 * q);
    if (last && last[0] === xi && last[1] === yi) continue;
    dot(xi, yi, q > 0.75 ? THREAD_DK : THREAD);
    last = [xi, yi];
  }
}
