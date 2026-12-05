import { tt } from "../core/i18n.js";
import { asset } from "../core/base.js";
import { sfx } from "../audio/sfx.js";
import { PF } from "../ui/title.js";
import { FX, HS, IDX_C1, IDX_C2, INK, RM, TOPY } from "./state.js";
import { C, R0, clamp, dot, hash, mk, pdisc, pineSprite, rect, sprites } from "./pixels.js";
import { ART, TENT_UP } from "./art.js";
import { SX, ZONE_HIGH, campDX, peakTop, rockAt, rockEdge, uOf } from "./cliff.js";
import { boltXY } from "./route.js";
import { CLIMB_GEO, CYC_H, CYC_PELV, boxOf } from "./climber-art.js";
import { tone } from "./climber-pose.js";
/* ---------- camps, base camp and the summit ---------- */
// a wooden signpost: a small hand-cut board (notched corners, a lit top edge, grain, a nail at each end) lettered
// in the title screen's 5-pixel font, on a square post that pokes up behind it. `post` is how far the board's right
// end is from the post, `h` the post's height from the ground to the top of the board; snow caps both when asked.
// Returns the picture and where the post's foot is in it.
function signpost(text, h, o = {}) {
  const key = text + "|" + h + "|" + (o.snow ? 1 : 0) + "|" + (o.post ?? "");
  let S = (FX.signs || (FX.signs = new Map())).get(key);
  if (S) return S;
  const tw = PF.width(text),
    bw = tw + 9,
    bh = 11,
    top = 3,
    post = o.post == null ? bw >> 1 : bw - o.post,
    [c, g] = mk(bw + 2, top + h + 1);
  // the post: three pixels of wood between dark edges, lit on the left
  rect(g, post - 2, 1, 5, top + h, INK);
  rect(g, post - 1, 2, 1, top + h - 1, C.woodL);
  rect(g, post, 2, 1, top + h - 1, C.wood);
  rect(g, post + 1, 2, 1, top + h - 1, C.woodD);
  // the board
  const B = (x, y) => x >= 0 && y >= 0 && x < bw && y < bh && !((x === 0 || x === bw - 1) && (y === 0 || y === bh - 1));
  for (let y = 0; y < bh; y++)
    for (let x = 0; x < bw; x++) {
      if (!B(x, y)) continue;
      const edge = !B(x - 1, y) || !B(x + 1, y) || !B(x, y - 1) || !B(x, y + 1);
      let col = edge ? INK : y === 1 ? C.woodL : y === bh - 2 ? C.woodD : C.wood;
      if (!edge && (y === 2 || y === bh - 3) && hash(x * 7 + y, text.length) < 0.3) col = y === 2 ? C.woodL : C.woodD; // grain
      dot(g, 1 + x, top + y, col);
    }
  for (const nx of [2, bw - 3]) dot(g, 1 + nx, top + 5, C.metalD);
  PF.draw(g, text, 1 + ((bw - tw) >> 1) + (tw % 2 ? 0 : 0), top + 3, C.cream, "#3a2412");
  if (o.snow) {
    for (let x = 1; x < bw - 1; x++) {
      const d = hash(x, 31) < 0.35 ? 1 : 0;
      dot(g, 1 + x, top - 1 + d, C.snow);
      if (!d) dot(g, 1 + x, top, C.snowS);
    }
    rect(g, post - 1, 0, 3, 2, C.snow);
    dot(g, post + 1, 1, C.snowS);
  }
  S = { c, fx: post, w: c.width, h: c.height };
  if (FX.signs.size > 40) FX.signs.clear();
  FX.signs.set(key, S);
  return S;
}
// (stood with the post's foot at x, on the ground at y)
function drawSign(g, S, x, y) {
  g.drawImage(S.c, x - S.fx, y - S.h + 1);
}
// a pennant on the breeze: w by h pixels, four frames of a wave running along it, lit where it lifts
export function pennant(w, h, col, key) {
  const K = "pen" + key;
  if (FX[K]) return FX[K];
  const hi = tone(col, 0.3),
    lo = tone(col, -0.3);
  return (FX[K] = [0, 1, 2, 3].map(f => {
    const [c, g] = mk(w, h + 4);
    for (let x = 0; x < w; x++) {
      const k = x / (w - 1),
        ph = x / 2.6 - f * 1.57,
        dy = Math.round(Math.sin(ph) * 1.3 * k),
        half = Math.max(1, Math.round((h / 2) * (1 - k * 0.8)));
      for (let y = -half; y < half; y++) {
        const yy = 2 + (h >> 1) + y + dy,
          edge = y === -half || y === half - 1 || x === w - 1;
        dot(g, x, yy, edge ? INK : Math.cos(ph) > 0.35 ? hi : Math.cos(ph) < -0.5 ? lo : col);
      }
    }
    return c;
  }));
}
// a tent standing on the ground at y: the generated one once it has loaded, the painted one until then. Its base row
// (the groundsheet's bottom and the stakes' feet, the same row in every frame) goes ON the ground row, not above it:
// a pixel higher and the sky shows between the hem and the grass
function drawTent(g, x, y) {
  if (ART.tent) g.drawImage(ART.tent, x, y - boxOf(ART.tent).y1);
  else g.drawImage(sprites().tent, x, y - 12);
}
// a camp shelf jutting from the cliff: the generated ledge (grassy for Camp I, snowy for Camp II) with its walkable
// top at the camp's height and its right end over the rock, or until it loads a painted slab; a sign and, once pitched, a tent
// the ledge as drawn: the image up to where its cliff slab starts, its back end at x=30 over the wall
export const ledgeW = () => (ART.ledge ? ART.ledgeW || ART.ledge.width : 0),
  ledgeL = () => 30 - ledgeW();
