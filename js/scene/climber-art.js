import { S, asset } from "../core/base.js";
import { PORT } from "../ui/portraits.js";
import { CHARS } from "../ui/climber-select.js";
import { R0, clamp, mk } from "./pixels.js";
import { baseOf, between, climbX, loadInb, useOf } from "./inbetween.js";
import { ART } from "./art.js";
import { FACE, edgeL, stageAt } from "./cliff.js";
/* ---------- climbers: side-view explorer sprites ----------
   Human proportions (head about a sixth of the body), seen side-on facing the wall, after the concept sheet.
   Every pose is rasterised once per climber into a grid of hard pixels and cached: each body part is a tapered
   capsule or ellipse lit from the upper left in three tones of its material, then given a dark outline, layer by
   layer (far limbs, pack, body, near limbs, head) so overlapping parts stay readable. Pose spots are in art
   pixels relative to the hips, facing right: hn/hf = near/far hand, fn/ff = near/far foot (ankle), lean tips the
   torso toward the wall in degrees, dy drops the body; feet stay planted unless the frame is airborne. */
export const OUTLINE = "#1c120e";
export const SKIN = { l: "#ffd9b4", m: "#f0b48a", d: "#c47c56" };
// player 1: a bearded lumberjack (red beanie, red-and-black plaid, jeans, brown boots, green pack);
// player 2: yellow bobble beanie, orange jacket, long auburn hair, navy trousers, a tan pack
export const LOOK = {
  me: {
    name: "me",
    top: { l: "#ea4a3c", m: "#c4262a", d: "#7e1418", plaid: 1 },
    sleeve: null,
    pants: { l: "#5574a0", m: "#385682", d: "#22375e" },
    boot: { l: "#b0703c", m: "#7c4622", d: "#4a2812" },
    hat: { l: "#f2564a", m: "#cc2a26", d: "#861a1a" },
    band: { l: "#c02424", m: "#9a1c1c", d: "#661010" },
    hair: { l: "#8e5c32", m: "#66401e", d: "#3e2612" },
    beard: 1,
    pack: { l: "#86a24e", m: "#5e7832", d: "#3a4c1e" },
    roll: { l: "#d8b07a", m: "#a8804a", d: "#6e5028" },
    coil: "#e8792b"
  },
  mate: {
    name: "mate",
    top: { l: "#ffad66", m: "#e8792b", d: "#a8481a" },
    zip: 1,
    pants: { l: "#55678e", m: "#3c4a6a", d: "#262f48" },
    boot: { l: "#9a6a44", m: "#6e4426", d: "#40240f" },
    hat: { l: "#ffe27a", m: "#f2b233", d: "#b5741c" },
    band: { l: "#e8a028", m: "#c4841a", d: "#8a5a10" },
    stripe: "#d23c2a",
    pom: { l: "#ffffff", m: "#efe3c4", d: "#bfb090" },
    hair: { l: "#a84a24", m: "#7a3418", d: "#4a1e0c" },
    long: 1,
    freck: 1,
    scarf: { l: "#5a9ae0", m: "#3c78b4", d: "#24507e" },
    pack: { l: "#d08a4a", m: "#a8682a", d: "#6e4218" },
    roll: { l: "#5aa86a", m: "#3c7a4a", d: "#24502c" },
    coil: "#d23c2a"
  }
};
/* ---------- climber art (PixelLab): east-facing animation frames, mirrored to face west ----------
   Each climber has a climb clip, an idle (breathing) clip, a cheer clip and a front view for the HUD portrait.
   Until every frame has loaded, the painted sprites below stand in. */
// (fall: tipping back off the wall and flailing, its third frame doubles as hanging back in the harness on the rope;
// belay: braced, paying out rope at the waist; yank: dragged a stumbling step forward by a sudden pull on the rope)
export const CLIMBER_ART = { me: "lumberjack", mate: "woman" },
  // (kneel: kneeling with empty hands working at the ground; raise: standing, lifting something overhead. Both made
  // for the tent's set-up at camp, from each climber's own idle frame: art/tools/climber-skeleton.py's method)
  CLIP_N = { climb: 12, idle: 4, cheer: 8, walk: 6, work: 6, fall: 6, belay: 6, yank: 6, kneel: 6, raise: 6 };
