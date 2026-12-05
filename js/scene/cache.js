// The summit prize on the scene: the summit cache. Real summits often keep an old tin box in their cairn, with a
// register to sign and, sometimes, something left by the last team up. Here it glints at the cairn's foot as the
// team arrives; the partner knocks the frozen latch open, the leader lifts the lid and a warm light spills out, two
// wrapped bundles come out to the climbers' feet, both untie theirs together, and each prize rises in its rarity's
// light and settles on its climber. Which stage shows is worked out from the round's prize (js/rules/prize-time.js),
// so both devices agree. The panel (js/ui/reward.js) hands over the prize, the members in order and its local inputs
// with setCache. (This replaced the claw machine, 2026-12-05: the owner wanted a reward that fits a summit.)
import { tt } from "../core/i18n.js";
import { S as GS, asset, now } from "../core/base.js";
import { RARITIES, RARITY_COLOR } from "../data/wardrobe.js";
import { CLAW, bestRarity, clawStage } from "../rules/prize-time.js";
import { PF } from "../ui/title.js";
import { sfx } from "../audio/sfx.js";
import { FX, RM } from "./state.js";
import { C, R0, clamp, lerp, rect, smooth } from "./pixels.js";
import { rigOfId } from "./route.js";
import { pop } from "./effects.js";
import { confetti } from "./overlays.js";
import { peakTop } from "./cliff.js";
import { CAIRN_X } from "./camp-art.js";

const IM = {};
const im = k => {
  if (!IM[k]) {
    IM[k] = new Image();
    IM[k].src = asset(`assets/cache/${k}.png`);
  }
  return IM[k];
};
const ok = i => i.complete && i.naturalWidth > 0;
// the prize, the climbers in order (the first lifts the lid, the second opens the latch) and this device's input:
// hold ({uid: 0..1}, how far each has untied their bundle)
export const CA = { P: null, ids: [], hold: {}, icons: {}, said: {} };
export function setCache(P, ids) {
  if (P?.key !== CA.P?.key) Object.assign(CA, { hold: {}, said: {} });
  CA.P = P;
  CA.ids = ids;
}
// the piece itself, for the reveal: the item's front view (art/tools/clothes.py makes them)
const icon = id => {
  if (!CA.icons[id]) {
    CA.icons[id] = new Image();
    CA.icons[id].src = asset(`assets/clothes/icons/${id}.png`);
  }
  return CA.icons[id];
};
const ease = k => smooth(clamp(k, 0, 1));
const out = k => 1 - (1 - clamp(k, 0, 1)) ** 3;

export function drawCache(g, t, ox, oy) {
  const P = CA.P;
  if (!P || !FX.rigs) return;
  const S = clawStage(P, now());
  cues(S);
  if (S.st === "none" || S.st === "done") return;
  const box = im("box"),
    open = im("box-open");
  if (!ok(box) || !ok(open)) return;
  // the box at the cairn's foot, in front of it, its bottom on the snow
  // (between the cairn and the leader, so the cairn and its flag stay in view and the lid opens clear of everyone)
  const BX = CAIRN_X + 30,
    gy = R0(peakTop(BX)) + 1,
    bx = R0(BX - box.width / 2),
    by = gy - box.height,
    lid = S.st === "grab" ? S.t > 0.35 : !["arrive", "coin", "aim"].includes(S.st);
  // (arriving it rises out of the snow; while it waits, a glint crosses it now and then)
  const rise = S.st === "arrive" ? R0((1 - out(S.t / (CLAW.arrive * 0.6))) * 8) : 0;
  g.save();
  g.beginPath();
  g.rect(bx - 4 + ox, by - 40 + oy, box.width + 8, gy - by + 40);
  g.clip();
  g.drawImage(lid ? open : box, bx + ox, by + rise + oy);
  g.restore();
  if (!lid && !RM.matches) glint(g, bx + ox, by + rise + oy, box, t);
  if (lid) glow(g, BX + ox, by + R0(box.height * 0.45) + oy, t, S);
  if (S.st === "rattle" || S.st === "open" || S.st === "reveal" || S.st === "leave") bundles(g, S, t, gy, ox, oy);
}
// a small white glint that slides over the box's face every couple of seconds
function glint(g, x, y, box, t) {
  const k = (t % 2.2) / 2.2;
  if (k > 0.35) return;
  const gx = R0(x + 6 + (box.width - 12) * (k / 0.35)),
    gy = R0(y + box.height * 0.55);
  rect(g, gx, gy - 2, 1, 5, "#fffbe8");
  rect(g, gx - 2, gy, 5, 1, "#fffbe8");
}
// the warm light out of the open box: a soft column of gold that swells as the lid comes up, then settles
function glow(g, x, y, t, S) {
  if (RM.matches) return;
  const k = S.st === "grab" ? clamp((S.t - 0.35) / 0.8, 0, 1) : 0.55,
    a = 0.4 * k * (0.85 + 0.15 * Math.sin(t * 5));
  g.save();
  g.globalAlpha = a;
  g.fillStyle = "#ffd36b";
  for (let i = 0; i < 4; i++) {
    const w = 18 - i * 4,
      h = 10 + i * 6 + R0(k * 8);
    g.fillRect(R0(x - w / 2), R0(y - h), w, h);
  }
  g.restore();
}

