import { FX, INK, PXFONT, PXSIZE } from "./state.js";
/* ---------- small maths ---------- */
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  lerp = (a, b, t) => a + (b - a) * t;
export const smooth = k => k * k * (3 - 2 * k);
export function hash(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise1(x) {
  const i = Math.floor(x);
  return lerp(hash(i, 7), hash(i + 1, 7), smooth(x - i));
}
export const fbm = x => noise1(x) * 0.55 + noise1(x * 2.1 + 11) * 0.28 + noise1(x * 4.3 + 23) * 0.17;
export function rng(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function play(ms, fn, ch = "main") {
  return new Promise(res => FX.tw.push({ t0: performance.now(), ms, fn, res, ch, id: ch ? FX.ch[ch] : 0 }));
}
export const wait = (ms, ch) => play(ms, () => {}, ch);

/* ---------- palette: picked from the concept art ---------- */
export const C = {
  sky: ["#2f5fae", "#3567b6", "#3b70be", "#4479c6", "#4f85cd", "#5c92d4", "#6ba0da", "#7cafe0", "#8ebee6", "#a2cdec"],
  cloud: "#f6f4ec",
  cloudS: "#d4e2f0",
  cloudD: "#a9c4e2",
  snow: "#f2f5f7",
  snowS: "#bfd2e6",
  snowD: "#8eaacc",
  far: "#7590c4",
  farL: "#93acd8",
  farS: "#5a76ac",
  farD: "#46609a",
  mid: "#4f7aa4",
  midL: "#6a94ba",
  midS: "#3c6488",
  midD: "#2e5072",
  hill: "#2f6656",
  hillL: "#3f7c62",
  hillS: "#245246",
  pine: "#1f5432",
  pineL: "#36763c",
  pineH: "#5a9a4a",
  pineD: "#123620",
  trunk: "#5a3a22",
  lake: "#3d86c8",
  lakeL: "#79c0ec",
  lakeD: "#2c6aa8",
  rock: ["#9b978e", "#8e8a82", "#a6a298"],
  rockL: "#c2bdb0",
  rockH: "#d6d1c4",
  rockS: "#76726b",
  rockD: "#5b5852",
  crack: "#3a3733",
  cold: ["#a2a6ac", "#959aa2", "#adb1b6"],
  coldL: "#cdd2d8",
  coldS: "#7c828c",
  coldD: "#5e646e",
  moss: "#4e8a2c",
  mossL: "#76b23a",
  mossH: "#a6d64e",
  mossD: "#2f5c1e",
  grass: "#5a9a34",
  grassL: "#86c444",
  dirt: "#6a4a2e",
  dirtD: "#4a3220",
  rope: "#e8792b",
  ropeD: "#9a4414",
  metal: "#c7ccd4",
  metalD: "#7a8396",
  gold: "#f2b233",
  red: "#d23c2a",
  redD: "#8c2a1d",
  cream: "#efe3c4",
  navy: "#0e1222",
  wood: "#9a6a3a",
  woodD: "#5e3e22",
  woodL: "#c48e52"
};

/* ---------- pixel drawing helpers (integer coordinates only) ---------- */
export const R0 = Math.round;
export function rect(g, x, y, w, h, c) {
  g.fillStyle = c;
  g.fillRect(R0(x), R0(y), R0(w), R0(h));
}
export function dot(g, x, y, c) {
  g.fillStyle = c;
  g.fillRect(R0(x), R0(y), 1, 1);
}
// a stepped line between two points (Bresenham)
function pline(g, x0, y0, x1, y1, c) {
  x0 = R0(x0);
  y0 = R0(y0);
  x1 = R0(x1);
  y1 = R0(y1);
  g.fillStyle = c;
  const dx = Math.abs(x1 - x0),
    dy = -Math.abs(y1 - y0),
    sx = x0 < x1 ? 1 : -1,
    sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (let n = 0; n < 4000; n++) {
    g.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) {
      e += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      e += dx;
      y0 += sy;
    }
  }
}
// a filled disc, row by row
export function pdisc(g, cx, cy, r, c) {
  g.fillStyle = c;
  for (let y = -r; y <= r; y++) {
    const hw = R0(Math.sqrt(Math.max(0, r * r - y * y)));
    g.fillRect(R0(cx) - hw, R0(cy) + y, hw * 2 + 1, 1);
  }
}
export const mk = (w, h) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  return [c, g];
};
// a sprite from a character grid, one letter per pixel
function gridSprite(rows, pal) {
  const [c, g] = mk(rows[0].length, rows.length);
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (pal[ch]) dot(g, x, y, pal[ch]);
    })
  );
  return c;
}
// crisp pixel text: drawn with the 8px bitmap face, then every pixel snapped fully on or off; optional 1px outline
function textSprite(text, col = C.cream, out = INK) {
  const key = text + "|" + col + "|" + out;
  let s = FX.text.get(key);
  if (s) return s;
  const [m, mg] = mk(1, 1);
  mg.font = `${PXSIZE}px ${PXFONT}`;
  const w = Math.ceil(mg.measureText(text).width) + 4,
    h = PXSIZE + 2;
  const [c, g] = mk(w, h);
  g.font = `${PXSIZE}px ${PXFONT}`;
  g.textBaseline = "top";
  g.fillStyle = "#fff";
  g.fillText(text, 2, 2);
  const id = g.getImageData(0, 0, w, h),
    d = id.data,
    on = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) on[i] = d[i * 4 + 3] > 110 ? 1 : 0;
  const [o, og] = mk(w, h);
  if (out)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (on[y * w + x]) continue;
        if (
          (x > 0 && on[y * w + x - 1]) ||
          (x < w - 1 && on[y * w + x + 1]) ||
          (y > 0 && on[(y - 1) * w + x]) ||
          (y < h - 1 && on[(y + 1) * w + x])
        )
          dot(og, x, y, out);
      }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on[y * w + x]) dot(og, x, y, col);
  if (FX.text.size > 200) FX.text.clear();
  FX.text.set(key, o);
  return o;
}
// signs are baked into cached layers, so those repaint once the face has loaded
if (document.fonts)
  document.fonts.load(`${PXSIZE}px ${PXFONT}`).then(
    () => {
      FX.text.clear();
    },
    () => {}
  );