export const ART_POSE = {
  hang: ["climb", 0],
  chalk: ["climb", 0],
  shake1: ["climb", 0],
  shake2: ["climb", 1],
  reachR: ["climb", 2],
  jump: ["climb", 3],
  pull: ["climb", 4],
  crouch: ["climb", 5],
  reachL: ["climb", 6],
  mantle: ["climb", 7],
  look: ["idle", 1],
  hop: ["idle", 3],
  yank1: ["yank", 1],
  yank2: ["yank", 2],
  yank3: ["yank", 3],
  yank4: ["yank", 4],
  yank5: ["yank", 5]
};
export const HANG_ART = ["fall", 2]; // hanging back in the harness
const TIE = [70, 58]; // the front of the belt in the climbing frames (where the rope ties in)
// where the rope ties in on every frame of every clip, [x,y] pairs in clip order (the clips' extra frames after their
// own, as loadClimber appends them), measured from the art by art/tools/ties.py; the knot moves with the body
const TIE_GEO = {
  lumberjack: {
    climb: [
      70, 58, 70, 57, 71, 56, 71, 56, 71, 57, 71, 57, 70, 58, 70, 58, 71, 57, 71, 57, 71, 56, 71, 56, 71, 57, 71, 57,
      70, 59, 69, 59, 69, 60, 69, 60, 70, 59, 71, 58, 71, 57, 71, 57, 71, 57, 69, 57, 68, 58, 67, 59, 68, 58, 69, 57,
      70, 57, 71, 57
    ],
    fall: [
      66, 56, 65, 55, 68, 54, 57, 68, 55, 73, 54, 76, 68, 54, 67, 56, 65, 53, 66, 55, 66, 57, 68, 60, 65, 53, 68, 54,
      68, 54, 64, 53, 64, 53, 64, 53, 64, 53, 64, 53, 64, 53, 64, 53, 64, 53
    ],
    idle: [
      55, 54, 54, 53, 54, 52, 54, 54, 55, 54, 55, 54, 54, 54, 52, 54, 51, 54, 51, 54, 52, 55, 53, 54, 55, 54, 55, 54,
      55, 54, 52, 53, 51, 53, 50, 53, 50, 53, 52, 53, 55, 54, 55, 54, 59, 57, 59, 59, 59, 55, 59, 55, 55, 54, 55, 54,
      59, 56, 54, 58, 55, 61, 56, 64, 56, 68, 57, 71, 58, 74, 59, 77, 55, 54, 55, 54, 54, 54, 51, 54, 51, 54, 51, 54,
      51, 54, 54, 54, 55, 54
    ],
    walk: [54, 53, 53, 53, 53, 52, 55, 54, 54, 53, 53, 55],
    belay: [66, 58, 66, 58, 66, 57, 66, 57, 66, 58, 66, 57],
    yank: [66, 58, 68, 55, 73, 55, 76, 60, 75, 61, 73, 60],
    cheer: [75, 68, 75, 67, 73, 60, 70, 62, 71, 63, 71, 64, 73, 63, 75, 68],
    mantle: [71, 62, 72, 53, 74, 39, 79, 34, 84, 37, 87, 37, 85, 38, 78, 53, 78, 53]
  },
  woman: {
    climb: [
      70, 58, 70, 58, 70, 57, 70, 57, 70, 58, 70, 58, 70, 58, 70, 58, 70, 58, 70, 58, 70, 58, 70, 58, 70, 58, 70, 58,
      68, 61, 66, 63, 67, 64, 66, 62, 67, 61, 69, 59, 70, 58, 70, 58, 70, 58, 67, 60, 67, 61, 67, 60, 67, 61, 67, 60,
      69, 58, 70, 58
    ],
    fall: [
      63, 58, 63, 59, 65, 56, 56, 58, 53, 59, 50, 65, 65, 56, 65, 56, 64, 56, 63, 56, 65, 50, 62, 55, 63, 56, 64, 56,
      65, 56, 61, 55, 59, 54, 59, 54, 60, 56, 58, 54, 60, 55, 61, 54, 60, 54
    ],
    idle: [
      53, 55, 52, 56, 52, 53, 52, 55, 53, 55, 53, 55, 51, 55, 51, 55, 51, 55, 51, 55, 51, 55, 53, 55, 53, 55, 53, 55,
      53, 55, 52, 55, 51, 55, 51, 55, 51, 55, 51, 55, 52, 55, 53, 55, 55, 64, 55, 58, 55, 54, 55, 55, 53, 55, 53, 55,
      53, 57, 53, 60, 54, 62, 55, 64, 56, 66, 56, 67, 57, 69, 58, 71, 53, 55, 53, 55, 52, 54, 52, 54, 52, 54, 52, 54,
      52, 54, 53, 54, 53, 55
    ],
    walk: [54, 54, 54, 53, 54, 54, 53, 53, 51, 55, 51, 55],
    belay: [65, 60, 65, 60, 63, 60, 63, 61, 63, 61, 63, 61],
    yank: [63, 59, 62, 58, 63, 57, 72, 60, 74, 65, 73, 64],
    cheer: [73, 67, 73, 66, 71, 65, 70, 65, 70, 66, 71, 68, 71, 68, 73, 67],
    mantle: [71, 63, 70, 54, 69, 53, 74, 48, 80, 48, 83, 50, 79, 51, 77, 52, 76, 52]
  }
};
export const tieOf = (who, k, i) => {
  // (an in-between: the harness eased between its two frames')
  const base = baseOf(k);
  if (base !== k) {
    const [a, b, u] = between(base, i),
      p = tieOf(who, base, a),
      q = tieOf(who, base, b);
    return [R0(p[0] + (q[0] - p[0]) * u), R0(p[1] + (q[1] - p[1]) * u)];
  }
  const a = TIE_GEO[who] && TIE_GEO[who][k];
  return a && a.length > i * 2 + 1 ? [a[i * 2], a[i * 2 + 1]] : TIE;
};
/* Climbing. The clip is twelve frames written as poses on fixed holds (js docs: the climb is built from real grips):
   in each half of the cycle one hand lets go and reaches up two holds, the opposite boot steps up two holds, and the
   body pulls up one hold while all four stay where they are; then the other side. In the frames the body stays put
   and the limbs move, so the game moves the sprite: by nothing while a hand or a boot moves, and up CYC_H pixels over
   the pull (half of it on each of its two frames), so whatever grips the rock stays still on it. The frame and the
   rise come from how far the climber has climbed. Hanging still, they show the whole grip of the last pull (both
   hands and both boots on the rock), never a hand in the air.
   Each frame is set across by its own hand and toes: the wall-side pixel of the hand (the top two-fifths of the figure: a hand held low on the still grip is below its top quarter) and
   of the boot (bottom tenth), each against the rock at its own row, so the whole grip touches the face wherever it
   wanders. The figure goes as far in as the limb furthest from the rock needs, so the other limb and the knees may
   press a little into it, at most KNEE_IN pixels past the knee line (CLIMB_GEO.wall, measured from the base
   climbers' art). Placing by one anchor (the hand, then the toes, then the knee line) always left the other limbs
   in the air; and the reskinned climbers, drawn afresh on the same skeletons, hold their hands elsewhere, so each
   frame is measured from its own picture, not the base's numbers. The knee line also places the pull-up onto a
   ledge (xw), whose frames were fitted to it. */
