// The celebration at the top of the mountain (the owner's reference, 2026-12-14: "Level Complete!" on a golden
// ribbon banner, a star, gold rays, sparkles and confetti), in place of the big title over the middle of the view: the
// banner drops in near the top so the summit and the climbers stay in sight, the star pops, sparkles twinkle round it,
// and after a few seconds it lifts away. On the scene's effects layer (#fx), never taking a tap; css/summit-banner.css.
import { $, esc } from "../core/base.js";

const SHOW_MS = 4600;
let timer = 0;

export function banner(title, sub) {
  const fx = $("#fx");
  if (!fx) return;
  fx.querySelectorAll(".sban").forEach(x => x.remove());
  clearTimeout(timer);
  const el = document.createElement("div");
  el.className = "sban";
  el.innerHTML = `<i class="sb-rays"></i>${[...Array(8)].map((_, i) => `<i class="sb-sp" style="--i:${i}"></i>`).join("")}<div class="sb-rib"><span class="sb-star"></span><div class="sb-txt"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</div></div>`;
  fx.appendChild(el);
  timer = setTimeout(() => el.remove(), SHOW_MS);
}
