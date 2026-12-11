// The summit prizes on the scene, once the bundle is untied (the bird and the bundle: js/scene/delivery.js). It bursts
// open in a flash and a ring of light, sparks of each prize's rarity colour flying out; each piece shoots up out of it
// and pops to full size over its own climber, where it hovers, turning in its rarity's light, while its climber
// chooses on their reward card (js/ui/reward-card.js). Then it flies to them: to where it is worn (a hat to the head,
// slippers to the feet), or down into their backpack to keep it. Everything is worked out from the round's prize and the time (js/rules/
// prize-time.js), so both devices show the same; a piece not chosen when time is up goes into the pack.
import { tt } from "../core/i18n.js";
import { asset, now } from "../core/base.js";
import { RARITY_COLOR, itemById } from "../data/wardrobe.js";
import { PRIZE, pickOf } from "../rules/prize-time.js";
import { sfx } from "../audio/sfx.js";
import { RM } from "./state.js";
import { R0, clamp, lerp } from "./pixels.js";
import { pop } from "./effects.js";

// how long a piece takes to fly to its climber, in seconds
export const FLY = 0.9;
const ICONS = {};
// the piece itself: the item's front view (art/tools/clothes.py makes them)
export const icon = id => {
  if (!ICONS[id]) {
    ICONS[id] = new Image();
    ICONS[id].src = asset(`assets/clothes/icons/${id}.png`);
  }
  return ICONS[id];
};
const ok = i => i.complete && i.naturalWidth > 0;
const out = k => 1 - (1 - clamp(k, 0, 1)) ** 3;
// (overshooting a little and coming back: the pop of a piece arriving at full size)
const back = k => {
  const x = clamp(k, 0, 1) - 1;
  return 1 + 2.4 * x ** 3 + 1.4 * x ** 2;
};
// a climber's head and pack, from where their figure was last drawn
function bodyOf(r) {
  const L = r.lastDraw,
    fx = L ? L.fx : r.N.x,
    fy = L ? L.fy : r.N.y,
    cy = L ? L.cy : r.N.y - 36,
    top = fy - 2 * (fy - cy),
    dir = r.dir || 1;
  return {
    head: [fx, top + 7],
    pack: [fx - dir * 9, cy - 6],
    body: [fx, cy],
    feet: [fx, fy - 3],
    hover: [fx, top - 22]
  };
}
// where a piece goes when it is worn: a hat or glasses onto the head, a cape or a backpack onto the back, a top or a
// ring round the body, slippers onto the feet
const WORN = { head: "head", face: "head", back: "pack", top: "body", waist: "body", shoes: "feet" };
const wornAt = (B, id) => B[WORN[itemById(id)?.slot] || "head"];
// the size a piece is drawn at: whole times its pixels up to about 26 across, or shrunk to that when it's bigger
const scaleOf = im => {
  const m = Math.max(im.width, im.height),
    s = 26 / m;
  return s >= 1 ? Math.floor(s) : s;
};