export const CYC_H = 12,
  CYC_PELV = 58,
  CYC_RISE = [0, 0, 0, 0, 6, 12],
  CLIMB_BOOT = 96;
export const CLIMB_GEO = {
  lumberjack: { wall: [84, 85, 85, 85, 84, 84, 83, 83, 84, 86, 85, 84] },
  woman: { wall: [83, 83, 83, 83, 83, 84, 84, 84, 83, 84, 84, 83] }
};
const KNEE_IN = 4;
// a climbing frame's contact points: [x, row] of the hand's and of the boot's wall-side pixel, measured once
function contactOf(im) {
  if (im.ct) return im.ct;
  if (!loaded(im) || !im.width) return null;
  const b = boxOf(im),
    [, g] = mk(im.width, im.height);
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, im.width, im.height).data,
    h = b.y1 - b.y0,
    far = (y0, y1) => {
      let bx = -1,
        by = y0;
      for (let y = y0; y <= y1; y++)
        for (let x = b.x1; x > bx; x--)
          if (d[(y * im.width + x) * 4 + 3] > 40) {
            bx = x;
            by = y;
            break;
          }
      return [bx, by];
    };
  return (im.ct = [far(b.y0, b.y0 + ((h * 0.4) | 0)), far(b.y1 - ((h / 10) | 0), b.y1)]);
}
// m: how many in-between poses each step has (js/scene/inbetween.js; 0 = the clip's own twelve frames). Returns the
// frame f, the in-between s after it (0 = the frame itself) and how far the sprite has risen
export function climbPhase(y, still, m = 0) {
  const D = -y,
    odd = k => ((k % 2) + 2) % 2;
  // (hanging still: the full grip nearest to where they are, so the pose holds steady through small drifts; settled
  // on that grip exactly, it is the very frame the climb ended on)
  if (still) {
    const k = Math.round(D / CYC_H);
    return { f: odd(k - 1) * 6 + 5, s: 0, rise: k * CYC_H };
  }
  // (on a hold exactly, a climber in motion is at the end of the half just climbed, not the start of the next: the same
  // frame and rise the still grip shows there, so arriving on a hold never flashes the next reach first)
  // (with in-betweens each frame's stretch of the half is shared with its in-betweens, and the sprite's rise eases
  // between the frames' rises instead of stepping 6 px at a time)
  const D1 = D - 1e-6,
    h1 = Math.floor(D1 / CYC_H),
    q = Math.min(6 * (m + 1) - 1, Math.max(0, Math.floor((D1 / CYC_H - h1) * 6 * (m + 1)))),
    sub = Math.floor(q / (m + 1)),
    s = q % (m + 1),
    r0 = CYC_RISE[sub],
    r1 = sub < 5 ? CYC_RISE[sub + 1] : CYC_H;
  return { f: odd(h1) * 6 + sub, s, rise: h1 * CYC_H + Math.round(r0 + ((r1 - r0) * s) / (m + 1)) };
}
// the sprite's top left on the wall for a climber whose body is at y
// (the boots meet the face of the stage the climber is on: just above a camp the boots are still below the ledge's
// level, and the stage there is the one below, whose face lies a whole step further out; taking it put the climber
// in mid-air for their first moves off a camp, then snapped them onto the wall)
export function climbAt(L, y, still) {
  const g = CLIMB_GEO[L.art?.who || CLIMBER_ART[L.name]],
    m = useOf(L.art, "climb"),
    P = climbPhase(y, still, m),
    top = -P.rise - CYC_PELV,
    b = top + CLIMB_BOOT;
  // (an in-between: its own picture, and the knee line eased between its two frames')
  const [k, i] = P.s ? ["climbx", climbX(m, P.f, P.s)] : ["climb", P.f],
    u = P.s ? between("climb", i)[2] : 0,
    wall = g.wall[P.f] + (g.wall[(P.f + 1) % 12] - g.wall[P.f]) * u;
  const st = FACE[stageAt(Math.min(b, y))],
    xw = R0(edgeL(b) + st + 1 - wall),
    im = L.art?.clips?.[k]?.[i],
    c = im && contactOf(im);
  if (!c) return { f: P.f, k, i, im, x: xw, xw, y: top };
  const x = Math.max(...c.map(([lx, ly]) => edgeL(top + ly) + st + 1 - lx));
  return { f: P.f, k, i, im, x: Math.min(x, xw + KNEE_IN), xw, y: top };
}
// where a climbing frame's hand and boot touch the rock, in the world: [[x, y] of the hand, [x, y] of the boot]
export function climbGrip(L, y, still) {
  const P = climbAt(L, y, still),
    c = P.im && contactOf(P.im);
  return c ? c.map(([lx, ly]) => [P.x + lx + 1, P.y + ly]) : null;
}
export const REST_N = 9,
  REST_MS = 1700; // the resting and dangling clips: nine frames each, the rest played once through
