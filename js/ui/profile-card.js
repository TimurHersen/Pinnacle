import { tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { asset, esc } from "../core/base.js";
import { profNumbers, profile } from "../rules/profile.js";
import { profPoints, rankOf } from "../rules/points.js";
import { CHARS } from "./climber-select.js";
import { myChar, openProfile } from "./profile-panel.js";
import { sfx } from "../audio/sfx.js";
/* ---------- the Profile sheet's head (redesign T05, the owner's yes on 2026-12-18) ----------
   The title's account plate opens one Profile sheet (the lobby's secAcct card): your name (the name card, shown with
   it), the climber you climb as with your rank and points, your stars, summits and maps, a plank to the full profile
   (badges, avatar, every number), then the account: signed out, what signing in keeps above the sign-in buttons. This
   file draws the part above the account and is redrawn each time the sheet opens, so the numbers are current. */
export function renderProfileCard(el) {
  if (!el) return;
  const p = profile(),
    N = profNumbers(p),
    pts = profPoints(p),
    R = rankOf(pts),
    ch = CHARS.find(c => c.id === myChar()) || CHARS[0],
    cell = (lab, v) => `<div class="pc-num"><b>${v}</b><span>${lab}</span></div>`;
  el.innerHTML = `<div class="pc-who"><span class="pc-fig" style="background-image:url('${asset(`assets/avatars/${ch.id}.png`)}')"></span>
      <div class="pc-id"><b>${esc(R.name)}</b><span>${tt("{n} points", { n: pts.toLocaleString("en-GB") })}</span>
        <span>${tt("Climbs as <b>{name}</b>", { name: `<i lang="en">${esc(ch.name)}</i>` })}</span></div></div>
    <div class="pc-nums">${cell(tt("Stars"), `${N.stars}<small>/${Object.keys(MOUNTAINS).length * 3}</small>`)}${cell(tt("Summits"), N.summits)}${cell(tt("Maps"), `${N.maps}<small>/${MAPS.length}</small>`)}</div>
    <button class="btn nav mplank" id="pcFull" type="button">${tt("Full profile")}</button>`;
  el.querySelector("#pcFull").onclick = () => {
    sfx("nav");
    openProfile();
  };
}
