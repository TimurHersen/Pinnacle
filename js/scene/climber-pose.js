import { clamp, lerp, mk } from "./pixels.js";
import { OUTLINE, SKIN, ik } from "./climber-art.js";
// sprite box and the hips' place in it; HANG is where the near hand sits (from the hips) when hanging on a hold
export const SPR = { W: 76, H: 100, hx: 34, hy: 58 },
  HANG = [21, -46],
  LEG = 38;
// a move up the wall over time 0..1: still while the hand reaches (the first 42%), then a smooth heave up
const REACH_PULL = k => {
  if (k < 0.42) return 0;
  const t = (k - 0.42) / 0.58;
  return t * t * (3 - 2 * t);
};
export const POSES = {
  hang: { hn: [21, -46], hf: [19, -36], fn: [13, 22], ff: [10, 11], lean: 14 },
  reachL: { hn: [22, -52], hf: [19, -30], fn: [13, 26], ff: [13, 8], lean: 12, eff: 1 },
  reachR: { hn: [19, -30], hf: [22, -51], fn: [13, 8], ff: [13, 26], lean: 12, eff: 1 },
  pull: { hn: [21, -34], hf: [19, -37], fn: [14, 6], ff: [11, 11], lean: 18, eff: 1, dy: -2 },
  crouch: { hn: [21, -40], hf: [19, -37], fn: [14, 7], ff: [11, 7], lean: 20, eff: 1, dy: 3 },
  jump: { hn: [18, -50], hf: [21, -48], fn: [5, 30], ff: [9, 26], lean: 6, eff: 1, air: 1 },
  mantle: { hn: [24, -18], hf: [22, -20], fn: [16, -2], ff: [8, 27], lean: 34, eff: 1 },
  chalk: { hn: [21, -46], hf: [-3, 3], fn: [13, 22], ff: [10, 11], lean: 14 },
  shake1: { hn: [21, -46], hf: [-6, 13], fn: [13, 22], ff: [10, 11], lean: 14 },
  shake2: { hn: [21, -46], hf: [0, 16], fn: [13, 22], ff: [10, 11], lean: 14 },
  stand: { hn: [7, 10], hf: [-5, 10], fn: [5, 35], ff: [-3, 35], lean: 2 },
  stand2: { hn: [7, 11], hf: [-5, 11], fn: [5, 35], ff: [-3, 35], lean: 2, dy: 1 },
  hop: { hn: [13, -6], hf: [6, -8], fn: [6, 35], ff: [-2, 35], lean: 6, dy: 4 },
  look: { hn: [15, -40], hf: [-5, 10], fn: [5, 35], ff: [-3, 35], lean: -4, up: 1 },
  cheer1: { hn: [9, -50], hf: [-3, -48], fn: [6, 32], ff: [-4, 33], lean: 0, dy: -8, air: 1, joy: 1 },
  cheer2: { hn: [15, -38], hf: [-7, -36], fn: [5, 35], ff: [-3, 35], lean: 0, joy: 1 },
  fall1: { hn: [-13, -38], hf: [18, -34], fn: [-10, 22], ff: [13, 19], lean: -12, oh: 1 },
  fall2: { hn: [-5, -46], hf: [19, -24], fn: [8, 26], ff: [-13, 16], lean: -6, oh: 1 }
};
export function hexRGB(h) {
  const n = parseInt(h.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function tone(h, k) {
  const c = hexRGB(h),
    t = k < 0 ? [20, 12, 10] : [255, 250, 232],
    a = Math.abs(k);
  return (
    "#" +
    c
      .map((v, i) =>
        Math.round(v + (t[i] - v) * a)
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
  );
}
const farOf = p => ({ l: p.m, m: p.d, d: tone(p.d, -0.35), plaid: p.plaid });
export function pixelSprite(L, pose, o) {
  const P = POSES[pose] || POSES.stand,
    { W, H } = SPR,
    out = new Array(W * H).fill(null);
  // a layer: parts painted with explicit light, then one dark outline around the layer's silhouette
  const layer = paint => {
    const b = new Array(W * H).fill(null),
      set = (x, y, c) => {
        x = Math.round(x);
        y = Math.round(y);
        if (x >= 0 && y >= 0 && x < W && y < H && c) b[y * W + x] = c;
      },
      get = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? b[y * W + x] : null);
    // the colour of a lit surface: n is the outward normal (unit-ish), light comes from the upper left
    const shade = (pal, nx, ny, x, y) => {
      const li = -0.6 * nx - 0.8 * ny;
      let k = li > 0.3 ? "l" : li < -0.32 ? "d" : "m";
      if (pal.plaid) {
        const a = (((x | 0) % 4) + 4) % 4 === 0,
          c = (((y | 0) % 4) + 4) % 4 === 1;
        if (a && c) return "#2a1018";
        if (a || c) k = k === "l" ? "m" : k === "m" ? "d" : "d";
      }
      return pal[k];
    };
    // a tapered capsule from (x0,y0) radius r0 to (x1,y1) radius r1
    const cap = (x0, y0, x1, y1, r0, r1, pal) => {
      const dx = x1 - x0,
        dy = y1 - y0,
        L2 = dx * dx + dy * dy || 1e-4,
        R = Math.max(r0, r1) + 1;
      for (let y = Math.floor(Math.min(y0, y1) - R); y <= Math.ceil(Math.max(y0, y1) + R); y++)
        for (let x = Math.floor(Math.min(x0, x1) - R); x <= Math.ceil(Math.max(x0, x1) + R); x++) {
          const t = clamp(((x - x0) * dx + (y - y0) * dy) / L2, 0, 1),
            cx = x0 + dx * t,
            cy = y0 + dy * t,
            r = lerp(r0, r1, t),
            ex = x - cx,
            ey = y - cy,
            d = Math.hypot(ex, ey);
          if (d <= r + 0.1) set(x, y, shade(pal, ex / (r || 1), ey / (r || 1), x, y));
        }
    };
    const ell = (cx, cy, rx, ry, pal, clip) => {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const ex = (x - cx) / rx,
            ey = (y - cy) / ry;
          if (ex * ex + ey * ey <= 1.05 && (!clip || clip(x, y))) set(x, y, shade(pal, ex, ey, x, y));
        }
    };
    paint({ set, get, cap, ell, shade });
    for (let i = 0; i < W * H; i++) {
      const x = i % W,
        y = (i / W) | 0;
      if (b[i]) out[i] = b[i];
      else if (get(x - 1, y) || get(x + 1, y) || get(x, y - 1) || get(x, y + 1)) out[i] = OUTLINE;
    }
  };
  const dy = P.dy || 0,
    hx = SPR.hx,
    hy = SPR.hy + dy,
    fy = SPR.hy + (P.air ? dy : 0),
    a = ((P.lean || 0) * Math.PI) / 180,
    rot = (x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const at = (x, y) => {
    const [u, v] = rot(x, y);
    return [hx + u, hy + v];
  };
  const [sx, sy] = at(1, -23),
    [nx, ny] = at(1, -26),
    [cx, cy] = [nx + 1 + Math.sin(a) * 3, ny - 7 - (P.up ? 0 : 0)];
  const arm = (d, h, far) => {
    const tx = hx + h[0],
      ty = hy + h[1],
      [ex, ey, wx, wy] = ik(sx, sy, tx, ty, 14, 13, ty < sy ? -1 : 1),
      top = far ? farOf(L.top) : L.top,
      sk = far ? farOf(SKIN) : SKIN;
    d.cap(sx, sy, ex, ey, 3.8, 3.2, top);
    d.cap(ex, ey, wx, wy, 3.2, 2.7, top);
    const hx2 = wx + ((wx - ex) / 13) * 2.5,
      hy2 = wy + ((wy - ey) / 13) * 2.5;
    d.cap(wx - ((wx - ex) / 13) * 0.5, wy - ((wy - ey) / 13) * 0.5, hx2, hy2, 1.6, 2.2, sk);
  };
  const leg = (d, f, far) => {
    const tx = hx + f[0],
      ty = fy + f[1],
      [kx, ky, ax, ay] = ik(hx, hy + 2, tx, ty, 17, 17, -1),
      pt = far ? farOf(L.pants) : L.pants,
      bt = far ? farOf(L.boot) : L.boot;
    d.cap(hx, hy + 2, kx, ky, 4.8, 4, pt);
    d.cap(kx, ky, ax, ay, 4, 3.3, pt);
    // a laced hiking boot pointing toward the wall, with a dark sole
    d.cap(ax - 1, ay, ax + 4, ay + 1.5, 3, 2.4, bt);
    for (let x = Math.round(ax) - 3; x <= Math.round(ax) + 6; x++) d.set(x, Math.round(ay) + 3, "#2a1a10");
    d.set(Math.round(ax) + 1, Math.round(ay) - 2, bt.l);
  };
  // far limbs first, a shade darker
  layer(d => {
    arm(d, P.hf, 1);
  });
  layer(d => {
    leg(d, P.ff, 1);
  });
  // the pack: a tall rucksack on the back with a rolled mat on top, a coiled rope and a side pocket
  layer(d => {
    const [p0x, p0y] = at(-10, -4),
      [p1x, p1y] = at(-11, -25);
    d.cap(p0x, p0y, p1x, p1y, 6.5, 7, L.pack);
    const [fx, fy2] = at(-10, -26);
    d.ell(fx, fy2, 6.5, 3, { l: L.pack.m, m: L.pack.d, d: tone(L.pack.d, -0.3) });
    const [r0x, r0y] = at(-16, -31),
      [r1x, r1y] = at(-4, -31);
    d.cap(r0x, r0y, r1x, r1y, 2.6, 2.6, L.roll);
    const [kx, ky] = at(-15, -8);
    for (let k = 0; k < 14; k++) {
      const q = (k / 14) * 6.283;
      d.set(kx + Math.cos(q) * 3.2, ky + Math.sin(q) * 3.6, L.coil);
    }
    const [qx, qy] = at(-6, -6);
    d.ell(qx, qy, 2.5, 3.5, { l: L.pack.m, m: L.pack.d, d: tone(L.pack.d, -0.3) });
  });
  // body: torso, harness and gear, the near leg, scarf
  layer(d => {
    d.cap(hx, hy - 2, sx, sy + 2, 6.8, 8, L.top);
    if (L.zip) {
      for (let k = 0; k < 22; k++) {
        const [x, y] = at(6, -3 - k);
        if (d.get(Math.round(x), Math.round(y))) d.set(x, y, L.top.d);
      }
    }
    // harness: a waist belt with a buckle, and carabiners clipped at the hip
    for (let x = -7; x <= 7; x++) {
      const [u, v] = at(x, 1);
      d.set(u, v, "#34343c");
      const [u2, v2] = at(x, 0);
      if (d.get(Math.round(u2), Math.round(v2))) d.set(u2, v2, "#4a4a54");
    }
    const [bx, by] = at(5, 0);
    d.set(bx, by, "#c7ccd4");
    d.set(bx + 1, by, "#c7ccd4");
    for (let i = 0; i < (o.gear | 0); i++) {
      const [gx, gy] = at(-5 + i * 3, 3),
        c = i % 2 ? "#f2b233" : "#c7ccd4";
      for (let k = 0; k < 4; k++) d.set(gx, gy + k, c);
      d.set(gx + 1, gy + 3, c);
    }
    // a pack strap over the shoulder
    for (let k = 0; k < 16; k++) {
      const [x, y] = at(-2 + k * 0.35, -22 + k * 1.1);
      d.set(x, y, tone(L.pack.d, -0.2));
    }
    leg(d, P.fn, 0);
    if (L.scarf) {
      const fl = o.flap ? 1 : 0;
      d.cap(nx - 4, ny + 1, nx + 4, ny + 1, 2, 2, L.scarf);
      d.cap(nx - 4, ny + 2, nx - 10, ny + 5 + fl, 2, 1.4, L.scarf);
    }
  });
  // the near arm goes over the body but under the head, so a raised arm never hides the face
  layer(d => {
    arm(d, P.hn, 0);
  });
  // head: skull, face in profile, hair or beard, then the beanie
  layer(d => {
    const hr = L.hair;
    if (L.long) {
      d.cap(cx - 3, cy - 2, cx - 6, cy + 14, 4.2, 3.4, hr);
    }
    d.cap(nx, ny + 2, nx + 1, ny - 2, 2.6, 2.6, SKIN); // neck
    d.ell(cx, cy, 6, 7, { l: SKIN.l, m: SKIN.m, d: SKIN.m });
    for (let x = Math.round(cx) - 1; x <= Math.round(cx) + 4; x++)
      if (d.get(x, Math.round(cy) + 6)) d.set(x, Math.round(cy) + 6, SKIN.d);
    // short hair at the back of the head and an ear
    if (!L.long)
      for (let y = cy - 2; y <= cy + 4; y++)
        for (let x = cx - 6; x <= cx - 2; x++)
          if (d.get(Math.round(x), Math.round(y))) d.set(x, y, d.shade(hr, (x - cx) / 6, (y - cy) / 7, x, y));
    if (L.long)
      for (let y = cy - 2; y <= cy + 3; y++)
        for (let x = cx - 6; x <= cx - 1; x++)
          if (d.get(Math.round(x), Math.round(y))) d.set(x, y, d.shade(hr, (x - cx) / 6, (y - cy) / 7, x, y));
    d.set(cx - 1, cy + 1, SKIN.d);
    d.set(cx - 1, cy + 2, SKIN.d);
    d.set(cx - 2, cy + 1, SKIN.m);
    // nose, eye and brow facing the wall
    const ex = cx + 3,
      ey = cy - (P.up ? 2 : 0);
    d.set(cx + 6, cy + 1, SKIN.m);
    d.set(cx + 7, cy + 1, SKIN.d);
    d.set(cx + 6, cy + 2, SKIN.d);
    if (P.oh) {
      d.set(ex, ey - 1, "#ffffff");
      d.set(ex, ey, "#ffffff");
      d.set(ex + 1, ey, OUTLINE);
      d.set(ex + 1, ey - 1, "#ffffff");
    } else if (o.blink || P.eff) {
      d.set(ex, ey, OUTLINE);
      d.set(ex + 1, ey, OUTLINE);
    } else {
      d.set(ex, ey, OUTLINE);
      d.set(ex, ey - 1, OUTLINE);
      d.set(ex + 1, ey - 1, "#ffffff");
    }
    for (let x = ex - 1; x <= ex + 2; x++) d.set(x, ey - 2 - (P.eff ? 0 : 0), hr.d);
    if (L.freck) {
      d.set(cx + 3, cy + 2, SKIN.d);
      d.set(cx + 5, cy + 2, SKIN.d);
    }
    // a full beard over jaw and chin, with the mouth showing through; otherwise just a mouth
    if (L.beard) {
      for (let y = cy + 1; y <= cy + 9; y++)
        for (let x = cx - 2; x <= cx + 7; x++) {
          const inHead = d.get(x, y),
            chin = y > cy + 5 && x >= cx - 1 && x <= cx + 5 - Math.max(0, y - cy - 7) * 2;
          if ((inHead && y >= cy + 3 && x >= cx - 1) || chin)
            d.set(x, y, d.shade(hr, (x - cx - 2) / 6, (y - cy - 3) / 6, x, y));
        }
      for (let x = cx + 4; x <= cx + 6; x++) d.set(x, cy + 4, P.oh || P.joy ? "#5a1a14" : hr.d);
    } else {
      if (P.oh || P.joy) {
        d.set(cx + 5, cy + 4, "#5a1a14");
        d.set(cx + 6, cy + 4, "#5a1a14");
        d.set(cx + 5, cy + 5, "#8c2a1d");
      } else {
        d.set(cx + 5, cy + 4, "#a04a3a");
        d.set(cx + 6, cy + 4, SKIN.d);
      }
    }
    // beanie: a dome over the crown, a ribbed fold-up band, an optional stripe and bobble
    d.ell(cx - 1, cy - 4, 7, 6.5, L.hat, (x, y) => y <= cy - 2);
    for (let x = Math.round(cx) - 7; x <= Math.round(cx) + 6; x++)
      for (let y = Math.round(cy) - 3; y <= Math.round(cy) - 1; y++) {
        if (x > cx + 5 && y > cy - 2) continue;
        d.set(x, y, x & 1 ? L.band.m : L.band.d);
      }
    if (L.stripe)
      for (let x = Math.round(cx) - 7; x <= Math.round(cx) + 5; x++)
        if (d.get(x, Math.round(cy) - 6)) d.set(x, Math.round(cy) - 6, L.stripe);
    if (L.pom) d.ell(cx - 3, cy - 11, 2.6, 2.4, L.pom);
  });
  const [c, g] = mk(W, H);
  for (let i = 0; i < W * H; i++)
    if (out[i]) {
      g.fillStyle = out[i];
      g.fillRect(i % W, (i / W) | 0, 1, 1);
    }
  return c;
}
