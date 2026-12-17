import { asset } from "../core/base.js";
import { FX, TOPY } from "./state.js";
import { R0, clamp, lerp, mk, rect } from "./pixels.js";

/* ---------- generated art (PixelLab): the valley backdrop, a near treeline and two granite textures ----------
   Each loads in the background; until it has, the painted version above (and the painted rock below) stands in. */
export const ART = { themeTok: 0 },
  CLOUD_N = 3,
  TENT_UP = 10;
/* maps with their own art: the folder of their backdrop, rock, ledge and ground, and whether their heights carry snow */
// (wall: "tile" draws the rock as one seamless painting, rock-low.png, instead of granite slabs; ink is the colour of
// the face's outer edge, dim how far the painting is darkened behind the climbers; ownLedge: the ledge was drawn for
// the game, not cut from the original. See the pinnacle-map-art skill)
export const THEMES = {
  canyon: { dir: "assets/themes/canyon/", snow: false, wall: "tile", ink: "#2a0812", dim: 0.92, ownLedge: true },
  // (Greenvale, after the owner's reference pictures, 2026-12-17: the rock is one 256 painting of lavender stone columns
  // with sunlit tops and moss, rock-low.png and rock-high.png the same picture (snow comes from the wintry copy); the
  // backdrop is one wide 688x384 painting, sky, snowy peaks, waterfall and forest, so a desktop view never shows a
  // mirrored copy; the ledge is the old one recoloured into the rock's colours)
  green: {
    dir: "assets/themes/green/",
    snow: true,
    drift: 0.62,
    wall: "tile",
    ink: "#0c1021",
    dim: 0.92,
    ownLedge: true
  },
  jade: { dir: "assets/themes/jade/", snow: false, wall: "tile", ink: "#24301f", dim: 0.92, ownLedge: true },
  frost: {
    dir: "assets/themes/frost/",
    snow: false,
    drift: 0.3,
    wall: "tile",
    ink: "#1d254d",
    dim: 0.92,
    ownLedge: true
  },
  ember: { dir: "assets/themes/ember/", snow: false, wall: "tile", ink: "#090308", dim: 0.92, ownLedge: true },
  aurora: {
    dir: "assets/themes/aurora/",
    snow: false,
    drift: 0.3,
    wall: "tile",
    ink: "#16244b",
    dim: 0.92,
    ownLedge: true
  }
};
export let loadTheme = () => {};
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
    FX.drift = th.drift ?? null; // (from how high up a gust blows spindrift across the face: js/scene/loop.js)
    FX.wallTile = th.wall === "tile" ? th : null;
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
      ART.zonesV = (ART.zonesV || 0) + 1;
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
        ART.zonesV = (ART.zonesV || 0) + 1;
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
      // the original image came with a ring of logs (an old fire pit) on its grass; it is painted over with the plain
      // grass just to its right (a map's own ledge, drawn for the game, has none)
      if (!th.ownLedge)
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
      // (a ledge drawn for the game has grass and shrubs standing well up off it, so only a rise of 12px or more over
      // 16 columns running counts as the cliff at its back; the original keeps its own measure, which its camps fit)
      if (th.ownLedge)
        while (w < p.w && ![...Array(16)].every((_, k) => w + k >= p.w || top(w + k) < ART.ledgeTop - 12)) w++;
      else while (w < p.w && top(w) >= ART.ledgeTop - 6) w++;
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
  // the tent going up: nine frames (spread flat, the pole laid on it, raised in six steps sagging less as it goes,
  // up and taut without its guy lines) before the pitched tent above, all made from the pitched tent itself on its
  // own canvas, so every frame shares its design and its base row (art/tools/tent-stages.py)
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
  // camp props: a coil of rope, a cooking pot, a lantern, a supply crate and the packed tent (its stuff sack)
  ART.props = {};
  for (const n of ["coil", "pot", "lantern", "crate", "sack"])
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
    span = -TOPY + 80,
    t = clamp(climb, 0, span) / span;
  // (a wide, short painting, sky over snowy peaks over the forest: its foot at the meadow at base camp, then it sinks
  // as the team climbs until only the peaks' tops show at the bottom of the view, the sky colour filling above it)
  if (ART.valley.width > V) return R0(foot - V + t * V * 0.5);
  return R0(Math.min(0, foot - V + t * (V - foot)));
}
// the scene's depth, as shares of the camera's movement across (ANIMATION_BIBLE.md "Parallax"): the far valley
// painting slides a quarter as far as the wall, the clouds in front of its peaks a little more, the wall and the
// climbers the whole way. (Until 2026-12-14 the valley slid as far as the wall and the clouds not at all, so a pan
// along the cliff moved the distant mountains with the rock.) Measured from where the view first stood, so the
// painting keeps its place in the picture.
export const PAR = { valley: 0.25, clouds: 0.35 };
export function parX(k) {
  if (FX.oxRef == null) FX.oxRef = FX.ox;
  return FX.oxRef + (FX.ox - FX.oxRef) * k;
}
// the backdrop sinks slowly as the team climbs, with its own sky colour above it and mirrored copies either side
// when the view is wider than the picture; the lake sits in the open air left of the cliff
export function drawValley(g, w, h, climb) {
  const V = ART.valley,
    y = valleyY(h, climb),
    x0 = R0(parX(PAR.valley) - V.width * 0.6);
  rect(g, 0, 0, w, Math.max(0, y), ART.sky);
  // (over a wide painting the sky deepens upward in a few stepped bands, as in the painting itself)
  if (V.width > V.height && y > 0) {
    const c = (ART.sky.match(/\d+/g) || []).map(Number);
    for (let i = 1; i <= 5; i++)
      rect(g, 0, 0, w, Math.max(0, y - i * 22), `rgb(${c.map((v, j) => R0(v * (1 - i * (j === 2 ? 0.03 : 0.06))))})`);
  }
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
