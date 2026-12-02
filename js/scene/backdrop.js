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
function makeLayers(w, h) {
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
function drawSky(g, w, h, u) {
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
function drawCloud(g, x, y, s, seed) {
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

/* ---------- generated art (PixelLab): the valley backdrop, a near treeline and two granite textures ----------
   Each loads in the background; until it has, the painted version above (and the painted rock below) stands in. */
const ART = { themeTok: 0 },
  CLOUD_N = 3,
  TENT_UP = 9;
/* maps with their own art: the folder of their backdrop, rock, ledge and ground, and whether their heights carry snow */
const THEMES = { canyon: { dir: "assets/themes/canyon/", snow: false } };
let loadTheme = () => {};
(function loadArt() {
  const pixels = im => {
      const [, g] = mk(im.width, im.height);
      g.drawImage(im, 0, 0);
      return { w: im.width, h: im.height, d: g.getImageData(0, 0, im.width, im.height).data };
    },
    rgb = (p, x, y) => {
      const i = (y * p.w + x) * 4;
      return `rgb(${p.d[i]},${p.d[i + 1]},${p.d[i + 2]})`;
    },
    load = (src, fn) => {
      const im = new Image();
      im.onload = () => fn(im);
      im.src = src;
    };
  // high on the mountain the same art turns wintry: moss and grass (green-dominant pixels) become snow by brightness,
  // and the rock is cooled halfway to a blue-grey of its own brightness
  const wintry = d => {
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const r = d[i],
        gr = d[i + 1],
        b = d[i + 2],
        l = r * 0.3 + gr * 0.59 + b * 0.11;
      if (gr > r + 8 && gr > b + 8) {
        const s = l > 110 ? [242, 245, 247] : l > 70 ? [191, 210, 230] : [142, 170, 204];
        d[i] = s[0];
        d[i + 1] = s[1];
        d[i + 2] = s[2];
      } else {
        d[i] = R0(lerp(r, l * 0.86, 0.5));
        d[i + 1] = R0(lerp(gr, l * 0.94, 0.5));
        d[i + 2] = Math.min(255, R0(lerp(b, l * 1.12, 0.5)));
      }
    }
  };
  // the wall's three kinds of rock, bottom to top, all from one painted texture so they share their shapes: warm
  // mossy granite as painted; bare pale granite (the same, greyed and lightened, its moss gone to lichen); and its
  // wintry copy, cold and dark with snow where the moss was. Each carries its average colour, which the wall is
  // pulled toward a little so the climbers stand out against it
  // camp ledges: Camp I as drawn; Camp II with its grass and moss turned to snow and its rock cooled to blue-grey
  // (the ledge's walkable span: the columns whose top lies within a few pixels of the surface, where a tent can stand)
  // the art that belongs to the map being climbed: the backdrop, the wall's rock, the camp ledge and the valley floor.
  // A map with its own art set (THEMES) has these in its own folder; the others use the original ones. Loaded at the
  // start and again whenever the team moves to a mountain on another map; until the new set is in, the old one shows
  loadTheme = id => {
    const th = { snow: true, ...(THEMES[id] || {}) },
      tok = ++ART.themeTok,
      ok = () => tok !== ART.themeTok,
      src = n => asset((THEMES[id] ? THEMES[id].dir : "assets/") + n + ".png");
    FX.noSnow = !th.snow;
    load(src("valley"), im => {
      if (ok()) return;
      const p = pixels(im);
      ART.sky = rgb(p, im.width >> 1, 0);
      // (below the painting: the colour most of its bottom edge has, not one corner pixel, which may be a dark tree)
      const cnt = new Map();
      for (let x = 0; x < p.w; x += 2)
        for (let y = p.h - 4; y < p.h; y++) {
          const i = (y * p.w + x) * 4,
            k = (p.d[i] >> 4) + "|" + (p.d[i + 1] >> 4) + "|" + (p.d[i + 2] >> 4);
          const c = cnt.get(k) || { n: 0, x, y };
          c.n++;
          cnt.set(k, c);
        }
      const top = [...cnt.values()].sort((a, b) => b.n - a.n)[0];
      ART.valleyFoot = top ? rgb(p, top.x, top.y) : rgb(p, 4, p.h - 1);
      ART.valley = im;
    });
    load(src("rock-low"), im => {
      if (ok()) return;
      const lo = pixels(im),
        mid = pixels(im),
        hi = pixels(im);
      if (!th.snow)
        for (let i = 0, d = mid.d; i < d.length; i += 4) d[i + 3] = 0; // (no snow: the middle zone is made below, from both paintings)
      else
        for (let i = 0, d = mid.d; i < d.length; i += 4) {
          const r = d[i],
            g = d[i + 1],
            b = d[i + 2],
            l = r * 0.3 + g * 0.59 + b * 0.11,
            moss = g > r + 6 && g > b + 6,
            v = moss ? l * 0.9 + 50 : l * 0.92 + 38;
          d[i] = Math.min(255, v * 1.02);
          d[i + 1] = Math.min(255, v);
          d[i + 2] = Math.min(255, v * 0.95);
        }
      if (th.snow) wintry(hi.d);
      if (th.snow) {
        const d = hi.d,
          W = hi.w,
          H = hi.h,
          src = lo.d,
          L = k => src[k] * 0.3 + src[k + 1] * 0.59 + src[k + 2] * 0.11;
        for (let y = 2; y < H - 3; y++)
          for (let x = 0; x < W; x++) {
            const k = (y * W + x) * 4;
            if (L(k) > 95 && L(k - W * 4) < 62) {
              const n = 2 + ((x * 7 + y * 3) % 3);
              for (let j = 0; j < n; j++) {
                const q = k + j * W * 4;
                if (L(q) < 62) break;
                const c = j < n - 1 ? [242, 245, 247] : [191, 210, 230];
                d[q] = c[0];
                d[q + 1] = c[1];
                d[q + 2] = c[2];
              }
            }
          }
      }
      const mean = p => {
        let r = 0,
          g = 0,
          b = 0;
        const N = p.w * p.h;
        for (let k = 0; k < N * 4; k += 4) {
          r += p.d[k];
          g += p.d[k + 1];
          b += p.d[k + 2];
        }
        p.mean = [r / N, g / N, b / N];
      };
      for (const p of [lo, mid, hi]) mean(p);
      ART.zones = th.snow ? [lo, mid, hi] : [lo, lo, lo];
      ART.rockLo = lo;
      FX.chunks.clear();
      FX.chunkGen = (FX.chunkGen || 0) + 1;
      // (the top of the mountain has its own painting of the same slabs, iced over; the wintry copy stands in until it loads)
      load(src("rock-high"), im2 => {
        if (ok()) return;
        const ice = pixels(im2);
        mean(ice);
        // (a map without snow: its middle zone is the low and high paintings half and half, so the rock pales on the way up)
        if (!th.snow) {
          for (let i = 0, d = mid.d; i < d.length; i += 4) {
            d[i] = (lo.d[i] + ice.d[i]) >> 1;
            d[i + 1] = (lo.d[i + 1] + ice.d[i + 1]) >> 1;
            d[i + 2] = (lo.d[i + 2] + ice.d[i + 2]) >> 1;
            d[i + 3] = 255;
          }
          mean(mid);
        }
        ART.zones = [lo, mid, ice];
        FX.chunks.clear();
        FX.chunkGen = (FX.chunkGen || 0) + 1;
      });
    });
    // the walkable surface of a platform image: the first opaque row down its middle
    const surface = p => {
      const x = p.w >> 1;
      for (let y = 0; y < p.h; y++) if (p.d[(y * p.w + x) * 4 + 3] > 40) return y;
      return 0;
    };
    load(src("ledge"), im => {
      if (ok()) return;
      const p = pixels(im),
        d = p.d;
      ART.ledgeTop = surface(p);
      // the image came with a ring of logs (an old fire pit) on its grass; it is painted over with the plain grass
      // just to its right
      for (let y = 0; y < 32; y++)
        for (let x = 60; x < 109; x++) {
          const i = (y * p.w + x) * 4,
            j = i + 50 * 4;
          for (let k = 0; k < 4; k++) d[i + k] = d[j + k];
        }
      const top = x => {
        for (let y = 0; y < p.h; y++) if (d[(y * p.w + x) * 4 + 3] > 40) return y;
        return p.h;
      };
      let a = 0,
        b = p.w - 1;
      // (the image's back end may carry a slab of cliff rising well above the ledge: it is cut off where that starts,
      // so only the ledge itself is drawn, its back end against the real wall)
      while (a < p.w && top(a) > ART.ledgeTop + 4) a++;
      let w = a;
      while (w < p.w && top(w) >= ART.ledgeTop - 6) w++;
      b = w - 1;
      while (b > a && top(b) > ART.ledgeTop + 4) b--;
      ART.ledgeWalk = [a, b];
      ART.ledgeW = w;
      // the ground line: the first row of solid grass all along the walkable span (the tufts above it are just grass),
      // which is where the camp's height sits, so feet and the tent stand on the grass, not on the tufts
      let gy = ART.ledgeTop;
      for (; gy < p.h; gy++) {
        let n = 0;
        for (let x = a; x <= b; x++) if (d[(gy * p.w + x) * 4 + 3] > 200) n++;
        if (n >= 0.95 * (b - a + 1)) break;
      }
      ART.ledgeGround = gy;
      const canvasOf = () => {
        const [c, g] = mk(p.w, p.h),
          id = g.createImageData(p.w, p.h);
        id.data.set(d);
        g.putImageData(id, 0, 0);
        return c;
      };
      ART.ledge = canvasOf();
      if (th.snow) wintry(d);
      ART.ledgeSnow = canvasOf();
      FX.camps = {};
    });
    load(src("ground"), im => {
      if (ok()) return;
      const p = pixels(im);
      ART.groundTop = surface(p);
      let y = p.h - 1;
      const full = y => {
        for (let x = 0; x < p.w; x++) if (p.d[(y * p.w + x) * 4 + 3] < 250) return false;
        return true;
      };
      while (y > ART.groundTop && !full(y)) y--;
      ART.ground = im;
      ART.soilAt = y;
      ART.soil = rgb(p, p.w >> 1, y);
      FX.base = null;
    });
  };
  loadTheme(null);
  load(asset("assets/tent.png"), im => {
    ART.tent = im;
    FX.camps = {};
    FX.base = null;
  });
  // the tent going up: eight frames from a flat heap of canvas and poles to (the ninth) the pitched tent above,
  // all on the pitched tent's own canvas
  {
    const fr = [];
    let left = TENT_UP - 1;
    for (let n = 0; n < TENT_UP - 1; n++)
      load(asset(`assets/tent/${n}.png`), im => {
        fr[n] = im;
        if (!--left) ART.tentUp = fr;
      });
  }
  // two tall trees (a broad old spruce and a slender pine), well over twice a climber's height
  ART.trees = [];
  ["tree-a", "tree-b"].forEach((n, t) =>
    load(asset(`assets/${n}.png`), im => {
      ART.trees[t] = im;
      FX.base = null;
    })
  );
  // camp props: a coil of rope, a cooking pot, a lantern and a supply crate
  ART.props = {};
  for (const n of ["coil", "pot", "lantern", "crate"])
    load(asset(`assets/props/${n}.png`), im => {
      ART.props[n] = im;
      FX.base = null;
    });
  // painted clouds (until all are in, the sky's clouds are simple drawn ones)
  {
    const cl = [];
    let left = CLOUD_N;
    for (let i = 0; i < CLOUD_N; i++)
      load(asset(`assets/clouds/${i}.png`), im => {
        cl[i] = im;
        if (!--left) ART.clouds = cl;
      });
  }
  // the dust poof: the generated cloud and its burst-and-fade frames
  ART.poof = Array.from({ length: 7 }, (_, i) => {
    const im = new Image();
    im.src = asset(`assets/poof/${i}.png`);
    return im;
  });
  // the base-camp meadow: a grass-and-soil strip repeated along the valley floor, solid soil below it
  // (solid soil fills in from the strip's deepest row that is opaque all the way across, in that row's colour, so
  // the strip's ragged lower edge never shows the scenery behind it)
})();
// the backdrop is one tall painting: the valley at the bottom, a sea of clouds above it and the high sky above that.
// At base camp its foot stands just under the meadow, in the open part of the screen; as the team climbs the view
// pans up it, through the clouds, so that at the summit its top is at the top of the screen
function valleyY(h, climb) {
  const A = FX.area,
    ab = A ? R0((A.y + A.h) / FX.px) : h,
    V = ART.valley.height,
    foot = ab - 30,
    span = -TOPY + 80;
  return R0(Math.min(0, foot - V + (clamp(climb, 0, span) / span) * (V - foot)));
}
// the backdrop sinks slowly as the team climbs, with its own sky colour above it and mirrored copies either side
// when the view is wider than the picture; the lake sits in the open air left of the cliff
function drawValley(g, w, h, climb) {
  const V = ART.valley,
    y = valleyY(h, climb),
    x0 = R0(FX.ox - V.width * 0.6);
  rect(g, 0, 0, w, Math.max(0, y), ART.sky);
  if (y + V.height < h) rect(g, 0, y + V.height, w, h - y - V.height, ART.valleyFoot);
  // (as many copies as cover the whole view, however wide: on the big screen the view is far wider than five copies
  // reach once the camera has moved along the upper stages, and an unpainted strip kept every old frame, so the
  // confetti and the birds left trails in it)
  for (let k = Math.floor(-x0 / V.width), k1 = Math.floor((w - 1 - x0) / V.width); k <= k1; k++) {
    const x = x0 + k * V.width;
    if (k & 1) {
      g.save();
      g.translate(x + V.width, y);
      g.scale(-1, 1);
      g.drawImage(V, 0, 0);
      g.restore();
    } else g.drawImage(V, x, y);
  }
  // (a painting shorter than the view's depth: under its foot the valley floor's own colour darkens in a few stepped
  // bands into the soil's, like the shadowed depth of the valley, so no flat slab and no mirrored copy shows)
  const y1 = y + V.height;
  if (y1 < h && ART.soil) {
    const a = (ART.valleyFoot.match(/\d+/g) || []).map(Number),
      b = (ART.soil.match(/\d+/g) || []).map(Number),
      N = 6,
      BAND = 10;
    for (let i = 0; i < N; i++) {
      const t = (i + 1) / N,
        c = a.map((v, j) => R0(v + ((b[j] ?? v) - v) * t));
      rect(g, 0, y1 + i * BAND, w, i < N - 1 ? BAND : Math.max(BAND, h - y1 - i * BAND), `rgb(${c})`);
    }
  }
}
// a texture pixel, the texture mirrored at every edge so neighbouring tiles always meet; its outermost pixel ring
// (a flat border line on some generated images) is left out, so a mirror never doubles it into a stripe
function texAt(T, x, y) {
  const m = (v, n) => {
      n -= 2;
      v = ((v % (2 * n)) + 2 * n) % (2 * n);
      return 1 + (v < n ? v : 2 * n - 1 - v);
    },
    i = (m(y, T.h) * T.w + m(x, T.w)) * 4;
  return [T.d[i], T.d[i + 1], T.d[i + 2]];
}
