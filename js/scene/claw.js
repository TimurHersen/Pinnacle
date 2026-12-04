// The summit prize on the scene: a cloud lowers a battered "PEAK PRIZES" claw machine on its cable beside the
// climbers; after the coin, a close-up of the glass where the claw is steered and let down; it brings up the two
// capsules tangled by their ribbon, nearly loses one, drops them down the chute; they rattle out (one off a climber's
// head) and are twisted open together; the prize floats up in its rarity's light, and the machine is winched away.
// Which stage shows is worked out from the round's prize (js/rules/prize-time.js), so both devices agree. The panel
// (js/ui/reward.js) hands over the prize, the members in order and its local inputs with setClaw.
import { tt } from "../core/i18n.js";
import { S as GS, asset, now } from "../core/base.js";
import { RARITIES, RARITY_COLOR } from "../data/wardrobe.js";
import { CLAW, bestRarity, clawInside, clawStage } from "../rules/prize-time.js";
import { PF } from "../ui/title.js";
import { sfx } from "../audio/sfx.js";
import { FX, INK, RM } from "./state.js";
import { C, R0, clamp, lerp, rect, smooth } from "./pixels.js";
import { LEG } from "./climber-pose.js";
import { rigOfId } from "./route.js";
import { pop } from "./effects.js";
import { confetti } from "./overlays.js";

const IM = {};
const im = k => {
  if (!IM[k]) {
    IM[k] = new Image();
    IM[k].src = asset(`assets/claw/${k}.png`);
  }
  return IM[k];
};
const ok = i => i.complete && i.naturalWidth > 0;
// the prize, the climbers in order (the first steers, the second lowers and pays) and this device's inputs:
// aim (where the claw is steered, 0..1) and hold ({uid: 0..1} how far each has twisted their capsule)
export const CL = { P: null, ids: [], aim: 0.5, hold: {}, icons: {}, last: null, said: {} };
export function setClaw(P, ids) {
  if (P?.key !== CL.P?.key) Object.assign(CL, { aim: 0.5, hold: {}, last: null, said: {} });
  CL.P = P;
  CL.ids = ids;
}
// the piece itself, for the reveal: the item's front view (art/tools/clothes.py makes them)
const icon = id => {
  if (!CL.icons[id]) {
    CL.icons[id] = new Image();
    CL.icons[id].src = asset(`assets/clothes/icons/${id}.png`);
  }
  return CL.icons[id];
};
// (the claw's x on the glass of the close-up, in its picture's pixels: over the heap, or over the chute)
const AIM_X0 = 86,
  AIM_X1 = 172,
  CHUTE_X = 36,
  RAIL_Y = 40,
  HEAP_Y = 128;
const ease = k => smooth(clamp(k, 0, 1));
const out = k => 1 - (1 - clamp(k, 0, 1)) ** 3;

export function drawClaw(g, t, ox, oy) {
  const P = CL.P;
  if (!P || !FX.rigs) return;
  const S = clawStage(P, now());
  cues(S);
  if (S.st === "none" || S.st === "done") return;
  if (clawInside(S)) closeUp(g, S);
  else wide(g, S, t, ox, oy);
}

// the climbers on the summit, in the prize's order, and where the machine hangs beside them
function scene() {
  const rigs = CL.ids.map(id => (GS.team ? rigOfId(GS.team, id) : null)),
    rs = FX.rigs.filter(r => !r.hidden),
    right = Math.max(...rs.map(r => r.N.x)),
    ground = Math.max(...rs.map(r => r.N.y)) + LEG;
  return { rigs: rigs.map((r, i) => r || rs[i] || rs[0]), x: R0(right + 36), ground };
}

