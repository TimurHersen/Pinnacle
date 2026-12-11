import { CHK, FX, HS, IDX_C1, IDX_C2, TOPY } from "./state.js";
import { C, R0, clamp, fbm, hash, mk, smooth } from "./pixels.js";
import { ART } from "./art.js";
import { SUM, hasSummit, summitGap, summitRightEnd, summitTop } from "./summit.js";
/* ---------- the cliff: granite blocks, moss low down, snow high up, painted once per chunk ---------- */
// how high up the wall a point is, 0 to 1 (moved by the mountain's snow line: snow lower on the harder mountains)
export const uOf = y => clamp(y / TOPY + (FX.snow || 0), 0, 1);
/* The mountain steps back at each camp. Each stage of the route is a near-vertical face (the climbing frames are
   drawn for a vertical wall, with fingertips and toes on one line), and each camp's ledge sits on top of the face
   below it, its outer tip flush with that face, with the next stage's face rising from its back. So the faces stand
   at FACE[stage]: base camp's under Camp I, Camp I's under Camp II, Camp II's up to the summit, each LEDGE_D further
   in, and each camp is drawn CAMP_DX in from where the ledge art was made to sit. */
export const LEDGE_TIP = -188,
  LEDGE_D = 188,
  FACE = [0, LEDGE_D, 2 * LEDGE_D];
export const campDX = ix => (ix === IDX_C1 ? FACE[0] - LEDGE_TIP : ix === IDX_C2 ? FACE[1] - LEDGE_TIP : 0);
export const stageAt = y => (y >= -IDX_C1 * HS ? 0 : y >= -IDX_C2 * HS ? 1 : 2);
// the face's own wander: slow and small (its slope stays under about a tenth, so a climber's hands and boots both
// reach it), fading to nothing round each camp so the ledges sit square on the faces; over the last stretch it
// leans a little right, so the route runs up into the summit ridge
const nearCamp = y => Math.min(Math.abs(y + IDX_C1 * HS), Math.abs(y + IDX_C2 * HS));
export const edgeL = y =>
  R0(
    ((fbm(y * 0.004 + 3) - 0.5) * 10 + (fbm(y * 0.0015 + 9) - 0.5) * 22) * clamp((nearCamp(y) - 20) / 90, 0, 1) +
      smooth(clamp((y - TOPY - 600) / -600, 0, 1)) * 30
  );
export function rockEdge(y) {
  return edgeL(y) + FACE[stageAt(y)];
}
// the summit: a peak, not a roof. A map with its own summit painting (js/scene/summit.js) stands on that painting's
// top; the others on a drawn one: a gentle ridge rising from where the climbers top out to a small flat crown, where
// the two stand either side of the cairn (route.js restSpot), and the far side dropping away steeply, so the top reads
// as a point against the sky. CROWN is the crown's span from SX.
export const SX = 64 + FACE[2],
  CROWN = [-6, 108],
  // (the slopes are broken into small steps and bulges, so they read as rock and snow, not a ruled line)
  rough = x => Math.round(Math.sin(x * 0.23) * 1.4 + Math.sin(x * 0.071 + 1.3) * 2.2),
  drawnTop = x =>
    TOPY -
    26 +
    (x < SX + CROWN[0]
      ? (SX + CROWN[0] - x) * 0.34 + rough(x)
      : x > SX + CROWN[1]
        ? (x - SX - CROWN[1]) * 1.05 + Math.max(0, rough(x))
        : 0) +
    (hash(x >> 2, 77) < 0.5 ? 0 : 1);
