import { tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { acctNamed } from "../net/account.js";
import { esc } from "../core/base.js";
import { fmtDur, popc } from "../rules/route.js";
import { ICON } from "./icons.js";
import { profStars, profSummits, profile } from "../rules/profile.js";
/* ---------- the profile, on the title screen ---------- */
export function profileHtml() {
  const p = profile(),
    n = profSummits(p),
    st = profStars(p),
    best = Object.entries(p.peaks)
      .filter(([k, v]) => MOUNTAINS[k] && v.ms && popc(v.g) === 3)
      .sort((a, b) => a[1].ms - b[1].ms)
      .slice(0, 5);
  const days = Object.keys(p.daily).length,
    cell = (k, v) => `<div class="scell"><b>${v}</b><span>${k}</span></div>`;
  return `<div class="sgrid p4">${cell(tt("Summits"), n)}${cell(tt("Stars"), `${st}/${Object.keys(MOUNTAINS).length * 3}`)}${cell(tt("Maps"), `${Object.keys(p.maps).length}/${MAPS.length}`)}${cell(tt("Daily climbs"), days)}</div>
    <div class="clabel">${tt("Maps collected")}</div><div class="pmaps">${MAPS.map((M, i) => `<span class="${p.maps[i] ? "on" : ""}">${ICON.flag}<b lang="en">${esc(M.name)}</b></span>`).join("")}</div>
    <div class="clabel">${tt("Best three-star ascents")}</div>
    ${best.length ? `<ol class="lbl">${best.map(([k, v], i) => `<li><i>${i + 1}</i><b>${esc(MOUNTAINS[k].name)}</b><span>${fmtDur(v.ms)}</span></li>`).join("")}</ol>` : `<p class="note">${tt("Climb a mountain with no falls and no hooks to set one.")}</p>`}
    <p class="note">${typeof acctNamed === "function" && acctNamed() ? tt("Saved to your account.") : tt("Kept on this device. Sign in to keep it on every device.")}</p>`;
}