// the wide view: the cloud, the cable and the machine, then the capsules out on the snow
function wide(g, S, t, ox, oy) {
  const Z = scene(),
    cab = im("cabinet");
  if (!ok(cab)) return;
  let drop = 0; // (how far the machine still is above where it hangs, in pixels)
  if (S.st === "arrive")
    drop =
      230 * (1 - out(S.t / (CLAW.arrive * 0.8))) -
      Math.sin(clamp(S.t / CLAW.arrive, 0, 1) * 9) * 3 * (1 - clamp(S.t / CLAW.arrive, 0, 1));
  if (S.st === "leave") drop = 260 * ease(S.t / (CLAW.leave * 0.85)) ** 2;
  const sway = RM.matches ? 0 : R0(Math.sin(t * 1.3) * 1.2),
    cx = Z.x + sway,
    by = Z.ground - 2 - R0(drop),
    x0 = cx - 49,
    y0 = by - 96,
    cloud = im("cloud"),
    cy = Z.ground - 190 - R0(S.st === "leave" ? drop * 0.6 : drop * 0.4);
  // the cable from the cloud to the ring on top
  rect(g, cx + ox, cy + 44 + oy, 1, y0 + 2 - cy - 44, "#3a3540");
  g.drawImage(cab, x0 + ox, y0 + oy);
  lights(g, S, t, x0 + ox, y0 + oy);
  marquee(g, t, x0 + ox, y0 + oy);
  if (ok(cloud)) g.drawImage(cloud, cx - 64 + ox + (S.st === "leave" ? R0(S.t * 8) : 0), cy + oy);
  if (S.st === "rattle" || S.st === "open" || S.st === "reveal" || S.st === "leave")
    capsules(g, S, t, Z, x0, y0, ox, oy);
}

// the bulbs round the marquee chase while it waits, and flash in the prize's colours once it has them
function lights(g, S, t, x, y) {
  const got = S.st !== "arrive" && S.st !== "coin" && S.st !== "aim",
    best = bestRarity(CL.P, RARITIES),
    jack = got && best === "legendary",
    n = 13;
  for (let i = 0; i < n; i++) {
    const bx = x + 34 + i * 3,
      on = RM.matches ? i % 2 === 0 : (Math.floor(t * (got ? 10 : 5)) + i) % 3 === 0;
    let c = on ? "#fff6b0" : "#8a6a3a";
    if (got && on) c = jack ? (Math.floor(t * 6) % 2 ? C.red : C.gold) : RARITY_COLOR[best];
    rect(g, bx, y + 12, 1, 1, c);
    rect(g, bx, y + 22, 1, 1, c);
  }
}
// "PEAK PRIZES" scrolling across the marquee's strip
function marquee(g, t, x, y) {
  if (!PF.width) return;
  const txt = "PEAK PRIZES  *  ",
    w = PF.width(txt),
    sx = x + 36,
    sy = y + 15;
  g.save();
  g.beginPath();
  g.rect(sx, sy, 36, 7);
  g.clip();
  const off = RM.matches ? 0 : Math.floor(t * 14) % w;
  for (let k = -1; k < 2; k++) PF.draw(g, txt, sx + 2 - off + k * w, sy + 1, "#b8322c");
  g.restore();
}