// (past the painting's right end its far slope carries on down, a little steeper than the drawn peak's)
export const peakTop = x => {
  if (hasSummit()) {
    const [ax, ay] = summitAt(),
      y = summitTop(Math.floor(x) - ax);
    if (y != null) return ay + y;
    const e = summitRightEnd();
    if (e && x >= ax + e[0])
      return ay + e[1] + (x - ax - e[0]) * 1.3 + Math.max(0, rough(x)) + (hash(x >> 2, 77) < 0.5 ? 0 : 1);
  }
  return drawnTop(x);
};
// the summit painting's top-left corner in the world
export const summitAt = () => [SX + SUM.def.at[0], TOPY + SUM.def.at[1]];
// (open sky the summit painting leaves below its top, under an overhang: no wall there)
export const openSky = (wx, wy) => {
  if (!hasSummit()) return false;
  const [ax, ay] = summitAt();
  return summitGap(Math.floor(wx) - ax, Math.floor(wy) - ay);
};
// granite as irregular slabs: a jittered Voronoi grid (cells a little wider than tall), each cell lit along its
// upper-left rim and shaded along its lower-right one, with dark cracks between cells; moss or snow on the tops
export function rockAt(wx, wy) {
  const u = uOf(wy),
    cold = u > 0.6 && !FX.noSnow,
    snowy = u > 0.74 && !FX.noSnow,
    pal = cold ? C.cold : C.rock,
    CW = 40,
    CH = 30,
    gx = Math.floor(wx / CW),
    gy = Math.floor(wy / CH);
  let d1 = 1e9,
    d2 = 1e9,
    bx = 0,
    by = 0,
    id = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = gx + i,
        cy = gy + j,
        sx = (cx + 0.15 + hash(cx, cy * 7 + 1) * 0.7) * CW,
        sy = (cy + 0.15 + hash(cx * 3, cy + 5) * 0.7) * CH,
        dx = wx - sx,
        dy = (wy - sy) * 1.15,
        d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        bx = dx;
        by = dy;
        id = cx * 977 + cy;
      } else if (d < d2) d2 = d;
    }
  const e = d2 - d1,
    side = (bx * 0.6 + by) / (d1 + 0.01);
  let c = pal[(hash(id, 3) * 3) | 0];
  if (e < 1.7) c = C.crack;
  else if (e < 3.4 && side < -0.15) c = cold ? C.coldL : e < 2.5 ? C.rockH : C.rockL;
  else if (e < 3.4 && side > 0.3) c = cold ? C.coldD : C.rockD;
  else if (e < 6.5 && side > 0.45) c = cold ? C.coldS : C.rockS;
  else {
    const n = hash(wx * 7 + wy * 13, 11);
    if (n < 0.07) c = cold ? C.coldS : C.rockS;
    else if (n > 0.965) c = cold ? C.coldL : C.rockL;
    // a few fine fractures inside the bigger slabs
    if (hash(id, 12) < 0.3 && Math.abs(bx * 0.9 - by * 0.35 + (hash(id, 13) - 0.5) * 10) < 0.6 && d1 > 5) c = C.rockD;
  }
  // a mossy (or snowy) cap on the top rim of some slabs
  const top = by < 0 && side < -0.35 && e >= 1.7;
  if (top && !snowy && e < 4.5 + hash(wx, id) * 2.5 && hash(id, 5) < 0.5 - u * 0.6)
    c = e < 2.4 ? C.mossL : e < 3.6 ? (hash(wx, 1) < 0.3 ? C.mossH : C.mossL) : hash(wx, wy) < 0.5 ? C.moss : C.mossD;
  if (top && snowy && e < 4 + hash(wx, id) * 3) c = e < 3 ? C.snow : C.snowS;
  return c;
}
// The wall as big irregular slabs (a jittered grid, Voronoi-style): each slab is one kind of rock, by its height on
// the mountain (with a little luck, so the zones meet slab by slab and not along a line), and shows a patch of that
// rock's texture, offset and maybe flipped by the slab's own hash. A soft dark crack runs between slabs. The colours
// are pulled a little toward the rock's average and dimmed, so the wall sits back behind the climbers and the rope.
export const RC_W = 96,
  RC_H = 78,
  ZONE_MID = 0.36,
  ZONE_HIGH = 0.7;