export const TUMBLE_N = 8; // a long fall: flailing on a loop, after the dangle's frames in the fall clip
export const SIT_N = 9,
  SIT_DOWN = 0.9,
  SIT_UP = 0.55,
  SIT_AFTER = 1.4; // sitting down to wait on a ledge (after the standing clips)
export const SLUMP_N = 9,
  SLUMP_MS = 1500; // wrong again from the same stance: a slump and a shake of the head
// the pull-up onto a ledge: nine frames on a tall canvas, the first the hanging climb frame, the last standing up
// on top. `hang` is where the climb clip's frame sits in that canvas and `stand` where the idle clip's does.
/* The pull-up onto a ledge: nine frames written as poses from the climb's still grip (hands on the lip) to standing
   on top: the body rises while the boots walk up the face, the arms press out over the lip, a knee and then the
   other foot come onto the ledge, and they stand up. In the frames the body hardly rises (the pose engine keeps it
   near its box), so the game lifts the sprite: each frame's boots are where the planned rise has them (MANTLE_P,
   0 hanging to 1 on the surface) and it comes in over the ledge as planned (MANTLE_F, toward a stand just in from the
   tip). MANTLE_SK: where its first frame sits from the still climb frame, and each frame's sole row and boots' middle. */
export const MANTLE_N = 9,
  MANTLE_P = [0, 0.2, 0.4, 0.57, 0.73, 0.9, 1, 1, 1],
  MANTLE_F = [0, 0, 0.15, 0.42, 0.72, 0.95, 1, 1, 1],
  MANTLE_IN = 20;