// the close-up: the glass, filling the open part of the view, with the claw on its rail
function closeUp(g, S) {
  const ins = im("inside"),
    A = FX.area,
    px = FX.px || 1;
  if (!ok(ins) || !A) return;
  const aw = A.w / px,
    ah = A.h / px,
    s = Math.max(1, Math.floor(Math.min(aw / 192, ah / 256))),
    W = 192 * s,
    H = 256 * s,
    X = R0(A.x / px + (aw - W) / 2),
    Y = R0(A.y / px + (ah - H) / 2);
  g.fillStyle = "rgba(10,12,20,0.82)";
  g.fillRect(0, 0, FX.vw, FX.vh);
  g.drawImage(ins, X, Y, W, H);
  // where the claw is and what it holds, in the picture's pixels
  const k = S.st === "grab" ? S.t : -1,
    P = CL.P,
    aimX = AIM_X0 + (AIM_X1 - AIM_X0) * (k < 0 ? CL.aim : P.drop.x);
  let cx = aimX,
    cy = RAIL_Y,
    shut = false,
    held = 0,
    slip = 0;
  if (k >= 0) {
    if (k < 1.6) cy = lerp(RAIL_Y, HEAP_Y, ease(k / 1.6));
    else if (k < 2.1) ((cy = HEAP_Y), (shut = k > 1.85), (held = shut ? 2 : 0));
    else if (k < 3.6) ((cy = lerp(HEAP_Y, RAIL_Y, ease((k - 2.1) / 1.5))), (shut = true), (held = 2));
    else if (k < 4.4) ((cy = RAIL_Y), (shut = true), (held = 2), (slip = Math.sin(((k - 3.6) / 0.8) * Math.PI)));
    else if (k < 5.8) ((cy = RAIL_Y), (shut = true), (held = 2), (cx = lerp(aimX, CHUTE_X, ease((k - 4.4) / 1.4))));
    else ((cx = CHUTE_X), (cy = RAIL_Y), (shut = false), (held = k < 6.4 ? 1 : 0));
  }
  const at = (x, y) => [X + R0(x * s), Y + R0(y * s)];
  // the carriage on the rail and the cable down to the claw's hub
  {
    const [a, b] = at(cx - 6, RAIL_Y - 8),
      [, c] = at(cx, cy);
    rect(g, a, b, 12 * s, 5 * s, "#59606a");
    rect(g, a + 5 * s, b + 5 * s, 2 * s, Math.max(0, c - b - 5 * s), "#2c2f36");
  }
  const claw = im(shut ? "claw-shut" : "claw-open");
  if (ok(claw)) {
    const [a, b] = at(cx - 24, cy);
    g.drawImage(claw, a, b, 48 * s, 48 * s);
  }
  // the two capsules: tangled under the prongs, one slipping to hang by the ribbon; let go, they fall down the chute
  const rar = CL.ids.map(id => P.items?.[id]?.rarity || "common");
  if (held === 2) {
    const sw = Math.sin(k * 9) * 3 * slip;
    capAt(g, rar[0], ...at(cx - 12, cy + 38), s);
    const bx = cx + 2 + sw,
      byy = cy + 42 + 12 * slip;
    const [r1, r2] = at(cx - 3, cy + 47),
      [r3, r4] = at(bx + 9, byy + 2);
    g.strokeStyle = C.red;
    g.lineWidth = s;
    g.beginPath();
    g.moveTo(r1, r2);
    g.lineTo(r3, r4);
    g.stroke();
    if (rar[1]) capAt(g, rar[1], ...at(bx, byy), s);
  } else if (k >= 5.8) {
    const f = clamp((k - 5.8) / 0.6, 0, 1) ** 2;
    capAt(g, rar[0], ...at(CHUTE_X - 14, cy + 38 + f * 140), s);
    if (rar[1]) capAt(g, rar[1], ...at(CHUTE_X - 2, cy + 42 + f * 150), s);
  }
}
const capAt = (g, r, x, y, s = 1, part = "") => {
  const c = im(`cap-${r}${part}`);
  if (ok(c)) g.drawImage(c, x, y, 18 * s, 18 * s);
};

