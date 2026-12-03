import { C, R0, hash, mk, noise1, pdisc, pineSprite, rect, rng } from "./pixels.js";
import { ART } from "./art.js";
/* ---------- the valley: screen-space parallax layers, painted once per view size ---------- */
function ridgeH(x, seed, f) {
  return (
    0.5 * (1 - Math.abs(2 * (((x / 97) * f + seed) % 1) - 1)) +
    0.3 * (1 - Math.abs(2 * (((x / 41) * f + seed * 1.7) % 1) - 1)) +
    0.2 * (1 - Math.abs(2 * (((x / 17) * f + seed * 2.3) % 1) - 1))
  );
}
// a mountain range: a jagged ridge line, faces lit or shaded by which way they slope, snow above a ragged
// snowline, and diagonal gullies (rock through the snow, shadow down the faces) so it never reads as stripes
function paintRange(g, w, base, amp, seed, pal, snowAt, peak) {
  const hx = X => {
    let v = ridgeH(X + 400, seed, 1) * amp;
    if (peak) {
      const d = Math.min(1, Math.abs(X - peak.x) / peak.w);
      v = Math.max(v, peak.h * Math.pow(1 - d, 1.25) + ridgeH(X, seed + 0.3, 2.6) * amp * 0.3);
    }
    return v;
  };
  const H = g.canvas.height,
    hs = new Float32Array(w + 8);
  for (let x = 0; x < w + 8; x++) hs[x] = hx(x - 4);
  for (let x = 0; x < w; x++) {
    const hh = hs[x + 4],
      top = R0(base - hh),
      lit = hs[x + 7] >= hs[x + 1];
    for (let y = Math.max(0, top); y < H; y++) {
      const alt = base - y,
        gl = hash(Math.floor((x + (lit ? -1 : 1) * (y - top) * 0.7) / 3), (seed * 31) | 0);
      let col = lit ? pal.l : pal.s;
      if (gl < 0.14 && y - top > 2) col = lit ? pal.m : pal.d;
      if (snowAt != null && alt > snowAt + (noise1(x * 0.15 + seed * 9) - 0.5) * amp * 0.25) {
        col = lit ? C.snow : C.snowS;
        if (gl < 0.16 && y - top > 3) col = lit ? C.snowS : C.snowD;
      }
      if (alt < snowAt * 0.3 && hash(x, y) < 0.5) col = pal.m;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
      if (alt < -4) {
        g.fillStyle = pal.m;
        g.fillRect(x, y, 1, H - y);
        break;
      }
    }
  }
}
function paintForest(g, w, base, pal, seed, minH, maxH, step) {
  const R = rng(seed);
  rect(g, 0, base, w, g.canvas.height - base, pal.d);
  for (let x = -6; x < w + 6; x += step + ((R() * step * 0.6) | 0)) {
    const h = minH + ((R() * (maxH - minH)) | 0),
      s = pineSprite(h, seed + x, pal);
    g.drawImage(s, x - (s.width >> 1), base - h + 3);
  }
}
export function makeLayers(w, h) {
  const L = [],
    layer = (hgt, fn, par, y0) => {
      const [c, g] = mk(w, hgt);
      fn(g);
      L.push({ c, par, y0 });
    };
  // far range with one big snowy mountain, like the concept's backdrop
  layer(
    h,
    g =>
      paintRange(g, w, R0(h * 0.64), h * 0.16, 0.13, { l: C.farL, s: C.farS, m: C.far, d: C.farD }, h * 0.13, {
        x: R0(w * 0.34),
        w: w * 0.3,
        h: h * 0.44
      }),
    0.04,
    0
  );
  // mid range: darker, bluer, less snow
  layer(
    h,
    g => paintRange(g, w, R0(h * 0.74), h * 0.14, 0.61, { l: C.midL, s: C.midS, m: C.mid, d: C.midD }, h * 0.11, null),
    0.07,
    0
  );
  // the lake and the far forest shore
  layer(
    h,
    g => {
      const y = R0(h * 0.78);
      rect(g, 0, y, w, h - y, C.lake);
      rect(g, 0, y, w, 1, C.lakeL);
      for (let i = 0; i < w / 5; i++) {
        const x = (hash(i, 4) * w) | 0,
          yy = y + 2 + ((hash(i, 5) * h * 0.06) | 0);
        rect(g, x, yy, 2 + ((hash(i, 6) * 6) | 0), 1, hash(i, 7) < 0.5 ? C.lakeL : C.lakeD);
      }
      paintForest(g, w, R0(h * 0.77), { l: C.hillL, m: C.hill, d: C.hillS, h: C.pineL }, 5, 8, 15, 5);
    },
    0.11,
    0
  );
  // near forest, darker and bigger trees
  layer(
    h,
    g => paintForest(g, w, R0(h * 0.9), { l: C.pineL, m: C.pine, d: C.pineD, h: C.pineH }, 9, 16, 30, 8),
    0.17,
    0
  );
  return L;
}
export function drawSky(g, w, h, u) {
  const n = C.sky.length,
    shift = R0(u * 2.5);
  for (let i = 0; i < n; i++) {
    const y0 = R0((i * h * 0.75) / n);
    rect(g, 0, y0, w, h - y0, C.sky[Math.max(0, i - shift)]);
    // a dithered seam between bands
    if (i > 0) {
      g.fillStyle = C.sky[Math.max(0, i - 1 - shift)];
      for (let x = i & 1; x < w; x += 2) g.fillRect(x, y0, 1, 1);
    }
  }
}
// fluffy pixel clouds: a stack of discs, lit on top, with a soft blue underside
export function drawCloud(g, x, y, s, seed) {
  if (ART.clouds) {
    const im = ART.clouds[seed % ART.clouds.length];
    g.drawImage(im, x - (im.width >> 1), y - (im.height >> 1));
    return;
  }
  const blobs = [
    [0, 0, 6],
    [7, -3, 8],
    [16, -1, 7],
    [23, 1, 5],
    [-6, 2, 4]
  ].map(([a, b, r], i) => [x + R0(a * s), y + R0(b * s), Math.max(2, R0(r * s * (0.8 + hash(seed, i) * 0.4)))]);
  for (const [bx, by, r] of blobs) pdisc(g, bx, by + 1, r, C.cloudD);
  for (const [bx, by, r] of blobs) pdisc(g, bx, by, r, C.cloudS);
  for (const [bx, by, r] of blobs) pdisc(g, bx - 1, by - 1, r - 1, C.cloud);
  rect(g, x - R0(6 * s), y + R0(4 * s), R0(34 * s), 2, C.cloudS);
}
