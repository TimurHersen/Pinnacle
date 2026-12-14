// The summit prize on the scene: the map's bird (js/scene/birds.js) brings it. Once the cheering at the top is done,
// the bird flies in with the team's gift box under its talons, hovers over the summit, lowers the box onto the snow
// between the climbers, lets go and flies away (the flight: js/scene/delivery-flight.js, after the owner's storyboard
// of 2026-12-14). The box lands with a puff, a hop and sparkles, and waits; both untie it together (the panel's
// Untie, js/ui/reward.js), and it bursts open (the prizes, chosen and flown to their climbers:
// js/scene/prize-reveal.js). Which stage shows is worked out from the round's prize (js/rules/prize-time.js), so both
// devices agree; the flight is a fixed path in time from the prize's start, so it is in the same place on both.
import { tt } from "../core/i18n.js";
import { S as GS, asset, now } from "../core/base.js";
import { RARITIES } from "../data/wardrobe.js";
import { bestRarity, prizeStage } from "../rules/prize-time.js";
import { sfx } from "../audio/sfx.js";
import { FX, RM } from "./state.js";
import { C, R0, clamp, rect } from "./pixels.js";
import { rigOfId } from "./route.js";
import { pop } from "./effects.js";
import { drawReveal } from "./prize-reveal.js";
import { confetti } from "./overlays.js";
import { peakTop, summitAt } from "./cliff.js";
import { SUM, hasSummit } from "./summit.js";
import { poof } from "./camp-art.js";
import { BIRDS, birdFrames, birdOf } from "./birds.js";
import {
  GONE,
  LETGO,
  TOUCH,
  birdPitch,
  boxPose,
  landingFx,
  speedLines,
  talons,
  velocity,
  wingFrame
} from "./delivery-flight.js";

const BUNDLE = new Image();
BUNDLE.src = asset("assets/prize/giftbox.png");
const ok = i => i.complete && i.naturalWidth > 0;
// (the gift box's lid and bow: its top LID rows; the box below them)
const LID = 17;
// the prize, the climbers in order and this device's input: hold ({uid: 0..1}, how far each has untied the bundle)
export const DL = { P: null, ids: [], hold: {}, said: {} };
export function setDelivery(P, ids) {
  if (P?.key !== DL.P?.key) Object.assign(DL, { hold: {}, said: {} });
  DL.P = P;
  DL.ids = ids;
}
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
    bh = BUNDLE.height;
  // the box: carried (swinging under the talons) until it touches, then on the snow; the bird over it while it holds
  // it, and the sparkles of its landing round it
  const B = boxPose(tb, dx, gy, bh);
  if (!B.carried) {
    drawBundle(g, S, t, B.x, B.y, B.sx, B.sy, ox, oy);
    landingFx(g, tb, dx, B.y, BUNDLE.width, bh, ox, oy);
  }
  if (tb > 0 && tb < GONE) drawBird(g, tb, dx, gy, bh, B, ox, oy);
  if (S.st === "reveal" || S.st === "choose" || S.st === "leave")
    drawReveal(g, S, t, DL, rigsInOrder(), dx, gy - bh, ox, oy);
}

function drawBird(g, tb, dx, gy, bh, Bx, ox, oy) {
  const id = birdOf(FX.theme),
    B = BIRDS[id],
    F = birdFrames(id);
  if (!F.every(ok)) return;
  const p = talons(tb, dx, gy, bh),
    v = velocity(tb, dx, gy, bh),
    f = wingFrame(tb, B),
    [fx, fy] = B.feet[f],
    // (a little lift and fall of the body with each beat)
    bob = RM.matches ? 0 : R0(Math.sin((f / B.n) * Math.PI * 2) * 1.2);
  speedLines(g, tb, p, v, ox, oy);
  // (carrying it: the box hangs from the talons, turned about the knot of its ribbon)
  if (Bx.carried && ok(BUNDLE)) {
    g.save();
    g.translate(R0(p[0]) + ox, R0(p[1]) + 1 + bob + oy);
    g.rotate(Bx.ang);
    g.drawImage(BUNDLE, -(BUNDLE.width >> 1), 0);
    g.restore();
  }
  // (the body pitched with its flight, turned about the talons)
  const pa = birdPitch(tb, dx, gy, bh);
  if (Math.abs(pa) < 0.02) g.drawImage(F[f], R0(p[0]) - fx + ox, R0(p[1]) - fy + bob + oy);
  else {
    g.save();
    g.translate(R0(p[0]) + ox, R0(p[1]) + bob + oy);
    g.rotate(pa);
    g.drawImage(F[f], -fx, -fy);
    g.restore();
  }
}

function drawBundle(g, S, t, x, y, sx, sy, ox, oy) {
  const P = DL.P,
    b = BUNDLE,
    open = S.st === "reveal" || S.st === "choose" || S.st === "leave",
    shaking = Object.entries(DL.hold).some(([id, h]) => h > 0 && !P.open?.[id]),
    h = Math.max(0, ...Object.values(DL.hold)),
    sh = !RM.matches && shaking ? R0(Math.sin(t * 34) * h * 1.6) : 0;
  if (open) {
    // untied, the lid hops off the box and lands tilted on the snow beside it; a warm light rises out of the box
    const k = S.st === "reveal" && !RM.matches ? clamp(S.t / 0.6, 0, 1) : 1,
      bw = b.width,
      bh = b.height,
      bx = R0(x - bw / 2),
      ground = y + bh;
    g.drawImage(b, 0, LID, bw, bh - LID, bx + ox, R0(y + LID) + oy, bw, bh - LID);
    const lx = x - 22 * k,
      ly = y + (ground - LID + 2 - y) * k - 16 * Math.sin(k * Math.PI),
      rot = -0.42 * k;
    g.save();
    g.translate(R0(lx) + ox, R0(ly + LID / 2) + oy);
    g.rotate(rot);
    g.drawImage(b, 0, 0, bw, LID, -(bw >> 1), -(LID >> 1), bw, LID);
    g.restore();
    if (!RM.matches && S.st === "reveal") glow(g, x + ox, y + LID + oy, t, 1 - clamp((S.t - 3.5) / 1.5, 0, 1));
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
  const at = { call: 0.4, look: 1.0, rel: LETGO, land: TOUCH };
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