// the capsules out on the snow: shot from the prize door (the first off the leader's head), then each at its
// climber's feet, twisted open together, and the prize rising out of it
function capsules(g, S, t, Z, x0, y0, ox, oy) {
  const P = CL.P;
  CL.ids.forEach((id, i) => {
    const r = Z.rigs[i];
    if (!r) return;
    const rar = P.items?.[id]?.rarity || "common",
      door = [x0 + 33, y0 + 78],
      foot = [R0(r.N.x + (i ? 10 : -10)) - 9, Z.ground - 17],
      head = [R0(r.N.x) - 9, R0(r.N.y) - 48];
    let p = foot;
    if (S.st === "rattle") {
      const k = S.t - i * 0.35;
      if (k < 0) return;
      if (i === 0 && k < 0.8) p = arc(door, head, k / 0.8, 30);
      else if (i === 0 && k < 1.6) p = arc(head, foot, (k - 0.8) / 0.8, 20);
      else if (i > 0 && k < 1.4) p = arc(door, foot, k / 1.4, 8);
      p = [R0(p[0]), R0(p[1])];
    }
    const open = !!P.open?.[id],
      h = CL.hold[id] || 0,
      shake = !RM.matches && !open && h > 0 ? R0(Math.sin(t * 40) * h * 1.5) : 0,
      x = p[0] + shake + ox,
      y = p[1] + oy;
    if (S.st !== "reveal" && S.st !== "leave") {
      if (open) {
        capAt(g, rar, x, y + 1, 1, "-bot");
        capAt(g, rar, x + 3, y - 4, 1, "-top");
      } else capAt(g, rar, x, y);
      return;
    }
    // the reveal: the lid flies off, the piece rises in its light and settles on the climber
    const k = S.st === "reveal" ? S.t : CLAW.reveal;
    if (k < 1.2) capAt(g, rar, x + R0(k * 14), y - R0(k * 30 - k * k * 22), 1, "-top");
    if (k < 4.2) capAt(g, rar, x, y, 1, "-bot");
    // (the two prizes float up side by side over the pair, the leader's on the left, just above their heads)
    const ic = icon(P.items[id].id),
      w = ok(ic) ? ic.width : 24,
      h0 = ok(ic) ? ic.height : 24,
      mid = (Z.rigs[0].N.x + (Z.rigs[1] || Z.rigs[0]).N.x) / 2 + ox,
      two = CL.ids.length > 1 && Z.rigs[1],
      tx = two ? mid + (i ? 1 : -1) * (w / 2 + 3) : mid,
      ty = Math.min(...Z.rigs.map(q => q.N.y)) + oy - 50 - h0 / 2,
      rise = out(k / 1.4),
      sink = clamp((k - 4.2) / 0.8, 0, 1),
      ix = R0(lerp(x + 9, tx, rise)),
      iy = R0(lerp(y + 4, ty, rise) + sink * 30);
    if (k < 5) {
      if (sink < 1) rays(g, ix, iy, t, RARITY_COLOR[rar], 1 - sink, rar === "legendary");
      if (ok(ic)) {
        const sc = 1 - sink * 0.6;
        g.drawImage(
          ic,
          R0(ix - (ic.width * sc) / 2),
          R0(iy - (ic.height * sc) / 2),
          R0(ic.width * sc),
          R0(ic.height * sc)
        );
      }
      if (P.items[id].dup && k > 1 && sink === 0)
        PF.draw(g, tt("DUPLICATE"), R0(ix - PF.width(tt("DUPLICATE")) / 2), iy + 14, C.cream);
    }
  });
}
// a point along a thrown arc from a to b, peaking h pixels above the higher end
const arc = (a, b, k, h) => {
  const u = clamp(k, 0, 1);
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - Math.sin(u * Math.PI) * h];
};
// the light the piece rises in: turning rays of its rarity's colour
function rays(g, x, y, t, col, a, big) {
  if (RM.matches) return;
  g.save();
  g.globalAlpha = 0.55 * a;
  g.fillStyle = col;
  const n = big ? 12 : 8,
    L = big ? 34 : 24;
  for (let i = 0; i < n; i++) {
    const an = t * 0.9 + (i * Math.PI * 2) / n;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(an - 0.12) * L, y + Math.sin(an - 0.12) * L);
    g.lineTo(x + Math.cos(an + 0.12) * L, y + Math.sin(an + 0.12) * L);
    g.fill();
  }
  g.restore();
}

// sounds and the climbers' words, once each as the stages pass
function cues(S) {
  const say = (k, f) => {
    if (!CL.said[k]) {
      CL.said[k] = 1;
      f();
    }
  };
  const rig = id => (GS.team && id ? rigOfId(GS.team, id) : null),
    lead = () => rig(CL.ids[0]),
    mate = () => rig(CL.ids[1]) || lead();
  const st = S.st;
  if (st === "arrive" && S.t < 0.5) say("arrive", () => sfx("creak"));
  if (st === "coin") say("coin", () => lead() && pop(lead(), tt("NO COINS...?")));
  if (st === "aim" && S.t < 1) say("paid", () => (sfx("clip"), mate() && pop(mate(), tt("GOT ONE!"))));
  if (st === "grab") {
    if (S.t > 1.8) say("shut", () => sfx("catch"));
    if (S.t > 3.7) say("slip", () => sfx("woosh"));
    if (S.t > 6) say("chute", () => sfx("thud"));
  }
  if (st === "rattle" && S.t > 0.8) say("bonk", () => (sfx("boing"), lead() && pop(lead(), tt("OW!"))));
  if (st === "reveal") {
    say("pop", () => {
      sfx("pop");
      const best = bestRarity(CL.P, RARITIES);
      sfx(best === "legendary" || best === "epic" ? "award" : "fanfare");
      if (best === "legendary") confetti(60);
    });
  }
  if (st === "leave") say("leave", () => sfx("creak"));
}