// (the pull-up has weight: the frames don't share its time evenly. A beat hanging to gather, the heave and the press
// over the lip slow with the effort, then the knee comes up and they stand quickly)
const MANTLE_W = [1.7, 1.15, 1.3, 1.5, 1.25, 0.85, 0.75, 0.8, 0.9],
  MANTLE_CW = MANTLE_W.reduce((a, w) => (a.push(a[a.length - 1] + w), a), [0]);
export function mantleK(k0) {
  const t = k0 * MANTLE_CW[MANTLE_N];
  let i = 0;
  while (i < MANTLE_N - 1 && MANTLE_CW[i + 1] <= t) i++;
  return Math.min(0.999, (i + (t - MANTLE_CW[i]) / MANTLE_W[i]) / MANTLE_N);
}
const MANTLE_SK = {
  lumberjack: {
    step: [105, 97, 86, 83, 83, 85, 85, 83, 83],
    off: [0, 5],
    sole: [106, 98, 87, 84, 84, 86, 86, 84, 84],
    foot: [76, 75, 72, 72, 78, 80, 80, 76, 76]
  },
  woman: {
    step: [104, 95, 84, 82, 82, 83, 83, 83, 83],
    off: [0, 4],
    sole: [105, 96, 85, 83, 83, 84, 84, 84, 84],
    foot: [76, 78, 76, 72, 76, 79, 78, 76, 76]
  }
};
export const GEST_FAST = 3,
  STAND_N = 9,
  STAND_MS = 2000,
  LAND_N = 5,
  LAND_MS = 900; // standing: a look up the wall, a drink; and up from a hard landing
