import { asset } from "../core/base.js";
import { MAPS } from "../data/content.js";
import { g, st } from "./map-fx.js";
import { climbed, mapDone, nextOn, posOn } from "../rules/route.js";
/* the living map's ground (for js/ui/map-fx.js): the trails and the little climbers' frames, loaded once; the trail
   as a graph with each mountain's stop on it; the route walked to a stop; and the painting read for where the clouds are */
export const SURV = {};
// the trails traced along the footpaths painted in each map (art/tools/trails.py), and each climber at map size
// (six walking frames and a standing one, art/tools/mapart.py)
const TRAILS = {};
export let trailsIn = false;
fetch(asset("assets/maps/trails.json"))
  .then(r => r.json())
  .then(j => {
    Object.assign(TRAILS, j);
    trailsIn = true;
  })
  .catch(() => {});
const MINI = {};
export const mini = c => {
  if (!MINI[c]) {
    const im = new Image();
    im.src = asset(`assets/maps/mini/${c}.png`);
    MINI[c] = im;
  }
  return MINI[c];
};
const trailOf = A =>
  TRAILS[
    (Object.values(MAPS).find(M => M.art.wide === A || M.art.tall === A) || {}).id + "|" + (A.h > A.w ? "tall" : "wide")
  ] || null;
// (a polyline, resampled to a point a pixel)
const dense = pl => {
  const o = [];
  for (let i = 0; i + 1 < pl.length; i++) {
    const [x0, y0] = pl[i],
      [x1, y1] = pl[i + 1],
      n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let k = 0; k < n; k++) o.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  o.push(pl[pl.length - 1]);
  return o;
};
export const R = Math.round,
  hsh = (a, b) => {
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
// the two little climbers: red beanie and plaid, and orange; o outline, s skin, l/L legs
const FIG = [
  [".oooo.", "orrrro", "ossbso", "oRrrRo", "ooRRoo", ".oLLo.", ".oLLo.", ".o.o.."],
  [".oooo.", "oyyyyo", "osssso", "oyYYyo", "ooYYoo", ".oLLo.", ".oLLo.", ".o.o.."]
];
const FCOL = {
  o: "#151018",
  r: "#d33a2c",
  R: "#8e1c18",
  s: "#f0c49a",
  b: "#6a3a1c",
  y: "#f08a2c",
  Y: "#b65a14",
  L: "#2c3f66"
};
function fig(k, step) {
  const rows = FIG[k].slice();
  if (step) rows[7] = ".o..o.";
  return rows;
}
// (drawn at twice the painting's pixel size, so the team reads at a glance)
function drawFig(x, y, k, step, flip) {
  const rows = fig(k, step);
  rows.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch === "." || !FCOL[ch]) return;
      g.fillStyle = FCOL[ch];
      g.fillRect(R(x) + ((flip ? 5 - i : i) - 3) * 2, R(y) + (j - 8) * 2, 2, 2);
    })
  );
}
// the trail as a graph: each edge a curve of points one pixel apart
function curve(a, b, seed) {
  const mx = (a[0] + b[0]) / 2,
    my = (a[1] + b[1]) / 2,
    dx = b[0] - a[0],
    dy = b[1] - a[1],
    L = Math.hypot(dx, dy) || 1,
    k = (hsh(seed, 3) - 0.5) * 0.35 * L;
  const cx = mx - (dy / L) * k,
    cy = my + (dx / L) * k,
    pts = [];
  const n = Math.max(2, Math.ceil(L));
  for (let i = 0; i <= n; i++) {
    const u = i / n,
      v = 1 - u;
    pts.push([v * v * a[0] + 2 * u * v * cx + u * u * b[0], v * v * a[1] + 2 * u * v * cy + u * u * b[1]]);
  }
  return pts;
}
// each mountain's stop on the trail: on the ground at its foot, below its peak (the pin)
export function feet(A) {
  const tr = trailOf(A);
  if (tr) return tr.feet;
  const F = {},
    tall = A.h > A.w;
  for (const [k, [x, y]] of Object.entries(A.pins)) F[k] = [x, Math.min(A.camp[1] - 26, y + A.h * (tall ? 0.2 : 0.3))];
  return F;
}
export const campOf = A => trailOf(A)?.camp || A.camp;
export function graph(t, M, A) {
  const P = feet(A),
    S2 = M.steps,
    E = [],
    cen = ks => [ks.reduce((a, k) => a + P[k][0], 0) / ks.length, ks.reduce((a, k) => a + P[k][1], 0) / ks.length];
  const pos = posOn(t, M === MAPS[st.mi] ? st.mi : 0),
    done = mapDone(t, st.mi),
    next = done ? [] : nextOn(t, st.mi);
  const tr = trailOf(A),
    add = (a, b, state, from, to) => {
      const pl = tr && tr.e[from + ">" + to];
      E.push({ pts: pl ? dense(pl) : curve(a, b, E.length + 7), state, from, to });
    };
  add(campOf(A), P[S2[0][0]], climbed(t, S2[0][0]) ? "walked" : "open", "camp", S2[0][0]);
  for (let k = 0; k + 1 < S2.length; k++) {
    const a = S2[k],
      b = S2[k + 1];
    if (a.length === 1 && b.length === 1) {
      add(P[a[0]], P[b[0]], climbed(t, b[0]) ? "walked" : next.includes(b[0]) ? "open" : "ahead", a[0], b[0]);
      continue;
    }
    const J = tr && tr.J["J" + k] ? tr.J["J" + k].slice() : [(cen(a)[0] + cen(b)[0]) / 2, (cen(a)[1] + cen(b)[1]) / 2];
    const jid = "J" + k,
      past = b.some(x => climbed(t, x));
    for (const x of a)
      add(P[x], J, climbed(t, x) && (past || x === pos) ? (past ? "walked" : "open") : "ahead", x, jid);
    for (const y of b) add(J, P[y], climbed(t, y) ? "walked" : next.includes(y) ? "open" : "ahead", jid, y);
  }
  // (each next stop's way up, from its foot to its banner, so the trail visibly reaches where it leads)
  for (const k of next)
    if (!climbed(t, k) && P[k] && A.pins[k]) {
      const pl = tr && tr.e[k + ">" + k];
      E.push({
        pts: pl ? dense(pl) : curve(P[k], [A.pins[k][0], A.pins[k][1] + 4], k.length * 13),
        state: "open",
        from: k,
        to: k + "^"
      });
    }
  // (and for each mountain climbed, its way up from the foot to the summit)
  for (const k of S2.flat())
    if (climbed(t, k)) {
      const pl = tr && tr.e[k + ">" + k];
      E.push({ pts: pl ? dense(pl) : curve(P[k], A.pins[k], k.length * 13), state: "summit", from: k, to: k });
    }
  return E;
}
// the route the team walked to reach a stop: camp, then each stop, through the junctions
export function routeTo(E, to) {
  const out = [];
  let cur = to;
  for (let guard = 0; guard < 12 && cur !== "camp"; guard++) {
    const e = E.find(e => e.to === cur && e.state !== "summit" && (e.state === "walked" || e.to === to));
    if (!e) break;
    out.unshift(e);
    cur = e.from;
  }
  return out;
}
// (the painting is read once, in slices of rows over several frames, so it never holds up an animation)
export function survey(img, done) {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const W = c.width,
    H = c.height,
    water = [],
    lava = [];
  let y = 0;
  const slice = () => {
    const n = Math.min(24, H - y),
      d = x.getImageData(0, y, W, n).data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i],
        gg = d[i + 1],
        b = d[i + 2],
        p = y * W + i / 4;
      if (gg > 150 && b > 150 && r < 140 && b - r > 60) water.push(p);
      else if (r > 200 && gg > 60 && gg < 200 && b < 90 && r - b > 140) lava.push(p);
    }
    y += n;
    if (y < H) {
      requestAnimationFrame(slice);
      return;
    }
    let glow = null;
    if (lava.length > 200) {
      glow = document.createElement("canvas");
      glow.width = W;
      glow.height = H;
      const gx = glow.getContext("2d"),
        id = gx.createImageData(W, H);
      for (const p of lava) {
        id.data[p * 4] = 255;
        id.data[p * 4 + 1] = 210;
        id.data[p * 4 + 2] = 90;
        id.data[p * 4 + 3] = 255;
      }
      gx.putImageData(id, 0, 0);
    }
    done({ water, glow, w: W });
  };
  slice();
}