/* ---------- small sprites ---------- */
const SP = {};
export function sprites() {
  if (SP.tent) return SP;
  const P = {
    k: INK,
    r: C.red,
    R: C.redD,
    o: C.rope,
    c: C.cream,
    y: C.gold,
    Y: "#b5741c",
    d: "#2a1a14",
    w: C.wood,
    W: C.woodD,
    g: "#8a8a86",
    G: "#5e5a54",
    s: "#c7ccd4",
    S: C.metalD
  };
  SP.tent = gridSprite(
    [
      "...........k............",
      "..........kok...........",
      ".........kocRk..........",
      "........kocrRRk.........",
      ".......kocrrdRRk........",
      "......kocrrdddRRk.......",
      ".....kocrrrdddRRRk......",
      "....kocrrrddddRRRRk.....",
      "...kocrrrrddddRRRRRk....",
      "..kocrrrrdddddRRRRRRk...",
      ".kocrrrrrdddddRRRRRRRk..",
      "kkkkkkkkkkkkkkkkkkkkkkk.",
      "W.....................W."
    ],
    P
  );
  const fl = ["....yy...", "...yoy...", "..yooyy..", "..yoooy..", ".yooyoy..", ".yooyoy.."];
  // a bird on the wing, four beats: wings up, level, down, level
  SP.bird = [
    [".k....k..", "..k..k...", "..kkkkk..", "...kkkko.", "........."],
    [".........", "kk....kk.", "..kkkkk..", "...kkkko.", "........."],
    [".........", ".........", "..kkkkk..", ".kkkkkko.", "kk......."],
    [".........", "kk....kk.", "..kkkkk..", "...kkkko.", "........."]
  ].map(r => gridSprite(r, { k: "#1e2436", o: C.gold }));
  return SP;
}
// a pine: stepped tiers, lit on the left, with a dark rim, on a short trunk
export function pineSprite(h, seed, pal) {
  const w = Math.round(h * 0.56) | 1,
    [c, g] = mk(w, h),
    cx = w >> 1,
    R = rng(seed);
  rect(g, cx - 1, h - 4, 2, 4, C.trunk);
  const tiers = Math.max(2, Math.round(h / 9));
  let top = 0;
  for (let t = 0; t < tiers; t++) {
    const y0 = Math.round(top + ((t * (h - 6)) / tiers) * 0.78),
      y1 = Math.round(((t + 1) * (h - 4)) / tiers);
    for (let y = y0; y <= y1; y++) {
      const k = (y - y0) / Math.max(1, y1 - y0),
        hw = Math.max(
          0,
          Math.round(((t * 0.18 + 0.25 + k * 0.75) * (w / 2 - 1) * (t + 1)) / tiers + (R() < 0.3 ? 1 : 0))
        );
      for (let x = cx - hw; x <= cx + hw; x++) {
        const edge = x === cx - hw || x === cx + hw || y === y1;
        g.fillStyle = edge ? pal.d : x < cx - hw * 0.35 ? (R() < 0.15 ? pal.h : pal.l) : x < cx + 1 ? pal.m : pal.d;
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  dot(g, cx, 0, pal.l);
  return c;
}