// the box round a frame's opaque pixels, measured once
// (a picture not in yet, or that failed, gets a stand-in box and is measured again once it's there)
export const loaded = im => !(im instanceof HTMLImageElement) || (im.complete && im.naturalWidth > 0);
export function boxOf(im) {
  if (im.bb) return im.bb;
  if (!loaded(im) || !im.width) return { x0: 30, y0: 8, x1: 66, y1: 95 };
  const [, g] = mk(im.width, im.height);
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, im.width, im.height).data;
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < im.height; y++)
    for (let x = 0; x < im.width; x++)
      if (d[(y * im.width + x) * 4 + 3] > 40) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  return (im.bb = { x0, y0, x1, y1 });
}
// the figure in a frame, measured once: the centre of its pixels (cx, cy), and its boots: the middle of the opaque
// pixels in its lowest rows (fx) and its sole (fy)
export function figOf(im) {
  if (im.fig) return im.fig;
  if (!loaded(im) || !im.width) return { cx: 48, cy: 52, fx: 48, fy: 96 };
  const b = boxOf(im),
    [, g] = mk(im.width, im.height);
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, im.width, im.height).data;
  let sx = 0,
    sy = 0,
    n = 0,
    f0 = 1e9,
    f1 = -1;
  for (let y = b.y0; y <= b.y1; y++)
    for (let x = b.x0; x <= b.x1; x++)
      if (d[(y * im.width + x) * 4 + 3] > 40) {
        sx += x;
        sy += y;
        n++;
        if (y >= b.y1 - 3) {
          f0 = Math.min(f0, x);
          f1 = Math.max(f1, x);
        }
      }
  return (im.fig = n
    ? { cx: sx / n, cy: sy / n, fx: (f0 + f1) / 2, fy: b.y1 + 1 }
    : { cx: im.width / 2, cy: im.height / 2, fx: im.width / 2, fy: im.height });
}
// (the placements that stand a figure on its boots, so a change between them keeps the boots still)
export const footKind = k =>
  k.startsWith("feet:") && !k.startsWith("feet:fall") && !k.startsWith("feet:work") && !k.startsWith("feet:kneel");
export const BLEND_S = 0.24;
// where a standing clip is placed across: its first frame's boots, set where the idle clip's are, so every standing
// clip (breathing, walking, belaying, cheering, stumbling) has the boots on the same spot and switching between them
// never slides the figure; the idle clip itself stays where its middle always put it. (Kneeling to work, and a fall,
// have no boots to stand on: those keep their middle.)
export function clipX(A, k) {
  const C = A.clipX || (A.clipX = {});
  if (C[k] != null) return C[k];
  const f = A.clips[k][0],
    b = boxOf(f);
  if (k === "fall" || k === "work" || k === "kneel") {
    const v = (b.x0 + b.x1) >> 1;
    if (loaded(f)) C[k] = v;
    return v;
  }
  const i0 = A.clips.idle[0],
    bi = boxOf(i0),
    v = figOf(f).fx - (figOf(i0).fx - ((bi.x0 + bi.x1) >> 1));
  // (kept only once both pictures are in, so a frame still loading is measured again later)
  if (loaded(f) && loaded(i0)) C[k] = v;
  return v;
}
// a climbing frame's reaching hand: the rightmost opaque pixel in the top quarter of its figure, and that row
function handOf(im) {
  if (im.hand) return im.hand;
  const b = boxOf(im),
    [, g] = mk(im.width, im.height);
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, im.width, im.height).data,
    y1 = b.y0 + ((b.y1 - b.y0) >> 2);
  let hx = b.x0,
    hy = b.y0;
  for (let y = b.y0; y <= y1; y++)
    for (let x = b.x1; x > hx; x--)
      if (d[(y * im.width + x) * 4 + 3] > 40) {
        hx = x;
        hy = y;
        break;
      }
  return (im.hand = { x: hx, y: hy });
}
// a climbing frame's toes: the rightmost opaque pixel in the lowest quarter of its figure, and that row
function feetOf(im) {
  if (im.feet) return im.feet;
  const b = boxOf(im),
    [, g] = mk(im.width, im.height);
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, im.width, im.height).data,
    y0 = b.y1 - ((b.y1 - b.y0) >> 2);
  let fx = b.x0,
    fy = b.y1;
  for (let y = y0; y <= b.y1; y++)
    for (let x = b.x1; x > fx; x--)
      if (d[(y * im.width + x) * 4 + 3] > 40) {
        fx = x;
        fy = y;
        break;
      }
  return (im.feet = { x: fx, y: fy });
}
// (a climber who changes character keeps the old art on screen until the new one has loaded, then swaps)
function loadClimber(L) {
  const who = CLIMBER_ART[L.name],
    A = { clips: {}, ready: 0, who };
  let left = 1;
  if (!L.art || !L.art.ready) L.art = A;
  const done = () => {
    A.ready = 1;
    if (L.art !== A && CLIMBER_ART[L.name] === who) {
      L.art = A;
      if (typeof PORT !== "undefined") PORT.delete(L);
      if (typeof S !== "undefined") S.hudHtml = null;
    }
  };
  const img = src => {
    left++;
    const im = new Image();
    im.onload = () => {
      if (--left === 0) done();
    };
    im.onerror = im.onload;
    im.src = src;
    return im;
  };
  for (const [k, n] of Object.entries(CLIP_N))
    A.clips[k] = Array.from({ length: n }, (_, i) => img(asset(`assets/climbers/${who}/${k}/${i}.png`)));
  A.front = img(asset(`assets/climbers/${who}/south.png`));
  loadInb(A, who, asset); // (the in-between poses, js/scene/inbetween.js)
  if (--left === 0) done();
  // the extra clips ride at the end of the clips whose placement they share: both rests after the climb's frames
  // (hand up as in frame 3, then as in frame 7), the dangle after the fall's
  const extra = (dir, n, done) => {
    const fr = [];
    let k = n;
    for (let i = 0; i < n; i++) {
      const im = new Image();
      im.onload = () => {
        if (!--k) done(fr);
      };
      im.src = asset(`assets/climbers/${who}/${dir}/${i}.png`);
      fr.push(im);
    }
  };
  extra("dangle", REST_N, a =>
    extra("tumble", TUMBLE_N, b => {
      A.clips.fall.push(...a, ...b);
      A.dangle = 1;
      A.tumble = 1;
    })
  );
  extra("rest", REST_N, a => {
    A.clips.climb.push(...a);
    A.rest = 1;
    extra("yes", REST_N, b => {
      A.clips.climb.push(...b);
      A.yes = 1;
    });
  });
  extra("mantle", MANTLE_N, a => {
    A.mantle = a;
    A.mantleAt = MANTLE_SK[who];
  });
  extra("look", STAND_N, a =>
    extra("drink", STAND_N, b =>
      extra("land", LAND_N, c =>
        extra("sit", SIT_N, d => {
          A.clips.idle.push(...a, ...b, ...c, ...d);
          A.stand = 1;
          A.sit = 1;
          extra("slump", SLUMP_N, e => {
            A.clips.idle.push(...e);
            A.slump = 1;
          });
        })
      )
    )
  );
}
loadClimber(LOOK.me);
loadClimber(LOOK.mate);
/* the climbers a player can be. The two new ones are drawn over the first two's frames (the same poses, so the same
   grips on the rock and the same pull-up over a ledge), so they share those two's measurements */
