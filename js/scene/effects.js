import { upper } from "../core/i18n.js";
import { sfx } from "../audio/sfx.js";
import { PF } from "../ui/title.js";
import { FX, INK, RM } from "./state.js";
import { C, R0, mk, rect } from "./pixels.js";
/* ---------- particles and pop-up words ---------- */
function emit(p) {
  if (FX.parts.length < 300 && !RM.matches) FX.parts.push(p);
}
// a chalk puff: a little dust off the hands, a few single specks in two soft tones that drift out and settle as they
// fade (four cream squares rising from the chest read as floating dots, not chalk)
export function puff(x, y) {
  for (let i = 0, n = 2 + (Math.random() < 0.5); i < n; i++)
    emit({
      k: "chalk",
      c: i % 2 ? "#d8d3c7" : "#ebe7dc",
      x: x + (Math.random() - 0.5) * 4,
      y: y + (Math.random() - 0.5) * 2,
      vx: (Math.random() - 0.5) * 10,
      vy: 2 + Math.random() * 4,
      g: 18,
      l: 0.35 + Math.random() * 0.2,
      m: 0.55
    });
}
// grit knocked off where a hand or a boot meets the rock: two or three specks of rock that drop away from the face
export function grit(x, y) {
  for (let i = 0, n = 2 + (Math.random() < 0.4); i < n; i++)
    emit({
      k: "grit",
      c: Math.random() < 0.5 ? "#8d8578" : "#b3ab9c",
      x: x - Math.random() * 2,
      y: y + Math.random() * 2,
      vx: -4 - Math.random() * 8,
      vy: -6 + Math.random() * 6,
      g: 160,
      l: 0.45 + Math.random() * 0.25,
      m: 0.7
    });
}
// spindrift: a gust lifts snow off the face and drives it across in short streaks (x0..x1, y0..y1: the view, world)
export function spindrift(x0, x1, y0, y1) {
  const n = 18 + ((Math.random() * 14) | 0);
  for (let i = 0; i < n; i++)
    emit({
      k: "drift",
      x: x0 + Math.random() * (x1 - x0) * 1.2,
      y: y0 + Math.random() * (y1 - y0),
      vx: -70 - Math.random() * 60,
      vy: 6 + Math.random() * 12,
      g: 0,
      l: 0.5 + Math.random() * 1.1 + (i / n) * 0.6,
      m: 1.4
    });
}
export function pebbles(r) {
  sfx("pebbles");
  for (let i = 0; i < 6; i++)
    emit({
      k: "peb",
      x: r.N.x + (Math.random() - 0.5) * 10,
      y: r.N.y - 10,
      vx: (Math.random() - 0.5) * 16,
      vy: -10 - Math.random() * 16,
      g: 350,
      l: 1.8,
      m: 1.8
    });
}
// a right answer: gold sparks burst out round the climber's chest and drift down (the scene's answer to "WHOOPS!")
// (a short, tight burst: ten sparks for 0.8 s that go out as gold; longer, they faded to cream pixels drifting all
// round the climber and read as stray white dots)
export function sparkle(r) {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.random() * 0.3,
      v = 26 + Math.random() * 20;
    emit({ k: "spark", x: r.N.x, y: r.N.y - 34, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, g: 30, l: 0.8, m: 0.8 });
  }
}
export function pop(r, text) {
  if (RM.matches) return;
  FX.pops.push({ x: r.N.x, y: r.N.y - 58, text, t: 0 });
  sfx("word");
}
// a pop-up word: the signs' 5-pixel font at twice its size, gold with a dark keyline (a lone "z" stays small)
function wordSprite(text) {
  const key = "w|" + text;
  let s = FX.text.get(key);
  if (s) return s;
  // (room above and below the letters for Turkish marks: the dots of İ Ö Ü, the breve of Ğ, the cedilla of Ç Ş)
  const k = text.length > 1 ? 2 : 1,
    w = PF.width(text),
    mk2 = /[ÇŞĞÖÜİçşğöüi]/.test(upper(text)) ? 3 : 0,
    H = 7 + mk2,
    [a, ag] = mk(w + 2, H),
    y0 = 1 + (mk2 ? 2 : 0);
  for (const [dx, dy] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1]
  ])
    PF.draw(ag, text, 1 + dx, y0 + dy, INK);
  PF.draw(ag, text, 1, y0, C.gold);
  const [c, g] = mk((w + 2) * k, H * k);
  g.drawImage(a, 0, 0, (w + 2) * k, H * k);
  if (k > 1) {
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = "rgba(255,255,255,.35)";
    g.fillRect(0, 0, c.width, 5 + (mk2 ? 4 : 0));
  }
  FX.text.set(key, c);
  return c;
}
export function stepParts(dt) {
  FX.parts = FX.parts.filter(p => {
    p.l -= dt;
    p.vy += p.g * dt;
    if (p.k === "conf") {
      p.vy = Math.min(p.vy, 62);
      p.x += Math.sin(FX.time * 3 + p.ph) * 10 * dt;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    return p.l > 0;
  });
  FX.pops = FX.pops.filter(p => (p.t += dt) < 1.1);
}
export function drawParts(g, ox, oy, t) {
  for (const p of FX.parts) {
    const a = p.l / p.m,
      x = R0(p.x) + ox,
      y = R0(p.y) + oy;
    if (p.k === "chalk") rect(g, x, y, 1, 1, p.c || "#ebe7dc");
    else if (p.k === "grit") rect(g, x, y, 1, 1, p.c);
    else if (p.k === "drift") rect(g, x, y, a > 0.4 ? 4 : 2, 1, a > 0.4 ? "#ffffff" : "#dfeaf5");
    // (confetti flutters: each scrap turns edge-on and back as it falls)
    else if (p.k === "conf") {
      const f = Math.floor(t * 9 + p.ph) % 4;
      rect(g, x, y, f === 1 ? 1 : 2, f === 3 ? 1 : 2, p.c);
    }
    // (a spark is a little plus while it is bright, then a single dark gold pixel as it goes out)
    else if (p.k === "spark") {
      if (a > 0.6) {
        rect(g, x - 2, y, 5, 1, C.gold);
        rect(g, x, y - 2, 1, 5, C.gold);
        rect(g, x, y, 1, 1, C.cream);
      } else if (a > 0.3) {
        rect(g, x - 1, y, 3, 1, C.gold);
        rect(g, x, y - 1, 1, 3, C.gold);
      } else rect(g, x, y, 1, 1, "#c8901e");
    } else rect(g, x, y, 2, 2, "#6e6a62");
  }
  for (const p of FX.pops) {
    const k = p.t / 1.1,
      s = wordSprite(p.text);
    if (k > 0.85 && Math.floor(t * 16) % 2) continue;
    g.drawImage(
      s,
      Math.max(4, Math.min(R0(p.x) + ox - (s.width >> 1), FX.vw - s.width - 4)),
      R0(p.y - k * 14) + oy - (k < 0.12 ? R0((0.12 - k) * 30) : 0)
    );
  }
}
