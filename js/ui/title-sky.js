import { H, W, g } from "./title-fx.js";
import { asset } from "../core/base.js";
/* small pieces of the title's motion (js/ui/title-fx.js): the light by the hour, the map's little climbers, and new
   streaks, flakes and wisps */
export const rnd = (a, b) => a + Math.random() * (b - a);
export function newStreak(x) {
  return {
    x,
    y: Math.floor(rnd(H * (H > W ? 0.06 : 0.08), H * (H > W ? 0.3 : 0.42))),
    len: Math.floor(rnd(22, 46)),
    v: rnd(1.2, 2.6)
  };
}
// a snowflake: far ones small, pale and slow; near ones bright and quicker; all carried right by the wind
// the light at an hour of the day (hours 0–24, blended between these marks; ?tod=night|dawn|day|dusk to try one)
const TOD = [
  [0, "8,12,48", 0.62, "20,26,70", 0.5, 1, 1],
  [4.6, "8,12,48", 0.6, "20,26,70", 0.48, 1, 0.9],
  [6.2, "90,90,170", 0.18, "255,150,110", 0.28, 0.1, 0],
  [8.5, "0,0,0", 0, "0,0,0", 0, 0, 0],
  [17, "0,0,0", 0, "0,0,0", 0, 0, 0],
  [19, "80,60,140", 0.25, "255,120,70", 0.32, 0, 0],
  [20.6, "20,20,70", 0.5, "90,50,110", 0.4, 0.6, 0.3],
  [22, "8,12,48", 0.62, "20,26,70", 0.5, 1, 1],
  [24, "8,12,48", 0.62, "20,26,70", 0.5, 1, 1]
];
const FORCE = { night: 1, dawn: 6.4, day: 12, dusk: 19.2 }[(/[?&]tod=(\w+)/.exec(location.search) || [])[1]];
export function light() {
  const d = new Date(),
    h = FORCE ?? d.getHours() + d.getMinutes() / 60;
  let i = 0;
  while (i < TOD.length - 2 && h >= TOD[i + 1][0]) i++;
  const A = TOD[i],
    B = TOD[i + 1],
    k = Math.max(0, Math.min(1, (h - A[0]) / (B[0] - A[0]))),
    mix = (a, b) =>
      a
        .split(",")
        .map((v, j) => Math.round(+v + (+b.split(",")[j] - v) * k))
        .join(","),
    l = (a, b) => a + (b - a) * k;
  // (a clear colour fades by its alpha alone, so day never tints toward black)
  const c1 = A[2] === 0 ? B[1] : B[2] === 0 ? A[1] : mix(A[1], B[1]),
    c2 = A[4] === 0 ? B[3] : B[4] === 0 ? A[3] : mix(A[3], B[3]);
  return { c1, a1: l(A[2], B[2]), c2, a2: l(A[4], B[4]), stars: l(A[5], B[5]), aurora: l(A[6], B[6]) };
}
// the small climbers of the map (seven frames each: six walking, the seventh standing), drawn with their boots on spot
const MINI = {};
export function miniAt(c) {
  if (!MINI[c]) {
    const im = new Image();
    im.src = typeof asset === "function" ? asset(`assets/maps/mini/${c}.png`) : `assets/maps/mini/${c}.png`;
    MINI[c] = im;
  }
  return MINI[c];
}
export function drawMini(im, [x, y], f) {
  if (!im.complete || !im.naturalWidth) return;
  const fw = im.naturalWidth / 7,
    fh = im.naturalHeight;
  g.drawImage(im, f * fw, 0, fw, fh, Math.round(x - fw / 2), y - fh + 1, fw, fh);
}
export function newFlake(any) {
  const far = Math.random() < 0.6;
  return {
    x: rnd(-20, W),
    y: any ? rnd(0, H) : -2,
    far,
    vy: far ? rnd(4, 7) : rnd(9, 15),
    vx: far ? rnd(2, 4) : rnd(5, 9),
    ph: rnd(0, 6)
  };
}
export function newWisp(x) {
  return {
    x,
    y: Math.floor(rnd(H * (H > W ? 0.42 : 0.58), H * 0.97)),
    len: rnd(16, 34) * (H > W ? 0.75 : 1),
    v: rnd(1.5, 3) * (Math.random() < 0.5 ? 1 : -1),
    th: Math.random() < 0.5 ? 2 : 1
  };
}
const nz = (i, s) => {
  const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