function campLayer(k, cy) {
  if (FX.camps[k]) return FX.camps[k];
  // (the buttress under the ledge, painted with the cliff, fills in between the ledge's back end and the wall)
  const x1 = 30,
    x0 = Math.min(-176, ledgeL() - 8),
    y0 = cy - 110,
    y1 = cy + 100,
    [c, g] = mk(x1 - x0, y1 - y0),
    X = x => x - x0,
    Y = y => y - y0,
    snow = k === "c2" && !FX.noSnow;
  if (ART.ledge) {
    const L = snow ? ART.ledgeSnow : ART.ledge,
      W = ledgeW();
    g.drawImage(L, 0, 0, W, L.height, X(ledgeL()), Y(cy - ART.ledgeGround), W, L.height);
  } else
    for (let x = -170; x < x1; x++) {
      const end = x < -160 ? (x + 170) / 10 : 1,
        th = R0((9 + hash(x >> 2, 5) * 4) * end);
      for (let y = 0; y <= th; y++) {
        let col = rockAt(x, cy + y + 400);
        if (y === th) col = C.crack;
        else if (y >= th - 1) col = C.rockD;
        if (y <= 1) col = snow ? (y ? C.snowS : C.snow) : y ? C.moss : C.mossL;
        if (y === 2 && !snow && hash(x, 9) < 0.4) col = C.mossD;
        dot(g, X(x), Y(cy + y), col);
      }
      if (!snow && hash(x, 4) < 0.35) dot(g, X(x), Y(cy - 1), hash(x, 6) < 0.5 ? C.grassL : C.mossH);
    }
  // the ledge waits empty but for its sign: the team pitches its own camp when it gets here
  // (the sign stands at the ledge's far end, before where the tent will go)
  const sx = ART.ledge && ART.ledgeWalk ? ledgeL() + ART.ledgeWalk[0] + 6 : -122;
  drawSign(g, signpost(k === "c1" ? tt("CAMP I") : tt("CAMP II"), 46, { snow }), X(sx), Y(cy));
  return (FX.camps[k] = { c, x0, y0 });
}
// where things go on a camp ledge, from the ledge's walkable span: the tent at the outer end, where each climber
// kneels to work (one at each of its corners) and the tent's door
// (where things go on a camp's ledge: ix the camp, so its spots are in world x; 0 for the ledge's own x)
export function campSpots(ix) {
  const L = ART.ledge,
    T = ART.tent,
    dx = ix ? campDX(ix) : 0;
  const walk0 = (L && ART.ledgeWalk ? ledgeL() + ART.ledgeWalk[0] : -140) + dx,
    tb = T ? boxOf(T) : { x0: 0, x1: 70, y1: 50 },
    tw = tb.x1 - tb.x0;
  // (the tent faces out of the screen, so its door is in the middle; one climber pegs out each corner)
  const tentL = walk0 + 22,
    tentR = tentL + tw;
  return { tentX: tentL - tb.x0, tentR, meWork: tentL + 18, mateWork: tentR - 18, door: tentL + (tw >> 1) };
}
// the tent at stage n of going up: 0 nothing, 1 the canvas and poles in a heap, and so on up to TENT_UP, pitched
export function drawTentRise(g, x, y, n) {
  if (n <= 0) return;
  const T = ART.tent;
  if (n >= TENT_UP || !T || !ART.tentUp) {
    if (n >= TENT_UP) drawTent(g, x, y);
    return;
  }
  g.drawImage(ART.tentUp[n - 1], x, y - boxOf(T).y1);
}
// the ledge's own grass tufts drawn again in front of the tent's base (from just above the ground row down to it), so
// blades stand over the hem the way they would round a tent pitched in grass
function grassFront(g, snow, x0, x1, cy, ox, oy) {
  const L = snow ? ART.ledgeSnow : ART.ledge;
  if (!L || ART.ledgeTop == null) return;
  const r0 = ART.ledgeTop,
    h = ART.ledgeGround - r0 + 1,
    sx = Math.max(0, x0 - ledgeL()),
    w = Math.min(ledgeW(), x1 - ledgeL()) - sx;
  if (w > 0) g.drawImage(L, sx, r0, w, h, ledgeL() + sx + ox, cy - (ART.ledgeGround - r0) + oy, w, h);
}
// dust poofs: the generated cloud bursting and fading over about half a second, its foot at (x,y); until it loads,
// three cream puffs shrinking away
export function poof(x, y, big) {
  FX.poofs.push({ x, y, t0: FX.time, big });
  sfx("pop");
}
export function drawPoofs(g, ox, oy) {
  FX.poofs = FX.poofs.filter(p => FX.time - p.t0 < 0.5);
  for (const p of FX.poofs) {
    const k = (FX.time - p.t0) / 0.5,
      P = ART.poof,
      ok = P && P.every(im => im.complete && im.naturalWidth);
    if (ok) {
      const im = P[Math.min(P.length - 1, Math.floor(k * P.length))],
        b = boxOf(P[0]);
      g.drawImage(im, R0(p.x - ((b.x0 + b.x1) >> 1)) + ox, R0(p.y - b.y1 - 1) + oy);
    } else
      for (const [dx, r] of [
        [-7, 5],
        [0, 7],
        [7, 5]
      ])
        pdisc(g, R0(p.x + dx * (1 + k)) + ox, R0(p.y - 6 - k * 6) + oy, Math.max(1, R0(r * (1 - k))), C.cloud);
  }
}
export function drawCamp(g, k, cy, t, ox, oy) {
  const L = campLayer(k, cy),
    ix = k === "c1" ? IDX_C1 : IDX_C2;
  ox += campDX(ix);
  g.drawImage(L.c, L.x0 + ox, L.y0 + oy);
  const C2 = FX.camp;
  if (!C2 || C2.k !== k) return;
  const S = campSpots(0);
  // the packed tent, set down at the door before it is unpacked
  if (C2.sack && !C2.tent) prop(g, "sack", S.door - 15 + ox, cy + 1 + oy);
  drawTentRise(g, S.tentX + ox, cy + oy, C2.tent);
  if (C2.tent > 0 || C2.sack) {
    const b = ART.tent ? boxOf(ART.tent) : { x0: 0, x1: 70 };
    grassFront(g, k === "c2" && !FX.noSnow, S.tentX + b.x0 - 2, S.tentX + b.x1 + 3, cy, ox, oy);
  }
  // once the tent is up, in front of it: the cooking pot, a lantern at the door and the rope, coiled
  if (C2.tent >= TENT_UP) {
    prop(g, "pot", S.tentR + 4 + ox, cy + 1 + oy);
    prop(g, "lantern", S.door - 18 + ox, cy + 1 + oy);
    prop(g, "coil", S.tentR - 18 + ox, cy + 1 + oy);
  }
}
// a camp prop standing on the ground at y, its left edge at x
export function prop(g, n, x, y) {
  const im = ART.props && ART.props[n];
  if (im) g.drawImage(im, R0(x), R0(y) - im.height);
}
// the base-camp meadow and the near pines, painted once per view width
const BASE_SIGN_X = -139,
  BASE_TENT_X = -264;