// the climbers on the summit, in the prize's order
function rigsInOrder() {
  const rs = FX.rigs.filter(r => !r.hidden);
  return CA.ids.map((id, i) => (GS.team ? rigOfId(GS.team, id) : null) || rs[i] || rs[0]);
}
// the two bundles: lifted out of the box to each climber's feet, untied together, the piece rising out of each
function bundles(g, S, t, gy, ox, oy) {
  const P = CA.P,
    rigs = rigsInOrder(),
    b = im("bundle");
  if (!ok(b)) return;
  CA.ids.forEach((id, i) => {
    const r = rigs[i];
    if (!r) return;
    const rar = P.items?.[id]?.rarity || "common",
      from = [CAIRN_X + 30 - b.width / 2, gy - b.height - 14],
      // (each bundle lands on its climber's outer side, clear of the cairn and the box)
      fx = r.N.x + (r.N.x < CAIRN_X ? -16 : 16),
      foot = [R0(fx - b.width / 2), R0(peakTop(fx)) + 1 - b.height];
    let p = foot;
    if (S.st === "rattle") {
      const k = (S.t - i * 0.3) / (CLAW.rattle * 0.6);
      if (k < 0) return;
      p = arc(from, foot, k, 18);
      p = [R0(p[0]), R0(p[1])];
    }
    const opened = !!P.open?.[id],
      h = CA.hold[id] || 0,
      shake = !RM.matches && !opened && h > 0 ? R0(Math.sin(t * 34) * h * 1.5) : 0;
    const x = p[0] + shake + ox,
      y = p[1] + oy;
    if (S.st !== "reveal" && S.st !== "leave") {
      // (untied, the cloth falls open and flat)
      if (opened) g.drawImage(b, x - 2, y + R0(b.height * 0.45), b.width + 4, R0(b.height * 0.55));
      else g.drawImage(b, x, y);
      // the cord's colour tells the rarity once it is out on the snow
      rect(g, x + R0(b.width / 2) - 1, y + 2, 3, 2, RARITY_COLOR[rar]);
      return;
    }
    // the reveal: the piece rises in its light over the pair, then settles onto its climber
    const k = S.st === "reveal" ? S.t : CLAW.reveal;
    if (k < 4.2) g.drawImage(b, x - 2, y + R0(b.height * 0.45), b.width + 4, R0(b.height * 0.55));
    const ic = icon(P.items[id].id),
      w = ok(ic) ? ic.width : 24,
      h0 = ok(ic) ? ic.height : 24,
      mid = (rigs[0].N.x + (rigs[1] || rigs[0]).N.x) / 2 + ox,
      two = CA.ids.length > 1 && rigs[1],
      tx = two ? mid + (i ? 1 : -1) * (w / 2 + 3) : mid,
      ty = Math.min(...rigs.map(q => q.N.y)) + oy - 50 - h0 / 2,
      rise = out(k / 1.4),
      sink = clamp((k - 4.2) / 0.8, 0, 1),
      ix = R0(lerp(x + b.width / 2, tx, rise)),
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
  const u = clamp(k, 0, 1),
    e = ease(u);
  return [lerp(a[0], b[0], e), lerp(a[1], b[1], e) - Math.sin(u * Math.PI) * h];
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
    if (!CA.said[k]) {
      CA.said[k] = 1;
      f();
    }
  };
  const rig = id => (GS.team && id ? rigOfId(GS.team, id) : null),
    lead = () => rig(CA.ids[0]),
    mate = () => rig(CA.ids[1]) || lead();
  const st = S.st;
  if (st === "arrive" && S.t > 0.6) say("spot", () => (sfx("pebbles"), lead() && pop(lead(), tt("A SUMMIT BOX!"))));
  if (st === "aim" && S.t < 1) say("latch", () => (sfx("clip"), mate() && pop(mate(), tt("UNLATCHED!"))));
  if (st === "grab" && S.t > 0.3) say("lid", () => sfx("creak"));
  if (st === "rattle" && S.t > 0.2) say("out", () => sfx("fabric"));
  if (st === "reveal") {
    say("pop", () => {
      sfx("fabric");
      const best = bestRarity(CA.P, RARITIES);
      sfx(best === "legendary" || best === "epic" ? "award" : "fanfare");
      if (best === "legendary") confetti(60);
    });
  }
}
