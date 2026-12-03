import { $, esc } from "../core/base.js";
import { FX, RM } from "./state.js";
import { C, R0 } from "./pixels.js";
/* ---------- overlays: pixel title cards, captions and confetti ---------- */
export function title(text, sub, tone) {
  const fx = $("#fx");
  if (!fx) return;
  fx.querySelectorAll(".tcard").forEach(x => x.remove());
  const el = document.createElement("div");
  el.className = "tcard " + (tone || "");
  el.innerHTML = `<b>${[...text].map((ch, i) => `<span style="--i:${i}">${ch === " " ? "&nbsp;" : esc(ch)}</span>`).join("")}</b>${sub ? `<small>${esc(sub)}</small>` : ""}`;
  fx.appendChild(el);
  setTimeout(() => el.remove(), 2700);
}
export function caption(text) {
  const fx = $("#fx");
  if (!fx) return;
  fx.querySelectorAll(".cap").forEach(x => x.remove());
  const el = document.createElement("div");
  el.className = "cap";
  el.textContent = text;
  fx.appendChild(el);
  setTimeout(() => el.remove(), 2900);
}
// confetti: scraps of colour let go across the top of the view, drawn on the scene's own pixel grid
export function confetti(n = 28) {
  const c = FX.cam;
  if (!c || RM.matches) return;
  const cols = [C.red, C.gold, "#2f8f8a", C.cream, "#9bd16a"],
    top = -R0(c.my - c.y);
  for (let i = 0; i < n * 2 && FX.parts.length < 300; i++)
    FX.parts.push({
      k: "conf",
      x: Math.random() * FX.vw - FX.ox,
      y: top - 6 + Math.random() * FX.vh * 0.3,
      vx: (Math.random() - 0.5) * 14,
      vy: 14 + Math.random() * 30,
      g: 60,
      l: 3.5 + Math.random() * 2,
      m: 6,
      c: cols[i % cols.length],
      ph: Math.random() * 6
    });
}
