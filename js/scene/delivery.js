// The summit prize on the scene: the map's bird (js/scene/birds.js) brings it. Once the cheering at the top is done,
// the bird comes in from the left, high over the valley, glides down over the summit with the team's bundle in its
// talons, lets it go just above the climbers and climbs away to the right. The bundle drops, lands between them with a
// bump and a puff of snow, and waits; both untie it together (the panel's Untie, js/ui/reward.js), and it bursts open
// (the prizes, chosen and flown to their climbers: js/scene/prize-reveal.js). Which stage shows is worked out from the
// round's prize (js/rules/prize-time.js), so both devices agree; the bird's flight is a fixed path in time from the
// prize's start, so it is in the same place on both. (This replaced the summit cache, 2026-12-05: the owner wanted a
// bird to bring the reward, and no box.)
import { tt } from "../core/i18n.js";
import { S as GS, asset, now } from "../core/base.js";
import { RARITIES } from "../data/wardrobe.js";
import { bestRarity, prizeStage } from "../rules/prize-time.js";
import { sfx } from "../audio/sfx.js";
import { FX, RM } from "./state.js";
import { C, R0, clamp, lerp, rect, smooth } from "./pixels.js";
import { rigOfId } from "./route.js";
import { pop } from "./effects.js";
import { drawReveal } from "./prize-reveal.js";
import { confetti } from "./overlays.js";
import { peakTop, summitAt } from "./cliff.js";
import { SUM, hasSummit } from "./summit.js";
import { poof } from "./camp-art.js";
import { BIRDS, birdFrames, birdOf } from "./birds.js";

const BUNDLE = new Image();
BUNDLE.src = asset("assets/prize/bundle.png");
const ok = i => i.complete && i.naturalWidth > 0;
// the prize, the climbers in order and this device's input: hold ({uid: 0..1}, how far each has untied the bundle)
export const DL = { P: null, ids: [], hold: {}, said: {} };
export function setDelivery(P, ids) {
  if (P?.key !== DL.P?.key) Object.assign(DL, { hold: {}, said: {} });
  DL.P = P;
  DL.ids = ids;
}
// the bird's flight, in seconds from the prize's start: in from the left until it lets go (REL), away to the right
// until it is gone (GONE); the bundle lands FALL later
const REL = 2.7,
  GONE = REL + 3.4,
  FALL = 0.5;
// a point on a cubic curve
const bez = (a, b, c, d, u) => {
  const v = 1 - u;
  return [0, 1].map(i => v * v * v * a[i] + 3 * v * v * u * b[i] + 3 * v * u * u * c[i] + u * u * u * d[i]);
};

// where the bundle comes down: the spot chosen on a map's summit painting, else between the two climbers
function dropAt() {
  let x;
  if (hasSummit()) x = summitAt()[0] + SUM.def.drop;
  else {
    const rs = rigsInOrder();
    x = rs.length > 1 ? (rs[0].N.x + rs[1].N.x) / 2 : (rs[0]?.N.x ?? 0) + 30;
  }
  x = R0(x);
  return [x, R0(peakTop(x)) + 1];
}
function rigsInOrder() {
  const rs = FX.rigs.filter(r => !r.hidden);
  return DL.ids.map((id, i) => (GS.team ? rigOfId(GS.team, id) : null) || rs[i] || rs[0]).filter(Boolean);
}

export function drawDelivery(g, t, ox, oy) {
  const P = DL.P;
  if (!P || !FX.rigs) return;
  const S = prizeStage(P, now()),
    tb = (now() - P.t0) / 1000;
  cues(S, tb);
  if (S.st === "none" || S.st === "done" || !ok(BUNDLE)) return;
  const [dx, gy] = dropAt(),
    bw = BUNDLE.width,
    bh = BUNDLE.height,
    // (where it lets go: a little short of the spot and well above it, so it falls the rest of the way)
    rel = [dx - 26, gy - bh - 64],
    land = REL + FALL;
  // the bundle: carried, falling, landed (with a squash as it hits), then shaken, untied and opened
  if (tb >= REL) {
    let x,
      y,
      sx = 1,
      sy = 1;
    if (tb < land) {
      const k = (tb - REL) / FALL;
      x = lerp(rel[0], dx, k);
      y = rel[1] + (gy - bh - rel[1]) * k * k;
    } else {
      x = dx;
      y = gy - bh;
      const k = tb - land;
      if (!RM.matches && k < 0.45) {
        const s = Math.sin((k / 0.45) * Math.PI * 2) * (1 - k / 0.45);
        sy = 1 - 0.22 * s;
        sx = 1 + 0.16 * s;
      }
    }
    drawBundle(g, S, t, x, y, sx, sy, ox, oy);
  }
  // the bird, on its way in and out (over the bundle it carries, so the talons close over it)
  if (tb > 0 && tb < GONE) drawBird(g, t, tb, dx, gy, rel, ox, oy);
  if (S.st === "reveal" || S.st === "choose" || S.st === "leave")
    drawReveal(g, S, t, DL, rigsInOrder(), dx, gy - bh, ox, oy);
}

