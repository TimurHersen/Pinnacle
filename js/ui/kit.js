import { LANG, tn, tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { S, esc, fb, fmt, memberIds, nameOf, partnerId, toast } from "../core/base.js";
import { fmtDur, newExp, starsOf, total } from "../rules/route.js";
import { DAILY, dailyMtn, dayOf } from "../rules/questions.js";
import { CHARM_MAPS, campVote, charmOK, chooseDaily, mapsGot } from "../rules/actions.js";
import { TV } from "./lobby.js";
import { ICON } from "./icons.js";
import { portrait } from "./portraits.js";
import { SIM, openMenu } from "./menu.js";
import { leaderOf, lookOf } from "./render.js";
import { renderWorld } from "./map-panel.js";
import { profStars, profile } from "../rules/profile.js";
import { lbFill } from "../net/leaderboards.js";
import { CS, charScreen } from "./climber-select.js";
import { sfx } from "../audio/sfx.js";
/* ---------- the kit: rope colours, summit flags, the lucky charm ---------- */
const ROPES = [
  { id: "orange", name: tt("Orange"), maps: 0, c: { l: "#ffc27a", m: "#e8792b", s: "#b3521a" } },
  { id: "blue", name: tt("Glacier blue"), maps: 1, c: { l: "#a8d4ff", m: "#3c86e0", s: "#1f4f96" } },
  { id: "green", name: tt("Moss green"), maps: 2, c: { l: "#bdf08e", m: "#4caf3c", s: "#2a6e22" } },
  { id: "violet", name: tt("Violet"), maps: 4, c: { l: "#e2b6ff", m: "#9a4ee0", s: "#5c2496" } },
  { id: "gold", name: tt("Gold"), maps: 6, c: { l: "#fff0a0", m: "#f2c233", s: "#a87a10" } }
];
const FLAGS = [
  { id: "red", name: tt("Red"), stars: 0, c: "#d23c2a" },
  { id: "blue", name: tt("Blue"), stars: 12, c: "#3c78d8" },
  { id: "green", name: tt("Green"), stars: 30, c: "#3caa5a" },
  { id: "gold", name: tt("Gold"), stars: 60, c: "#f2b233" }
];
function starsGot(t) {
  const team = Object.keys(t.stats?.peaks || {}).reduce((a, k) => a + starsOf(t, k), 0);
  return Math.max(team, profStars(profile()));
}
export const ropeOf = t => ROPES.find(x => x.id === t?.look?.rope) || ROPES[0],
  flagOf = t => FLAGS.find(x => x.id === t?.look?.flag) || FLAGS[0];
async function setLook(part, val) {
  if (TV() || !S.code) return;
  sfx("pop");
  try {
    await fb.patch(`teams/${S.code}/look`, { [part]: val });
  } catch (e) {
    toast(tt("Couldn't save that."));
  }
}

/* ---------- on the map: the daily climb and the kit, each opening a card, the climber select and the team menu ---------- */
export function toolsHtml(t) {
  if (TV()) return "";
  const day = dayOf(),
    done = (t.stats?.daily || {})[day];
  return `<button class="wtool ${S.mapPop === "@daily" ? "on" : ""}" data-k="@daily">${ICON.flag}<span>${tt("Daily climb")}</span>${done ? "" : `<i class="dot"></i>`}</button>
    <button class="wtool ${S.mapPop === "@kit" ? "on" : ""}" data-k="@kit">${ICON.hook}<span>${tt("Kit")}</span></button>
    <button class="wtool" data-k="@char"><img class="wtface" src="${typeof portrait === "function" ? portrait(lookOf(t, S.uid)) : ""}" alt=""><span>${tt("Climber")}</span></button>
    <button class="wtool" data-k="@menu"><svg class="px" viewBox="0 0 9 8" shape-rendering="crispEdges" aria-hidden="true"><path d="M1 1h7v1H1zM1 3.5h7v1H1zM1 6h7v1H1z" fill="currentColor"/></svg><span>${tt("Menu")}</span></button>`;
}
export function wireTools(el) {
  el.querySelectorAll(".wtool").forEach(
    b =>
      (b.onclick = e => {
        e.stopPropagation();
        sfx("pop");
        // (the team's menu: the bar that held it is off the map, as on the owner's reference)
        if (b.dataset.k === "@menu") {
          openMenu();
          return;
        }
        if (b.dataset.k === "@char") {
          S.charOpen = true;
          CS.view = null;
          S.mapPop = null;
          charScreen(S.team, true);
          return;
        }
        S.mapPop = S.mapPop === b.dataset.k ? null : b.dataset.k;
        S.worldKey = null;
        renderWorld(S.team);
      })
  );
}
export function toolPopHtml(t, k) {
  if (k === "@daily") {
    const day = dayOf(),
      m = MOUNTAINS[dailyMtn(day)],
      done = (t.stats?.daily || {})[day],
      ids = memberIds(t),
      v = t.round.votes || {},
      pid = partnerId(t);
    const lead = ids.length < 2 || leaderOf(t) === S.uid || leaderOf(t) === SIM || (pid && v[pid]?.mtn === "@daily"),
      mine = v[S.uid]?.mtn === "@daily";
    const e = Object.assign(newExp(1), { m: dailyMtn(day), daily: day, choice: DAILY.route.slice() });
    return `<div class="wphead"><b>${tt("Daily climb")}</b><button class="ibtn wpx xbtn" type="button" aria-label="${tt("Close")}">${ICON.x}</button></div>
      <div class="dyhead"><span class="dyday">${ICON.flag}${new Date(day + "T12:00:00Z").toLocaleDateString(LANG === "tr" ? "tr-TR" : "en-GB", { weekday: "long", day: "numeric", month: "long" })}</span></div>
      <ul class="dytasks">
        <li>${ICON.mtn}<div><b>${tt("{n} pitches", { n: total(e) })}</b><small lang="en">${esc(m.name)} · ${fmt(m.alt.top)} m</small></div></li>
        <li>${ICON.ask}<div><b>${tt("Same questions for every team")}</b><small>${tt("In the same order")}</small></div></li>
        <li class="${done ? "on" : ""}">${ICON.clock}<div><b>${tt("The fastest to the top leads")}</b><span class="dybar"><i style="width:${done ? 100 : 0}%"></i><em>${done ? 1 : 0} / 1</em></span></div><span class="dybox">${done ? ICON.star : ICON.starOff}</span></li>
      </ul>
      ${
        done
          ? `<div class="result good">${ICON.flag}<div><b>${tt("Climbed today in {t}", { t: fmtDur(done.ms) })}</b><span>${tt("{r}/{q} right. A new route tomorrow.", { r: done.right, q: done.q })}</span></div></div>`
          : lead
            ? `<button class="btn rope" id="dailyGo">${tt("Set off on the daily climb")}</button>`
            : mine
              ? `<p class="note">${tt("Waiting for {name} to choose it too.", { name: esc(nameOf(pid)) })}</p>`
              : `<button class="btn rope" id="dailyPick">${tt("Choose the daily climb")}</button>`
      }
      <div class="clabel">${tt("Today's fastest")}</div><div class="lbbox dylb" id="lbDaily"></div>`;
  }
  if (k === "@kit") {
    const maps = mapsGot(t),
      stars = starsGot(t),
      rp = ropeOf(t),
      fl = flagOf(t);
    const sw = (list, cur, part, need, col) =>
      list
        .map(x => {
          const ok = need(x) === true;
          return `<button class="kitsw ${x.id === cur.id ? "on" : ""}" data-part="${part}" data-id="${x.id}" ${ok ? "" : "disabled"} title="${esc(x.name)}${ok ? "" : " · " + need(x)}" aria-label="${esc(x.name)}${ok ? "" : ", " + need(x)}"><i style="background:${col(x)}"></i>${ok ? "" : ICON.lock || ""}</button>`;
        })
        .join("");
    return `<div class="wphead"><b>${tt("Kit")}</b><button class="ibtn wpx xbtn" type="button" aria-label="${tt("Close")}">${ICON.x}</button></div>
      <small>${tt("{n} of {all} maps · {s} stars", { n: maps, all: MAPS.length, s: stars })}</small>
      <div class="clabel">${tt("Rope")} · ${esc(rp.name)}</div><div class="kitrow">${sw(
        ROPES,
        rp,
        "rope",
        x => maps >= x.maps || tn(x.maps, "collect {n} map", "collect {n} maps"),
        x => x.c.m
      )}</div>
      <div class="clabel">${tt("Summit flag")} · ${esc(fl.name)}</div><div class="kitrow">${sw(
        FLAGS,
        fl,
        "flag",
        x => stars >= x.stars || tt("win {n} stars", { n: x.stars }),
        x => x.c
      )}</div>
      <div class="clabel">${tt("Lucky charm")}</div>
      ${
        charmOK(t)
          ? `<label class="kitcharm"><input type="checkbox" id="charmTgl" ${t.look?.charm ? "checked" : ""}><span>${tt("Carry it: once a climb, a fall is forgiven.")}</span></label>`
          : `<p class="note">${tt("Collect {n} maps to win it: once a climb, it forgives a fall.", { n: CHARM_MAPS })}</p>`
      }`;
  }
  return "";
}
export function wireToolPop(el, k) {
  el.querySelector("#dailyGo")?.addEventListener("click", () => {
    S.mapPop = null;
    chooseDaily();
  });
  el.querySelector("#dailyPick")?.addEventListener("click", () => {
    sfx("pop");
    campVote("mtn", "@daily");
  });
  if (k === "@daily")
    lbFill(el.querySelector("#lbDaily"), `lbd/${dayOf()}`, tt("No one has climbed it yet today. Be the first."));
  el.querySelectorAll(".kitsw").forEach(b => (b.onclick = () => setLook(b.dataset.part, b.dataset.id)));
  el.querySelector("#charmTgl")?.addEventListener("change", e => setLook("charm", e.target.checked));
}