// a tree standing on the ground at y, its trunk at x (mirrored when asked)
function tree(g, i, x, y, flip) {
  const T = ART.trees && ART.trees[i];
  if (!T) return;
  const dx = R0(x) - (T.width >> 1),
    dy = R0(y) - T.height;
  if (flip) {
    g.save();
    g.translate(dx + T.width, dy);
    g.scale(-1, 1);
    g.drawImage(T, 0, 0);
    g.restore();
  } else g.drawImage(T, dx, dy);
}
// (kept for the last two views asked for: a split view paints the meadow from two places at once)
export function baseLayer(ox = FX.ox, w = FX.vw) {
  const hit = [FX.base, FX.base2].find(B => B && B.ox === ox && B.w === w);
  if (hit) return hit;
  FX.base2 = FX.base;
  const x0 = -ox - 8,
    x1 = w - ox + 8,
    y0 = -215,
    y1 = 360,
    [c, g] = mk(x1 - x0, y1 - y0),
    X = x => x - x0,
    Y = y => y - y0;
  // distant pines first, then the meadow, then the big pines in front of the cliff foot
  // (once the generated pine is in, the generated treeline behind stands in for these painted ones)
  if (!ART.trees[0])
    for (let x = x0; x < -30; x += 9 + ((hash(x, 1) * 8) | 0)) {
      const h = 22 + ((hash(x, 2) * 26) | 0),
        s = pineSprite(h, x * 7, { l: C.pineL, m: C.pine, d: C.pineD, h: C.pineH });
      g.drawImage(s, X(x) - (s.width >> 1), Y(2 - h));
    }
  // the generated meadow strip, its grass rising a few pixels above the ground line, soil below it
  if (ART.ground) {
    const G = ART.ground,
      gy = -6 - ART.groundTop;
    rect(g, 0, Y(gy + ART.soilAt), x1 - x0, y1 - gy - ART.soilAt, ART.soil);
    for (let x = x0 - (((x0 % G.width) + G.width) % G.width); x < x1; x += G.width) {
      g.drawImage(G, X(x), Y(gy));
    }
    // (below the strip the earth goes on down, a few dithered steps darker, with stones in it: on a phone the space
    // under the ground shows above the question panel, and earth fading to black there read as an empty hole)
    for (let k = 0; k < 3; k++) {
      const yy = Y(gy + ART.soilAt + 6 + k * 10);
      g.fillStyle = `rgba(6,5,9,${(0.14 + k * 0.1).toFixed(2)})`;
      g.fillRect(0, yy, x1 - x0, y1);
      for (let x = (k & 1) * 2; x < x1 - x0; x += 4) g.fillRect(x, yy - 2, 2, 2);
    }
    const [sr, sg, sb] = (ART.soil.match(/\d+/g) || [90, 60, 40]).map(Number),
      sh = k => `rgb(${(sr * k) | 0},${(sg * k) | 0},${(sb * k) | 0})`;
    for (let y = gy + ART.soilAt + 8; y < y1 - 4; y += 3)
      for (let x = x0 + ((hash(y, 11) * 9) | 0); x < x1; x += 7 + ((hash(x, y) * 23) | 0)) {
        if (hash(x * 3, y * 5) > 0.22) continue;
        const sw = 2 + ((hash(x, y + 1) * 3) | 0),
          d = Math.min(1, (y - gy - ART.soilAt) / 40);
        rect(g, X(x), Y(y), sw, 2, sh(0.95 - 0.3 * d));
        rect(g, X(x), Y(y) + 2, sw, 1, sh(0.45 - 0.15 * d));
      }
  } else
    for (let x = x0; x < x1; x++) {
      const top = hash(x >> 1, 3) < 0.3 ? -1 : 0;
      for (let y = top; y < y1; y++) {
        let col =
          y <= 0
            ? C.grassL
            : y < 4
              ? C.grass
              : y < 7
                ? hash(x, y) < 0.5
                  ? C.grass
                  : C.dirt
                : y < 40
                  ? hash(x, y) < 0.08
                    ? C.dirtD
                    : C.dirt
                  : C.dirtD;
        if (y >= 1 && y < 4 && hash(x * 3, y) < 0.12) col = C.mossH;
        dot(g, X(x), Y(y), col);
      }
      if (hash(x, 8) < 0.18) dot(g, X(x), Y(-2), C.grassL);
    }
  // the tent and the camp's signpost at its corner
  // (two tall trees stand behind the camp: the spruce out past the stores, the pine rising over the tent)
  tree(g, 0, X(-360), Y(3), true);
  tree(g, 1, X(-208), Y(3));
  drawTent(g, X(BASE_TENT_X), Y(0));
  drawSign(g, signpost(tt("BASE CAMP"), 57, { post: 7 }), X(BASE_SIGN_X), Y(0));
  // (a supply crate by the tent's far corner, a lantern standing on it, the cooking pot beside it)
  prop(g, "crate", X(-290), Y(1));
  if (ART.props.crate) prop(g, "lantern", X(-287), Y(1 - ART.props.crate.height + 1));
  prop(g, "pot", X(-314), Y(1));
  return (FX.base = { c, x0, y0, ox, w });
}
// the summit's cairn in the middle of the crown, between the two climbers' spots, with the team's flag planted in its
// top; a signpost down the left ridge. (The cache at the cairn's foot is the prize's: js/scene/cache.js)
export const CAIRN_X = SX + 32;
const CAIRN = new Image();
CAIRN.src = asset("assets/cache/cairn.png");
export function drawSummit(g, t, ox, oy) {
  const fx = CAIRN_X,
    gy = R0(peakTop(fx)) + 1,
    fc = FX.flagC || C.red,
    F = pennant(15, 9, fc, "summit" + fc),
    ch = CAIRN.complete && CAIRN.naturalWidth ? CAIRN.height : 0,
    fy = gy - Math.max(0, ch - 3);
  // (the pole first, so the cairn's top stones hold it)
  rect(g, fx + ox - 1, fy - 36 + oy, 3, 37, INK);
  rect(g, fx + ox, fy - 35 + oy, 1, 35, C.metal);
  dot(g, fx + ox, fy - 37 + oy, INK);
  g.drawImage(F[RM.matches ? 0 : Math.floor(t * 6) % 4], fx + 2 + ox, fy - 37 + oy);
  if (ch) g.drawImage(CAIRN, R0(fx - CAIRN.width / 2) + ox, gy - ch + oy);
  // the sign's post stands on the ridge just in from the cliff edge (which leans right near the top), and its board
  // reaches out left over the drop so it never hides the flag
  const sx = Math.max(SX - 62, rockEdge(TOPY) + 6),
    sy = R0(peakTop(sx));
  drawSign(g, signpost(tt("SUMMIT"), 18, { snow: !FX.noSnow, post: 6 }), sx + ox, sy + oy);
}
// the route's hardware: a steel hanger bolted to the rock every few holds all the way up, and on the ones between
// the two climbers a quickdraw (a carabiner on the bolt, a short red sling, and the carabiner the rope runs through)
const QD = [0, 9]; // where the rope runs, from the bolt
// a clipped hook: on the bolt-in-from-the-hold of its index, the rope running through its carabiner
export const hookXY = (ch, i) => {
  const b = boltXY(ch, i);
  return [b[0] + QD[0], b[1] + QD[1]];
};
// the hooks the team has clipped into the wall (FX.hooks: the hold each one is at), where the rope is attached
// (and the quickdraw a fall with no hook hangs from, while they hang on it)
export function drawHook(g, ox, oy) {
  if (!FX.exp) return;
  for (const i of FX.hooks || []) drawHook1(g, ox, oy, i);
  if (FX.runner && !FX.runner.hook) drawHook1(g, ox, oy, FX.runner.i);
}
function drawHook1(g, ox, oy, i) {
  const [bx, by] = boltXY(FX.exp.choice, i),
    x = bx + ox,
    y = by + oy;
  // (it pops in with a little drop when clipped)
  const k = i === FX.hookNew ? clamp((FX.time - (FX.hookAt || 0)) / 0.25, 0, 1) : 1,
    d = -R0(5 * (1 - k) * (1 - k));
  rect(g, x - 2, y - 2, 5, 5, INK);
  rect(g, x - 1, y - 1, 3, 3, C.metal);
  dot(g, x, y, INK);
  rect(g, x - 1, y + 2 + d, 3, 5, INK);
  rect(g, x, y + 2 + d, 1, 5, C.red);
  rect(g, x - 3, y + 6 + d, 7, 8, INK);
  rect(g, x - 2, y + 7 + d, 5, 6, C.gold);
  rect(g, x - 1, y + 8 + d, 3, 4, INK);
  dot(g, x - 2, y + 7 + d, "#fff1cf");
  dot(g, x + 2, y + 12 + d, "#b5741c");
}
// The holds: where the climb puts a hand or a boot, the face's edge has a knob or a nub of its own rock standing out
// (lit on top, dark beneath, snow-capped high up): a knob for each hand to close round, a smaller nub for each boot.
// The climb is the same for both climbers, so they are where each of them grips (see climbAt). Only the near hand's
// and boot's are drawn (each every other hold: the far ones are behind the body), so the edge reads as rough rock,
// not a ladder. None just under a camp's lip, which is the ledge's own rock.
export function holds(g, ox, oy, vy0, vy1) {
  if (!FX.exp || FX.mode !== "game" || !FX.A) return;
  const G = CLIMB_GEO.lumberjack,
    top = Math.min(FX.A.me.N.y, FX.A.mate.N.y);
  const k0 = Math.floor(-(vy1 + 40) / CYC_H / 2) * 2,
    k1 = Math.ceil(-(vy0 - 40) / CYC_H);
  for (let k = k0; k <= k1; k += 2) {
    const base = -k * CYC_H - CYC_PELV;
    for (const [y0, hand] of [
      [base + G.grip[0] + 2, 1],
      [base - CYC_H + G.sole, 0]
    ]) {
      const y = R0(y0);
      if (y > -8 || y < TOPY + 30 || [-IDX_C1 * HS, -IDX_C2 * HS].some(c => y >= c - 2 && y < c + 40)) continue;
      if (y < vy0 - 6 || y > vy1 + 6) continue;
      const e = rockEdge(y),
        snowy = uOf(y) > ZONE_HIGH && !FX.noSnow,
        out = hand ? 3 : 2,
        h = hand ? 3 : 2,
        x = e - out + ox,
        yy = y + oy,
        lit = snowy ? C.snow : "#a08a6c",
        mid = snowy ? C.snowS : "#7d6a52";
      rect(g, x, yy, out + 1, h, mid);
      rect(g, x, yy, out + 1, 1, lit);
      rect(g, x, yy + h, out + 1, 1, "#2a1e16");
      if (hand && y > top - 20) dot(g, x + 1, yy, "#f4f1e8");
    }
  }
}