function drawBird(g, t, tb, dx, gy, rel, ox, oy) {
  const id = birdOf(FX.theme),
    B = BIRDS[id],
    F = birdFrames(id);
  if (!F.every(ok)) return;
  const fe = rel; // (the talons' point when it lets go)
  let p, f;
  if (tb < REL) {
    // in: from high over the valley on the left, down over the summit
    const u = smooth(clamp(tb / REL, 0, 1));
    p = bez([dx - 460, gy - 230], [dx - 250, gy - 210], [dx - 120, fe[1] - 10], fe, u);
    // (beating as it comes, then gliding the last stretch with its wings held)
    f = tb < REL * 0.55 ? Math.floor(tb * B.fps) % B.n : B.glide;
  } else {
    // away: a strong climb out to the right
    const u = clamp((tb - REL) / (GONE - REL), 0, 1);
    p = bez(fe, [dx + 70, fe[1] - 6], [dx + 240, gy - 200], [dx + 480, gy - 300], u * u * (3 - 2 * u) * 0.4 + u * 0.6);
    f = Math.floor((tb - REL) * B.fps * 1.3) % B.n;
  }
  if (RM.matches) f = B.glide;
  const [fx, fy] = B.feet[f],
    x = R0(p[0]) - fx,
    y = R0(p[1]) - fy;
  // (carrying it, the bundle hangs from the talons, swinging a little)
  if (tb < REL && ok(BUNDLE)) {
    const sw = RM.matches ? 0 : R0(Math.sin(tb * 5) * 1.5);
    g.drawImage(BUNDLE, R0(p[0]) - (BUNDLE.width >> 1) + sw + ox, R0(p[1]) - 2 + oy);
  }
  g.drawImage(F[f], x + ox, y + oy);
}

function drawBundle(g, S, t, x, y, sx, sy, ox, oy) {
  const P = DL.P,
    b = BUNDLE,
    open = S.st === "reveal" || S.st === "choose" || S.st === "leave",
    shaking = Object.entries(DL.hold).some(([id, h]) => h > 0 && !P.open?.[id]),
    h = Math.max(0, ...Object.values(DL.hold)),
    sh = !RM.matches && shaking ? R0(Math.sin(t * 34) * h * 1.6) : 0;
  if (open) {
    // untied, the scarf falls open flat on the snow, a warm light where the prizes came from
    const k = S.st === "reveal" ? clamp(S.t / 0.4, 0, 1) : 1,
      w = R0(b.width * (1 + 0.25 * k)),
      hh = R0(b.height * (1 - 0.5 * k));
    g.drawImage(b, R0(x - w / 2) + ox, R0(y + b.height - hh) + oy, w, hh);
    if (!RM.matches && S.st === "reveal")
      glow(g, x + ox, y + b.height - hh + oy, t, 1 - clamp((S.t - 3.5) / 1.5, 0, 1));
    return;
  }
  const w = R0(b.width * sx),
    hh = R0(b.height * sy);
  g.drawImage(b, R0(x - w / 2) + sh + ox, R0(y + b.height - hh) + oy, w, hh);
  // (each climber who has untied their end loosens the bow: a ribbon end hangs down that side)
  DL.ids.forEach((id, i) => {
    if (!P.open?.[id]) return;
    const rx = R0(x + (i ? 5 : -7)) + sh + ox,
      ry = R0(y + 6) + oy;
    rect(g, rx, ry, 2, 8, C.red);
    rect(g, rx + (i ? 1 : 0), ry + 8, 1, 2, C.red);
  });
}
// the warm light out of the opened bundle: a soft column of gold
function glow(g, x, y, t, a0) {
  g.save();
  g.globalAlpha = 0.35 * a0 * (0.85 + 0.15 * Math.sin(t * 5));
  g.fillStyle = "#ffd36b";
  for (let i = 0; i < 4; i++) {
    const w = 22 - i * 5,
      h = 12 + i * 7;
    g.fillRect(R0(x - w / 2), R0(y - h), w, h);
  }
  g.restore();
}
// sounds, a puff of snow and the climbers' words, once each as the moments pass (a device that joins late skips
// the ones already gone by)
function cues(S, tb) {
  const say = (k, f, late = 1.5) => {
    if (DL.said[k]) return;
    DL.said[k] = 1;
    if (at[k] == null || tb - at[k] < late) f();
  };
  const at = { call: 0.4, look: 1.0, rel: REL, land: REL + FALL };
  const rig = id => (GS.team && id ? rigOfId(GS.team, id) : null),
    lead = () => rig(DL.ids[0]),
    mate = () => rig(DL.ids[1]) || lead();
  if (S.st === "none") return;
  if (tb > at.call) say("call", () => sfx(BIRDS[birdOf(FX.theme)].call));
  if (tb > at.look) say("look", () => mate() && pop(mate(), tt("LOOK, A BIRD!")));
  if (tb > at.rel) say("rel", () => sfx("woosh"));
  if (tb > at.land)
    say("land", () => {
      const [dx, gy] = dropAt();
      sfx("thud");
      poof(dx, gy);
      if (lead()) pop(lead(), tt("A GIFT!"));
    });
  if (S.st === "reveal")
    say("open", () => {
      sfx("untie");
      const best = bestRarity(DL.P, RARITIES);
      sfx(best === "legendary" || best === "epic" ? "award" : "fanfare");
      if (best === "legendary") confetti(60);
    });
}
