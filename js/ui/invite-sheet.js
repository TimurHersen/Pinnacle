import { tt } from "../core/i18n.js";
import { $, S, esc } from "../core/base.js";
import { invite } from "./menu.js";
import { sfx } from "../audio/sfx.js";
import { SHEET_OUT } from "./sheet-motion.js";
/* ---------- right after a new rope team is made (redesign T06, the owner's yes on 2026-12-18) ----------
   A new expedition goes straight to asking the partner along: a small paper sheet over whatever comes next (the
   climber select) with the team's code, a green "Invite your partner" (the share sheet on a phone, the link copied
   elsewhere: menu.js invite) and "Later". It shows once, for the team just made. */
export function showInviteSheet() {
  const t = S.team;
  if (!t || $("#invSheet")) return;
  const el = document.createElement("div");
  el.id = "invSheet";
  el.className = "invsheet";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-labelledby", "invSheetT");
  el.innerHTML = `<div class="iv-paper"><div class="mplank iv-title" id="invSheetT">${tt("Rope team ready!")}</div>
    <p class="iv-team">${esc(t.name)}</p>
    <p class="iv-note">${tt("Your partner joins with the invite link or this code:")}</p>
    <p class="iv-code">${esc(t.code)}</p>
    <button class="btn rope" id="ivGo" type="button">${tt("Invite your partner")}</button>
    <button class="btn" id="ivLater" type="button">${tt("Later")}</button></div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add("in"));
  const close = () => {
    el.classList.remove("in");
    setTimeout(() => el.remove(), SHEET_OUT);
  };
  el.querySelector("#ivGo").onclick = async () => {
    sfx("confirm");
    await invite();
    close();
  };
  el.querySelector("#ivLater").onclick = () => {
    sfx("back");
    close();
  };
  el.onkeydown = e => {
    if (e.key === "Escape") close();
  };
  setTimeout(() => el.querySelector("#ivGo")?.focus({ preventScroll: true }), 60);
}