const zoneOf = (u, id) => {
  const z = u + (hash(id, 9) - 0.5) * 0.14;
  return z < ZONE_MID ? 0 : z < ZONE_HIGH ? 1 : 2;
};
function rockCell(wx, wy) {
  const gx = Math.floor(wx / RC_W),
    gy = Math.floor(wy / RC_H);
  let d1 = 1e9,
    d2 = 1e9,
    sx = 0,
    sy = 0,
    id = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = gx + i,
        cy = gy + j,
        px = (cx + 0.2 + hash(cx, cy * 7 + 3) * 0.6) * RC_W,
        py = (cy + 0.2 + hash(cx * 5, cy + 11) * 0.6) * RC_H,
        dx = wx - px,
        dy = (wy - py) * 1.1,
        d = Math.hypot(dx, dy);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        sx = px;
        sy = py;
        id = cx * 7919 + cy * 104729;
      } else if (d < d2) d2 = d;
    }
  const T = ART.zones[zoneOf(uOf(sy), id)],
    fx = hash(id, 2) < 0.5 ? -1 : 1,
    ox = R0((hash(id, 3) - 0.5) * 90),
    oy = R0((hash(id, 4) - 0.5) * 90);
  const tx = clamp(R0((wx - sx) * fx + T.w / 2 + ox), 1, T.w - 2),
    ty = clamp(R0(wy - sy + T.h / 2 + oy), 1, T.h - 2),
    i = (ty * T.w + tx) * 4;
  const e = d2 - d1,
    k = e < 1.3 ? 0.5 : e < 2.6 ? 0.8 : 1,
    m = T.mean;
  // (each slab has its own shade, a touch warmer or cooler, and is lit from the upper left across its face, so
  // neighbouring slabs never read as copies of one texture)
  // (and the face as a whole has broad bands and patches of lighter and darker rock, as strata and weathering give
  // a real cliff, so it never reads as one repeating pattern)
  const band = 0.8 + 0.42 * fbm(wy * 0.0045 + 11) * (0.7 + 0.6 * fbm(wx * 0.012 + wy * 0.002 + 5)),
    sh =
      band *
      (0.84 + hash(id, 21) * 0.26) *
      (1.06 - clamp(((wx - sx) * 0.4 + (wy - sy)) / (RC_H * 1.2), -0.5, 0.5) * 0.16),
    wm = (hash(id, 22) - 0.5) * 14 + (fbm(wy * 0.003 + 2) - 0.5) * 16;
  return [
    ((T.d[i] * 0.74 + m[0] * 0.26) * 0.9 * k * sh + wm) | 0,
    ((T.d[i + 1] * 0.74 + m[1] * 0.26) * 0.9 * k * sh) | 0,
    ((T.d[i + 2] * 0.74 + m[2] * 0.26) * 0.92 * k * sh - wm) | 0
  ];
}
// a map whose rock is one seamless painting (THEMES wall: "tile"): the painting laid over the face as it is, with no
// slabs (cut into slabs, a painting of bedded or fluted rock reads as bricks). It is fixed to the world, so it runs on
// unbroken behind the camps; the face steps LEDGE_D sideways at each camp, so each stage climbs a different part of it.
// Dimmed a touch so the climbers stand out
function tileCell(wx, wy) {
  // (a map with snow: the mossy painting low down, the snowy one high up, meeting in a ragged band where single
  // pixels of each mingle, so the snow line never runs straight)
  const Z = ART.zones,
    z = uOf(wy) + (fbm(wx * 0.021 + wy * 0.013 + 4) - 0.5) * 0.16 + (hash(wx, wy * 3 + 1) - 0.5) * 0.05,
    T = Z[2] !== Z[0] && z > ZONE_MID + 0.08 ? Z[2] : Z[0],
    tx = ((wx % T.w) + T.w) % T.w,
    ty = ((wy % T.h) + T.h) % T.h,
    i = (ty * T.w + tx) * 4,
    k = FX.wallTile.dim ?? 0.92;
  return [(T.d[i] * k) | 0, (T.d[i + 1] * k) | 0, (T.d[i + 2] * k) | 0];
}
/* The near side of the arete. The route runs up the mountain's edge seen side-on, so with nothing left of the face
   the climbers hung against the sky and valley and read as beside the mountain, not on it. A band of the same rock
   in shade stands behind the climbing lane, close to the face's own colours so it reads as the same mountain turning
   away, not a layer laid on it: a gently uneven outer edge, a little darker toward the corner where it meets the lit
   face. It narrows away over the meadow and above each camp ledge, where the climbers and the tent stand in the open,
   and is left out under each camp's plateau, which juts out past the face below it (there the band read as a second
   pillar of rock under the overhang). */
const NEAR_W = 24,
  UNDER = 150; // (how far below a camp's ledge the band stays out from under its plateau)
