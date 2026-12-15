import { LANG, tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { ACCT, acctNamed, acctSignOut } from "../net/account.js";
import { LS } from "../core/store.js";
import { $, S, asset, esc } from "../core/base.js";
import { fmtDur, popc } from "../rules/route.js";
import { goLobby } from "../net/session.js";
import { ICON } from "./icons.js";
import { AVATARS, avatarOf, avatarSrc, profNumbers, profile, progressHtml, setAvatar } from "../rules/profile.js";
import { badgesHtml } from "../rules/badges.js";
import { CHARS, CS, charScreen, gsClose, gsOpen, openCharTitle, shownChar } from "./climber-select.js";
import { sfx } from "../audio/sfx.js";
/* ---------- the profile panel: the account and the climber's numbers ----------
   Opened from the account button in the corner (and Profile in the menu). Same stage as the climber select: the
   climber they last chose as the avatar, their name and account, and tiles of numbers. Laid out as the owner's
   profile reference (css/wood-ui-profile.css): the name on a ribbon, the climber they climb as standing in a framed
   landscape, the rank and its bar, the numbers as rows with an icon each. A climb played is one whose
   first question came up; a summit is a win; one not (yet) finished counts as unfinished. */
// (a time as a clock: 5:12, or 1:02:09 past an hour)
const clockOf = ms => {
  const t = Math.round(ms / 1000),
    h = Math.floor(t / 3600),
    m = Math.floor(t / 60) % 60,
    x = String(t % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`;
};
export function myChar() {
  const t = S.team;
  if (t && t.members[S.uid]) return shownChar(t, S.uid);
  const c = LS.get("char", null);
  return CHARS.some(x => x.id === c && !x.soon) ? c : "lumberjack";
}
export function openProfile() {
  let el = $("#profPanel");
  // (already open: it stays as it is; one still fading out is replaced by a fresh one)
  if (el && !el.dataset.closing) {
    el.querySelector("#pfClose")?.focus({ preventScroll: true });
    return;
  }
  sfx("pop");
  if (el) el.remove();
  const p = profile(),
    N = profNumbers(p),
    named = typeof acctNamed === "function" && acctNamed(),
    u = named ? ACCT.user : null,
    ch = CHARS.find(c => c.id === myChar());
  const via = u
    ? { "google.com": "Google", password: tt("email") }[
        (u.providerData || []).map(x => x && x.providerId).find(Boolean)
      ] || ""
    : "";
  const since =
    u && u.metadata && u.metadata.creationTime
      ? new Date(u.metadata.creationTime).toLocaleDateString(LANG === "tr" ? "tr-TR" : "en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric"
        })
      : "";
  const best = Object.entries(p.peaks)
    .filter(([k, v]) => MOUNTAINS[k] && v.ms && popc(v.g) === 3)
    .sort((a, b) => a[1].ms - b[1].ms)
    .slice(0, 5);
  let tk = 0;
  const tile = (lab, val, cls = "", icon = "") =>
    `<div class="pf-tile ${cls}" style="--k:${tk++}">${icon}<span>${lab}</span><b>${val}</b></div>`;
  el = document.createElement("div");
  el.id = "profPanel";
  el.className = "gscreen profpanel";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", tt("Your profile"));
  el.innerHTML = `<div class="gs-sky" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
   <div class="pf-wrap"><button class="ibtn pf-x xbtn" type="button" aria-label="${tt("Close")}">${ICON.x}</button>
    <div class="gs-eyebrow">${named ? tt("Your profile") : tt("Guest climber")}</div>
    <div class="pf-name pf-ribbon">${esc(S.myName || (u && u.displayName) || tt("Climber"))}</div>
    <div class="pf-scene" aria-hidden="true"><img class="pf-fig" src="${asset(`assets/climbers/${ch.id}/idle/0.png`)}" alt=""></div>
    <div class="pf-head"><div class="pf-av"><div class="cs-glow" aria-hidden="true"></div><img src="${avatarSrc(avatarOf())}" alt="${tt("Your avatar")}">${named ? `<i class="pf-dot" title="${tt("Signed in")}"></i>` : ""}</div>
      <div class="pf-id"><div class="pf-name">${esc(S.myName || (u && u.displayName) || tt("Climber"))}</div>
        <div class="pf-meta">${named ? `<span class="pf-in">${via ? tt("Signed in with {via}", { via }) : tt("Signed in")}</span> ${esc(u.email || "")}${since ? " · " + tt("since {d}", { d: esc(since) }) : ""}` : tt("Playing as a guest on this device")}</div>
        <div class="pf-meta">${tt("Climbs as <b>{name}</b>", { name: esc(ch.name) })} · <button class="linkbtn pf-chg" id="pfChar" type="button">${tt("Change climber")}</button></div></div></div>
    ${progressHtml(p)}
    ${badgesHtml(p)}
    <div class="gs-label">${tt("Avatar")}</div>
    <div class="pf-avs" role="radiogroup" aria-label="${tt("Avatar")}">${AVATARS.map(a => `<button type="button" class="pf-avo ${a.id === avatarOf() ? "on" : ""}" role="radio" aria-checked="${a.id === avatarOf()}" data-av="${a.id}" title="${esc(a.name)}"><img src="${avatarSrc(a.id)}" alt="${esc(a.name)}"></button>`).join("")}</div>
    <div class="pf-grid">
      ${tile(tt("Climbs played"), N.played, "", ICON.rope)}${tile(tt("Summits"), N.summits, "good", ICON.flag)}${tile(tt("Unfinished"), N.unfinished, "", ICON.tent)}
      ${tile(tt("Summit rate"), N.played ? N.rate + "%" : "–", "", ICON.up)}${tile(tt("Best score"), N.best != null ? N.best : "–", "gold", ICON.star)}${tile(tt("Fastest summit"), N.fastest ? clockOf(N.fastest) : "–", "", ICON.clock)}
      ${tile(tt("Stars"), `${N.stars}<small>/${Object.keys(MOUNTAINS).length * 3}</small>`, "gold", ICON.star)}${tile(tt("Maps"), `${N.maps}<small>/${MAPS.length}</small>`, "", ICON.mtn)}${tile(tt("Daily climbs"), N.daily, "", ICON.flag)}
      ${tile(tt("Questions"), N.q, "", ICON.ask)}${tile(tt("Right"), N.acc != null ? N.acc + "%" : "–", "good", ICON.heart)}${tile(tt("Falls"), N.falls, "", ICON.anchor)}</div>
    <div class="gs-label">${tt("Best three-star ascents")}</div>
    ${best.length ? `<ol class="lbl">${best.map(([k, v], i) => `<li><i>${i + 1}</i><b>${esc(MOUNTAINS[k].name)}</b><span>${fmtDur(v.ms)}</span></li>`).join("")}</ol>` : `<p class="note">${tt("Climb a mountain with no falls and no hooks to set one.")}</p>`}
    <div class="pf-acts">${named ? `<button class="btn ghost" id="pfOut">${tt("Sign out")}</button>` : `<button class="btn rope" id="pfIn">${tt("Sign in")}</button>`}<button class="btn" id="pfClose">${tt("Close")}</button></div>
    <p class="note pf-foot">${named ? tt("Saved to your account, on every device.") : tt("Kept on this device only until you sign in.")}</p></div>`;
  el.dataset.named = String(named);
  el.querySelectorAll(".pf-avo").forEach(
    b =>
      (b.onclick = () => {
        sfx("pop");
        setAvatar(b.dataset.av);
        el.querySelectorAll(".pf-avo").forEach(x => {
          const on = x === b;
          x.classList.toggle("on", on);
          x.setAttribute("aria-checked", String(on));
        });
        const im = el.querySelector(".pf-av img");
        im.src = avatarSrc(b.dataset.av);
      })
  );
  gsOpen(el);
  const close = () => gsClose(el, () => el.remove());
  el.querySelector(".pf-x").onclick = close;
  el.querySelector("#pfClose").onclick = close;
  el.onclick = e => {
    if (e.target === el) close();
  };
  // (Escape closes it even before focus has moved into it)
  const onEsc = e => {
    if (!el.isConnected) {
      removeEventListener("keydown", onEsc, true);
      return;
    }
    if (e.key === "Escape" && !el.dataset.closing) {
      e.stopPropagation();
      close();
    }
  };
  addEventListener("keydown", onEsc, true);
  setTimeout(() => el.querySelector("#pfClose")?.focus({ preventScroll: true }), 60);
  el.querySelector("#pfOut")?.addEventListener("click", () => {
    close();
    acctSignOut();
  });
  el.querySelector("#pfIn")?.addEventListener("click", () => {
    close();
    if (S.code && typeof goLobby === "function") goLobby();
    setTimeout(() => S.openSec && S.openSec("secAcct"), S.code ? 300 : 0);
  });
  el.querySelector("#pfChar")?.addEventListener("click", () => {
    close();
    if (S.team && S.team.members[S.uid]) {
      S.charOpen = true;
      CS.view = null;
      charScreen(S.team, true);
    } else openCharTitle();
  });
}