// S: the stage; bx, by: the bundle's mouth; rigs: the climbers in the order of DL.ids
export function drawReveal(g, S, t, D, rigs, bx, by, ox, oy) {
  const P = D.P,
    T = now(),
    burst = S.st === "reveal" ? S.t : PRIZE.reveal;
  if (S.st === "reveal") drawBurst(g, S.t, D, bx + ox, by + oy);
  D.ids.forEach((id, i) => {
    const it = P.items?.[id],
      r = rigs[i] || rigs[0];
    if (!it || !r) return;
    const ic = icon(it.id),
      B = bodyOf(r),
      col = RARITY_COLOR[it.rarity],
      big = it.rarity === "legendary" || it.rarity === "epic",
      // (its flight: from its pick, or, not chosen, from when time ran out)
      pk = pickOf(P, id) || (S.st === "leave" ? { as: "bag", t: T - S.t * 1000 } : null),
      f = pk ? (T - pk.t) / 1000 / FLY : -1;
    if (f >= 1) return arrived(g, f, pk.as, pk.as === "wear" ? wornAt(B, it.id) : B.pack, r, id, D, col, ox, oy);
    // (rising out of the bundle, a beat after the burst, the second piece a little later)
    const k = (burst - 0.25 - i * 0.18) / 0.75;
    if (k <= 0) return;
    const bob = RM.matches ? 0 : Math.sin(t * 3 + i * 1.7) * 2,
      hx = B.hover[0],
      hy = B.hover[1] + bob,
      rx = lerp(bx, hx, out(k)),
      ry = lerp(by, hy, out(k)) - Math.sin(clamp(k, 0, 1) * Math.PI) * 18;
    let x = rx,
      y = ry,
      sc = 0.35 + 0.65 * back(k);
    if (f >= 0) {
      // (the flight: a short hop up, then down onto the head or into the pack, shrinking as it goes)
      const [tx, ty] = pk.as === "wear" ? wornAt(B, it.id) : B.pack,
        u = out(f);
      x = lerp(hx, tx, u);
      y = lerp(hy, ty, u) - Math.sin(f * Math.PI) * 14;
      sc = lerp(1, pk.as === "wear" ? 0.75 : 0.3, u);
    }
    const a = f >= 0 ? 1 - f : clamp(k, 0, 1);
    rays(g, x + ox, y + oy, t, col, a, big);
    twinkles(g, x + ox, y + oy, t, col, a, i);
    if (ok(ic)) {
      const s = scaleOf(ic) * sc,
        w = R0(ic.width * s),
        h = R0(ic.height * s);
      g.drawImage(ic, R0(x - w / 2) + ox, R0(y - h / 2) + oy, w, h);
    }
  });
}
// the bundle bursting: a flash, a ring of light running out over the snow, sparks of the prizes' colours
function drawBurst(g, k, D, x, y) {
  if (RM.matches) return;
  const cols = Object.values(D.P.items || {}).map(it => RARITY_COLOR[it.rarity]);
  g.save();
  if (k < 0.3) {
    g.globalAlpha = 0.85 * (1 - k / 0.3);
    g.fillStyle = "#fff8de";
    const r = R0(10 + k * 60);
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  if (k < 0.8) {
    g.globalAlpha = 0.7 * (1 - k / 0.8);
    g.strokeStyle = "#ffe9a8";
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(x, y + 2, 8 + k * 90, 3 + k * 26, 0, 0, Math.PI * 2);
    g.stroke();
  }
  // (sparks: each its own angle and speed, falling back under its weight, gone after a second and a half)
  for (let n = 0; n < 34; n++) {
    const an = -Math.PI * (0.08 + 0.84 * ((n * 0.618) % 1)),
      v = 55 + ((n * 37) % 50),
      px = x + Math.cos(an) * v * k,
      py = y + Math.sin(an) * v * k + 60 * k * k,
      a = 1 - k / 1.5;
    if (a <= 0) break;
    g.globalAlpha = a;
    g.fillStyle = n % 3 ? cols[n % cols.length] || "#ffd36b" : "#fff4b0";
    g.fillRect(R0(px), R0(py), n % 4 ? 1 : 2, n % 4 ? 1 : 2);
  }
  g.restore();
}
// the light a piece hovers in: turning rays of its rarity's colour (more and longer for the rarest)
function rays(g, x, y, t, col, a, big) {
  if (RM.matches || a <= 0) return;
  g.save();
  g.globalAlpha = 0.5 * a;
  g.fillStyle = col;
  const n = big ? 12 : 8,
    L = big ? 30 : 22;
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
// little four-point stars blinking round a hovering piece
function twinkles(g, x, y, t, col, a, seed) {
  if (RM.matches || a <= 0) return;
  g.save();
  for (let n = 0; n < 5; n++) {
    const ph = (t * 1.3 + n * 0.37 + seed * 0.21) % 1,
      an = n * 2.4 + seed,
      d = 16 + ((n * 7) % 9),
      px = R0(x + Math.cos(an) * d),
      py = R0(y + Math.sin(an) * d * 0.8),
      s = ph < 0.5 ? 1 : 0;
    g.globalAlpha = a * Math.sin(ph * Math.PI);
    g.fillStyle = n % 2 ? "#ffffff" : col;
    g.fillRect(px, py, 1, 1);
    if (s) {
      g.fillRect(px - 1, py, 3, 1);
      g.fillRect(px, py - 1, 1, 3);
    }
  }
  g.restore();
}
// arrived: a puff of sparkles where it landed, and its climber says so (once)
function arrived(g, f, as, at, r, id, D, col, ox, oy) {
  const key = "got" + id;
  if (!D.said[key]) {
    D.said[key] = 1;
    if (f < 1.6) {
      sfx(as === "wear" ? "pop" : "pack");
      pop(r, as === "wear" ? tt("LOOKING GOOD!") : tt("IN THE PACK!"));
    }
  }
  const k = (f - 1) * FLY;
  if (k > 0.5 || RM.matches) return;
  const [x, y] = at;
  g.save();
  for (let n = 0; n < 10; n++) {
    const an = (n / 10) * Math.PI * 2,
      d = 3 + k * 26;
    g.globalAlpha = 1 - k / 0.5;
    g.fillStyle = n % 2 ? "#ffffff" : col;
    g.fillRect(R0(x + Math.cos(an) * d) + ox, R0(y + Math.sin(an) * d * 0.7) + oy, 1, 1);
  }
  g.restore();
}