for (const c of CHARS)
  if (c.base) {
    CLIMB_GEO[c.id] = CLIMB_GEO[c.base];
    MANTLE_SK[c.id] = MANTLE_SK[c.base];
    TIE_GEO[c.id] = TIE_GEO[c.base];
  }
// (player one's climber and player two's)
export function setChars(a, b) {
  for (const [k, who] of [
    ["me", a],
    ["mate", b]
  ]) {
    if (!CHARS.some(c => c.id === who) || CLIMBER_ART[k] === who) continue;
    CLIMBER_ART[k] = who;
    loadClimber(LOOK[k]);
  }
}
// all of the climb's pictures are in (until then the scene draws simple stand-ins; the loading screen waits for this)
export const artReady = () =>
  !!(
    ART.valley &&
    ART.rockLo &&
    ART.ledge &&
    ART.tent &&
    ART.trees[0] &&
    ART.trees[1] &&
    ART.ground &&
    LOOK.me.art.ready &&
    LOOK.mate.art.ready
  );
export function ik(rx, ry, tx, ty, a, b, bend) {
  let dx = tx - rx,
    dy = ty - ry,
    d = Math.hypot(dx, dy) || 1e-4;
  const m = a + b - 0.01;
  if (d > m) {
    tx = rx + (dx / d) * m;
    ty = ry + (dy / d) * m;
    d = m;
  }
  const ang = Math.atan2(ty - ry, tx - rx),
    j = ang + bend * Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  return [rx + Math.cos(j) * a, ry + Math.sin(j) * a, tx, ty];
}