function nearW(wy) {
  let k = clamp(-wy / 120, 0, 1);
  for (const c of [IDX_C1, IDX_C2]) {
    const dy = wy + c * HS;
    k = Math.min(k, dy > 0 ? clamp((dy - UNDER) / 70, 0, 1) : clamp(-dy / 140, 0, 1));
  }
  return k <= 0 ? 0 : R0(k * (NEAR_W + (fbm(wy * 0.03 + 2) - 0.5) * 10));
}
function nearSide(d, i, wx, wy, L, nb, tex, hex) {
  const u = (L - wx) / nb;
  if (!nb || u > 1) return;
  const b = FX.wallTile ? tileCell(wx, wy) : tex ? rockCell(wx, wy) : hex(rockAt(wx, wy)),
    k = 0.58 + u * 0.12;
  d[i] = (b[0] * k + 16 * (1 - k)) | 0;
  d[i + 1] = (b[1] * k + 18 * (1 - k)) | 0;
  d[i + 2] = (b[2] * k + 30 * (1 - k)) | 0;
  d[i + 3] = 255;
}
export const CHK_X0 = 216,
  chunkX0 = ci => FACE[stageAt(-ci * CHK - 1)];
// (painting a chunk takes ~70 ms, far more than a frame: it is done as a generator, a few rows at a time, by the
// prefetcher between frames; only a chunk needed on screen before it's ready is finished on the spot)
function paintChunk(ci) {
  const it = paintChunkGen(ci);
  let r;
  do r = it.next();
  while (!r.done);
  return r.value;
}
export function* paintChunkGen(ci) {
  // (each chunk starts CHK_X0 left of the route's usual line, far enough out for the pillars under the camps)
  const yTop = -(ci + 1) * CHK,
    x0 = chunkX0(ci),
    // (as far right as the top stage's face reaches, whatever this chunk's stage: the camera follows the climbers
    // across, so a lower stage's wall can be in view out to there, and short of it the backdrop would show through)
    w = FX.wallW + FACE[2] - x0 + LEDGE_D,
    [c, g] = mk(w + CHK_X0, CHK);
  c.x0 = x0;
  c.key = chunkKey();
  if (yTop + CHK < TOPY - 40) return c;
  const id = g.createImageData(w + CHK_X0, CHK),
    d = id.data,
    cache = {},
    tex = ART.rockLo && ART.zones;
  const hex = h =>
    cache[h] || (cache[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  for (let py = 0; py < CHK; py++) {
    if (py && py % 6 === 0) yield;
    const wy = yTop + py,
      L = rockEdge(wy);
    if (wy > 0) continue;
    if (L - x0 >= w) continue;
    const nb = nearW(wy);
    for (let px = Math.max(0, L - nb - x0 + CHK_X0); px < w + CHK_X0; px++) {
      const wx = px - CHK_X0 + x0;
      let col = null,
        v = null;
      if (wy < peakTop(wx) || openSky(wx, wy)) continue;
      if (wx < L) {
        nearSide(d, (py * (w + CHK_X0) + px) * 4, wx, wy, L, nb, tex, hex);
        continue;
      }
      if (wx === L) col = FX.wallTile ? FX.wallTile.ink : C.crack;
      // the generated granite: warm and mossy low down, cold and snowy high up, with a dithered seam between
      else if (tex) {
        v = FX.wallTile ? tileCell(wx, wy) : rockCell(wx, wy);
        if (wx === L + 1) v = v.map(k => (k + (255 - k) * 0.12) | 0);
      } else if (wx <= L + 2)
        col = FX.noSnow
          ? C.rockL
          : uOf(wy) > 0.74 && hash(wy >> 1, 8) < 0.5
            ? C.snow
            : uOf(wy) > 0.6
              ? C.coldL
              : C.rockL;
      else col = rockAt(wx, wy);
      if (FX.noSnow) {
        if (wy - peakTop(wx) < 1) col = C.rockL;
      } else if (wy - peakTop(wx) < 1) col = C.snowS;
      else if (wy - peakTop(wx) < 5) col = C.snow; // snow on the summit ridge (bare rock on a map without snow)
      if (col) v = hex(col);
      const i = (py * (w + CHK_X0) + px) * 4;
      d[i] = v[0];
      d[i + 1] = v[1];
      d[i + 2] = v[2];
      d[i + 3] = 255;
    }
  }
  g.putImageData(id, 0, 0);
  yield;
  // (a painted wall has its own ledges, cracks and plants)
  if (!FX.wallTile) yield* wallFeatures(g, ci, yTop, x0, w);
  return c;
}
/* Over the slabs, each stretch of wall gets a few features of its own, placed by its own hash so they never
   repeat: long cracks running down the face (dark, lit along one side); small ledges sticking out of it, with a tuft
   of grass and the odd flower low down, moss in the middle, snow up high; dark water stains running down from them.
   None in the strip the climbers use (the first CLEAR pixels in from the face), so holds and grips read clearly. */
const CLEAR = 26;
function* wallFeatures(g, ci, yTop, x0, w) {
  const X = wx => wx - x0 + CHK_X0,
    rnd = k => hash(ci * 131 + k, 77),
    col = c => {
      g.fillStyle = c;
    };
  const inRock = (wx, wy) => wx >= rockEdge(wy) + CLEAR && wy <= -2 && wy >= peakTop(wx) + 6 && !openSky(wx, wy);
  // water streaks: wide, soft dark bands running down the face, where water runs after rain
  for (let k = 0; k < (rnd(5) < 0.7 ? 1 + (rnd(6) < 0.4 ? 1 : 0) : 0); k++) {
    const sx = R0(rockEdge(yTop) + CLEAR + 20 + rnd(200 + k) * (w - CLEAR - 80)),
      sw = 6 + R0(rnd(201 + k) * 14),
      a = 0.1 + rnd(202 + k) * 0.12;
    for (let py = 0; py < CHK; py++) {
      if (py % 16 === 15) yield;
      const wy = yTop + py,
        wob = R0((fbm(wy * 0.03 + k * 7 + ci) - 0.5) * 6);
      for (let q = 0; q < sw; q++) {
        const wx = sx + q + wob;
        if (!inRock(wx, wy)) continue;
        const e = Math.min(q, sw - 1 - q) / (sw / 2);
        g.fillStyle = `rgba(24,20,18,${(a * Math.min(1, e * 2.2)).toFixed(3)})`;
        g.fillRect(X(wx), py, 1, 1);
      }
    }
  }
  // cracks: a main one running the height of the stretch, two pixels wide, branching now and then
  const nc = 1 + ((rnd(1) * 2.4) | 0);
  for (let k = 0; k < nc; k++) {
    yield;
    let wx = R0(rockEdge(yTop) + CLEAR + 10 + rnd(10 + k) * (w - CLEAR - 70)),
      wy = yTop - 2;
    const len = CHK + 4,
      wide = rnd(15 + k) < 0.6;
    for (let j = 0; j < len; j++) {
      wy++;
      if (rnd(40 + k * 97 + j) < 0.3) wx += rnd(60 + k * 31 + j) < 0.5 ? -1 : 1;
      if (!inRock(wx, wy)) continue;
      col("rgba(22,16,13,.9)");
      g.fillRect(X(wx), wy - yTop, wide ? 2 : 1, 1);
      col("rgba(255,240,215,.2)");
      g.fillRect(X(wx) + (wide ? 2 : 1), wy - yTop, 1, 1);
      col("rgba(22,16,13,.35)");
      g.fillRect(X(wx) - 1, wy - yTop, 1, 1);
      if (rnd(80 + k * 13 + j) < 0.04) {
        let bx = wx,
          by = wy;
        for (let q = 0; q < 12 + R0(rnd(90 + j) * 14); q++) {
          by++;
          bx += rnd(91 + j + q) < 0.6 ? 1 : 0;
          if (inRock(bx, by)) {
            col("rgba(22,16,13,.75)");
            g.fillRect(X(bx), by - yTop, 1, 1);
          }
        }
      }
    }
  }
  yield;
  // ledges, and what grows (or settles) on them
  const nl = rnd(2) < 0.75 ? 1 + (rnd(4) < 0.4 ? 1 : 0) : 0;
  for (let k = 0; k < nl; k++) {
    yield;
    const wy = yTop + 12 + R0(rnd(100 + k) * (CHK - 30)),
      e = rockEdge(wy),
      wx = R0(e + CLEAR + 4 + rnd(110 + k) * Math.max(20, w - CLEAR - 110)),
      lw = 18 + R0(rnd(120 + k) * 28);
    if (!inRock(wx, wy) || !inRock(wx + lw, wy)) continue;
    const u = uOf(wy),
      snowy = u > ZONE_HIGH && !FX.noSnow,
      mid = u > ZONE_MID,
      y = wy - yTop,
      x = X(wx);
    col("rgba(20,14,10,.5)");
    g.fillRect(x + 1, y + 4, lw, 3); // the shadow it throws
    col(snowy ? "#6e7a8c" : "#5e4e3c");
    g.fillRect(x, y + 1, lw, 3); // the lip
    col(snowy ? "#c8d2de" : "#a99272");
    g.fillRect(x, y, lw, 1);
    col(snowy ? "#9aa6b8" : "#86705a");
    g.fillRect(x, y + 1, lw, 1);
    col("rgba(20,14,10,.6)");
    g.fillRect(x, y + 4, lw, 1);
    if (snowy) {
      col("#f2f5f7");
      g.fillRect(x + 1, y - 1, lw - 2, 1);
      g.fillRect(x + 3, y - 2, lw - 7, 1);
    } else {
      for (let t = 0; t < lw; t += 2) {
        if (rnd(140 + k * 7 + t) < 0.4) continue;
        const h = 1 + R0(rnd(150 + k + t) * (mid ? 1 : 3));
        col(mid ? "#6f8a4a" : rnd(160 + t) < 0.5 ? "#5c8a3c" : "#7aa84a");
        g.fillRect(x + t, y - h, 1, h);
      }
      if (!mid && rnd(170 + k) < 0.5) {
        col(rnd(171 + k) < 0.5 ? "#f2e48a" : "#e8a0c8");
        g.fillRect(x + R0(lw * 0.6), y - 3, 1, 1);
      }
      // low down, a small bush clinging to the ledge
      if (!mid && rnd(175 + k) < 0.65) {
        const bx = x + 3 + R0(rnd(176 + k) * (lw - 12)),
          bw = 7 + R0(rnd(177 + k) * 5),
          bh = 5 + R0(rnd(178 + k) * 3);
        for (let yy = 0; yy < bh; yy++)
          for (let xx = 0; xx < bw; xx++) {
            const dx = (xx - bw / 2 + 0.5) / (bw / 2),
              dy = (yy - bh + 0.5) / bh,
              r = dx * dx + dy * dy * 1.3;
            if (r > 1) continue;
            col(
              r > 0.75
                ? "#1e3418"
                : dy < -0.55 && dx < 0.2
                  ? "#7aa84a"
                  : rnd(190 + xx * 7 + yy) < 0.5
                    ? "#4c7a34"
                    : "#3c6a2c"
            );
            g.fillRect(bx + xx, y - yy, 1, 1);
          }
      }
    }
    // a dark stain running down from the ledge
    if (rnd(180 + k) < 0.8) {
      const sl = 24 + R0(rnd(181 + k) * 50),
        sx = x + 2 + R0(rnd(182 + k) * (lw - 4));
      for (let j = 0; j < sl; j++) {
        g.fillStyle = `rgba(30,24,20,${(0.26 * (1 - j / sl)).toFixed(3)})`;
        g.fillRect(sx, y + 5 + j, 2 + (j < sl / 2 ? 1 : 0), 1);
      }
    }
  }
}
// what a painted chunk depends on: a chunk painted while any of it was still changing (the mountain's snow line not
// set yet, the map's rock half loaded, its summit not in) is painted again, not kept: one once showed a pale, snowy
// block with straight edges low on Greenvale's wall
export const chunkKey = () => [FX.chunkGen, FX.snow, FX.theme, FX.summit, ART.zonesV, !!FX.wallTile].join("|");
export function chunk(ci) {
  let c = FX.chunks.get(ci);
  if (c && c.key !== chunkKey()) {
    FX.chunks.delete(ci);
    c = null;
  }
  if (c) {
    FX.chunks.delete(ci);
    FX.chunks.set(ci, c);
    return c;
  }
  // (the one the prefetcher is part-way through: finish it; any other: paint it whole)
  const B = FX.build;
  if (B && B.ci === ci && B.gen === FX.chunkGen) {
    let r;
    do r = B.it.next();
    while (!r.done);
    c = r.value;
    FX.build = null;
  } else c = paintChunk(ci);
  FX.chunks.set(ci, c);
  if (FX.chunks.size > 24) FX.chunks.delete(FX.chunks.keys().next().value);
  return c;
}
export const chunkRange = (vy0, vy1) => [
  Math.max(0, Math.floor(-vy1 / CHK)),
  Math.min(Math.ceil(-(TOPY - 40) / CHK), Math.floor(-vy0 / CHK))
];
