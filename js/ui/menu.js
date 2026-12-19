import { tt } from "../core/i18n.js";
import { $, S, esc, fb, memberIds, now, toast } from "../core/base.js";
import { fmtDur } from "../rules/route.js";
import { BONUS, RELAXED, guarded } from "../rules/actions.js";
import { logLine, logText, settingsHtml, syncSettings } from "./settings.js";
import { TV, inviteLink } from "./lobby.js";
import { goLobby, updateOnline } from "../net/session.js";
import { ICON, stars } from "./icons.js";
import { routeMap } from "./route-map.js";
import { askNotify } from "./join-notice.js";
import { sfx } from "../audio/sfx.js";
import { sheetOut } from "./sheet-motion.js";
/* ============================== THE MENU ==============================
   Over the climb: the route map, the team's record and log, the settings, the invite and the way out. In four tabs
   (the owner's call, T17 of the redesign, 2026-12-19: one long scroll on a phone hid "Back to the climb" below the
   fold), with the way back to the climb and out to the title always in view under them. */
const TABS = ["route", "record", "log", "set"];
// the tab open, kept while the menu is redrawn (a setting changed) and the next time it opens in this visit
let tab = "route";
export function openMenu() {
  const t = S.team,
    el = $("#menu");
  if (!t || !el) return;
  const st = t.stats || {},
    b = st.best,
    two = memberIds(t).length > 1;
  const names = { route: tt("Route"), record: tt("Record"), log: tt("Log"), set: tt("Settings") };
  const row = (k, v) => `<div class="line"><span class="who">${k}</span><span class="what">${v}</span></div>`;
  const pane = (k, h) =>
    `<section class="mpane" id="mp-${k}" role="tabpanel" aria-labelledby="mt-${k}"${k === tab ? "" : " hidden"}>${h}</section>`;
  const log = t.log
    .slice(-12)
    .reverse()
    .map(l => `<li>${esc(logText(l))}</li>`)
    .join("");
  el.innerHTML = `<div class="panel msheet mtabbed" role="dialog" aria-modal="true" aria-label="${tt("Menu")}">
    <div class="mhead"><div><div class="clabel">${tt("Rope team")} · ${esc(t.code)}</div><div class="qtitle">${esc(t.name)}</div></div><button class="ibtn xbtn" id="menuX" type="button" aria-label="${tt("Close")}">${ICON.x}</button></div>
    <div class="seg mtabs" role="tablist">${TABS.map(k => `<button type="button" role="tab" id="mt-${k}" data-tab="${k}" aria-controls="mp-${k}" aria-selected="${k === tab}" tabindex="${k === tab ? 0 : -1}">${names[k]}</button>`).join("")}</div>
    <div class="mbody">
      ${pane("route", `<h3>${tt("Route map")}</h3>${routeMap(t)}`)}
      ${pane("record", `<h3>${tt("Team record")}</h3><div class="lines">${row(tt("Summits"), st.summits || 0)}${b ? row(tt("Best ascent"), `${stars(b)} ${tt("{r}/{q} right", { r: b.right, q: b.q })}${b.ms ? ` · ${fmtDur(b.ms)}` : ""}`) : ""}${row(tt("Questions"), st.rounds || 0)}${two ? row(tt("In sync"), st.synced || 0) : ""}${row(tt("Falls"), st.falls || 0)}</div>`)}
      ${pane("log", `<h3>${tt("Expedition log")}</h3>${log ? `<ol class="log">${log}</ol>` : `<p class="note">${tt("Nothing yet: the log fills as you climb.")}</p>`}`)}
      ${pane(
        "set",
        `<div class="msec"><h3>${tt("Team settings")}</h3><div class="setrow">${tt("Relaxed timer")} <button class="btn ghost" id="slowBtn" aria-pressed="${!!t.opts?.slow}">${t.opts?.slow ? tt("On") : tt("Off")}</button></div><p class="note">${tt("Half as much time again on every question, for both climbers. From the next question.")}</p><button class="btn" id="menuInvite">${two ? tt("Share invite link") : tt("Invite partner")}</button></div>
        ${simHtml(t)}<div class="msec"><h3>${tt("Settings")}</h3>${settingsHtml()}</div>`
      )}
    </div>
    <div class="actions mfoot"><button class="btn rope" id="menuBack">${tt("Back to the climb")}</button><button class="btn nav mplank" id="menuLeave">${tt("Leave to title")}</button></div></div>`;
  el.hidden = false;
  syncSettings();
  sfx("pop");
  wireTabs(el);
  el.querySelectorAll("[data-sim]").forEach(
    b => (b.onclick = () => setSim(b.dataset.sim === "off" ? null : +b.dataset.sim))
  );
  el.querySelectorAll("[data-stand]").forEach(b => (b.onclick = () => standIn(+b.dataset.stand)));
  $("#menuX").onclick = $("#menuBack").onclick = closeMenu;
  $("#menuInvite").onclick = invite;
  $("#slowBtn").onclick = () => setSlow(!t.opts?.slow);
  $("#menuLeave").onclick = goLobby;
  el.onclick = e => {
    if (e.target === el) closeMenu();
  };
  $("#menuBack").focus({ preventScroll: true });
}
// the tabs swap panes in place (nothing is redrawn); arrow keys move along them, as tabs do
function wireTabs(el) {
  const btns = [...el.querySelectorAll(".mtabs [role=tab]")];
  const show = (k, focus) => {
    if (k !== tab) sfx("page");
    tab = k;
    btns.forEach(b => {
      const on = b.dataset.tab === k;
      b.setAttribute("aria-selected", on);
      b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    el.querySelectorAll(".mpane").forEach(p => (p.hidden = p.id !== "mp-" + k));
    el.querySelector(".mbody").scrollTop = 0;
  };
  btns.forEach((b, i) => {
    b.onclick = () => show(b.dataset.tab);
    b.onkeydown = e => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      show(btns[(i + d + btns.length) % btns.length].dataset.tab, true);
    };
  });
}
/* A simulated partner, for trying the two-climber game alone: a member of the team (id SIM) that this player's
   game answers for, right as often as the chosen hit rate, and that votes the way this player does on the map and
   at camp. A real partner who joins takes its place on the rope. */
export const SIM = "sim",
  SIM_RATES = [25, 50, 75, 100];
export const simOf = t => (t && t.members && t.members[SIM] && t.members[SIM].sim != null ? t.members[SIM] : null);
// a partner who has been away this long can have a stand-in take their place, so the climber left on the rope isn't
// stuck: the rope can't climb without both, and nobody else could ever take the seat. They take it back by joining
// the team again (js/ui/lobby.js hands a returning climber the stand-in's place)
const AWAY_MS = 5 * 60000;
export const awayPartner = t => {
  const id = memberIds(t).find(id => id !== S.uid && id !== SIM);
  return id && !S.online.has(id) && S.awaySince?.[id] && Date.now() - S.awaySince[id] > AWAY_MS ? id : null;
};
function simHtml(t) {
  const sm = simOf(t),
    n = memberIds(t).length,
    away = !sm && n > 1 && t.members[S.uid] ? awayPartner(t) : null;
  if (!TV() && away)
    return `<div class="msec"><h3>${tt("Simulated partner")}</h3><p class="simnote">${tt("{name} has been away for a while. A stand-in can climb in their place until they're back. How often should it be right?", { name: esc(t.members[away].name || tt("Your partner")) })}</p>
    <div class="actions simrow">${SIM_RATES.map(r => `<button class="btn ghost" data-stand="${r}">${r}%</button>`).join("")}</div></div>`;
  if (TV() || (!sm && n > 1)) return "";
  return `<div class="msec"><h3>${tt("Simulated partner")}</h3><p class="simnote">${sm ? tt("A stand-in is on the rope with you. It answers right this often:") : tt("Try the two-climber game alone: a stand-in answers for the second climber. How often should it be right?")}</p>
    <div class="actions simrow">${SIM_RATES.map(r => `<button class="btn ${sm && sm.sim === r ? "rope" : "ghost"}" data-sim="${r}">${r}%</button>`).join("")}${sm ? `<button class="btn ghost" data-sim="off">${tt("Remove")}</button>` : ""}</div></div>`;
}
function setSim(rate) {
  guarded(t => {
    const sm = simOf(t);
    if (rate == null) {
      if (!sm) return null;
      delete t.members[SIM];
      if (t.exp.up) delete t.exp.up[SIM];
      delete t.round.votes[SIM];
      if (t.round.leader === SIM) t.round.leader = S.uid;
      t.log = t.log.slice(-39);
      t.log.push(logLine("The simulated partner left the rope.", {}));
      return t;
    }
    if (sm) {
      sm.sim = rate;
      return t;
    }
    if (memberIds(t).length > 1) return null;
    t.members[SIM] = { name: tt("Sim climber"), joined: Date.now(), sim: rate };
    t.log = t.log.slice(-39);
    t.log.push(logLine("A simulated partner clipped in (right {rate}% of the time).", { rate }));
    return t;
  }).then(() => {
    closeMenu();
    setTimeout(updateOnline, 600);
    toast(
      rate == null ? tt("Simulated partner removed") : tt("Simulated partner: right {rate}% of the time", { rate })
    );
  });
}
// the relaxed timer: the team's (both climbers see one clock), from the next question (js/rules/actions.js secsFor)
function setSlow(on) {
  sfx(on ? "toggleon" : "toggleoff");
  guarded(t => {
    if (!!t.opts?.slow === on) return null;
    t.opts = { ...(t.opts || {}), slow: on };
    t.log = t.log.slice(-39);
    t.log.push(
      logLine(on ? "{name} turned on the relaxed timer." : "{name} turned off the relaxed timer.", {
        name: t.members[S.uid]?.name || ""
      })
    );
    return t;
  }).then(() => {
    openMenu();
    toast(on ? tt("Relaxed timer on: {x}× the time, from the next question", { x: RELAXED }) : tt("Relaxed timer off"));
  });
}
// the stand-in takes the away partner's place on the rope: their height, their vote and their turn to lead
function standIn(rate) {
  guarded(t => {
    const id = awayPartner(t);
    if (!id || simOf(t)) return null;
    const name = t.members[id].name || tt("Partner");
    delete t.members[id];
    t.members[SIM] = { name: tt("Sim climber"), joined: Date.now(), sim: rate };
    if (t.exp.up && t.exp.up[id] != null) {
      t.exp.up[SIM] = t.exp.up[id];
      delete t.exp.up[id];
    }
    if (t.round.votes?.[id]) {
      t.round.votes[SIM] = t.round.votes[id];
      delete t.round.votes[id];
    }
    if (t.round.leader === id) t.round.leader = SIM;
    t.log = t.log.slice(-39);
    t.log.push(logLine("A stand-in took {name}'s place while they're away.", { name }));
    return t;
  }).then(() => {
    closeMenu();
    setTimeout(updateOnline, 600);
    toast(tt("A stand-in is on the rope. Your partner can join again to take their place back."));
  });
}
// (run from the tick, by the one real climber: the stand-in's answer a few seconds into the question, and its votes)
export function simTick(t) {
  const sm = simOf(t);
  if (!sm || !t.members[S.uid]) return;
  const r = t.round;
  if (r.phase === "answer") {
    if (S.answers[SIM] || S._simSent === r.id) return;
    if (S._simFor !== r.id) {
      S._simFor = r.id;
      S._simAt = r.startedAt + Math.min(2000 + Math.random() * 6000, Math.max(500, r.dur * 1000 - 1500));
    }
    if (now() < S._simAt) return;
    S._simSent = r.id;
    const right = r.order.indexOf(0),
      cut = Array.isArray(r.cut) ? r.cut : [],
      wrong = r.order.map((k, i) => i).filter(i => i !== right && !cut.includes(i)),
      ok = Math.random() * 100 < sm.sim;
    fb.put(`answers/${S.code}/${r.id}/${SIM}`, {
      roundId: r.id,
      uid: SIM,
      at: Date.now(),
      choice: ok || !wrong.length ? right : wrong[Math.floor(Math.random() * wrong.length)]
    }).catch(() => {
      S._simSent = null;
    });
  } else if (r.phase === "camp") {
    // (at camp the stand-in picks its own piece a moment after this climber: half the time the same, else another,
    // so the draw between two different picks can be tried alone)
    const mine = (r.votes || {})[S.uid]?.bonus;
    if (!mine || (r.votes || {})[SIM]?.bonus || S._simCamp === r.id) return;
    if (S._simCampFor !== r.id) {
      S._simCampFor = r.id;
      S._simCampAt = Date.now() + 1200;
    }
    if (Date.now() < S._simCampAt) return;
    S._simCamp = r.id;
    const other = Object.keys(BONUS).filter(k => k !== mine),
      k = Math.random() < 0.5 ? mine : other[Math.floor(Math.random() * other.length)];
    fb.put(`teams/${S.code}/round/votes/${SIM}`, { bonus: k, at: now() }).catch(() => {
      S._simCamp = null;
    });
  } else if (r.phase === "map") {
    const mine = (r.votes || {})[S.uid],
      its = (r.votes || {})[SIM],
      k = JSON.stringify(mine || null);
    if (
      mine &&
      k !== JSON.stringify(its || null) &&
      S._simVote !== r.id + k &&
      Date.now() - (S._simVoteAt || 0) > 800
    ) {
      S._simVote = r.id + k;
      S._simVoteAt = Date.now();
      fb.put(`teams/${S.code}/round/votes/${SIM}`, mine).catch(() => {
        S._simVote = null;
      });
    }
  }
}
export function closeMenu() {
  const el = $("#menu");
  if (el && !el.hidden)
    sheetOut(el, () => {
      el.hidden = true;
      el.innerHTML = "";
    });
}
addEventListener("keydown", e => {
  if (e.key === "Escape") closeMenu();
});
// the invite: on a phone it goes out through the share sheet (messages, mail…); elsewhere the link is copied. Sending
// it is when the player leaves the game to wait, so that's when the game asks to tell them when their partner joins
export async function invite() {
  const t = S.team;
  if (!t) return;
  const l = inviteLink(t.code);
  askNotify();
  if (navigator.share && matchMedia("(pointer:coarse)").matches) {
    try {
      await navigator.share({
        title: "Pinnacle",
        text: tt("Rope up with me on Pinnacle (team code {code})", { code: t.code }),
        url: l
      });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(l);
    toast(tt("Invite link copied"));
  } catch (e) {
    toast(tt("Invite link: {link}", { link: l }));
  }
}
