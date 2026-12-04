import { tn, tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { $, S, asset, esc, fmt, memberIds, nameOf, partnerId } from "../core/base.js";
import {
  GOALS,
  climbed,
  currentMap,
  fmtDur,
  goalsWon,
  isOpen,
  mapDone,
  mapOpen,
  nextOn,
  starsOf
} from "../rules/route.js";
import { dailyMtn, dayOf } from "../rules/questions.js";
import { chooseMountain, mapPick, pickMountain } from "../rules/actions.js";
import { PAD, TV } from "./lobby.js";
import { ICON, starRow } from "./icons.js";
import { SIM } from "./menu.js";
import { leaderOf, ptag, renderPanel, tierMarks } from "./render.js";
import { frameQ } from "./panels.js";
import { MAPFX } from "./map-fx.js";
import { fitWorld, mapShape } from "./map-fit.js";
import { lbFill, weekOf } from "../net/leaderboards.js";
import { toolPopHtml, toolsHtml, wireToolPop, wireTools } from "./kit.js";
import { sfx } from "../audio/sfx.js";
import { MUSIC } from "../audio/music.js";
import { RM } from "../scene/state.js";
// the map's panel: the mountains open on the map being looked at as cards (the climbed ones marked, the next step
// glowing), the picked one's details, the way to set off, and along the bottom the maps: collected, current, locked
export const viewMap = t => {
  const c = currentMap(t);
  if (S.mapView == null || S.mapCur !== c) {
    S.mapView = c;
    S.mapCur = c;
  }
  return (S.mapView = Math.max(0, Math.min(MAPS.length - 1, S.mapView)));
};
// look at another map: dir -1 or +1 (the painting slides that way)
export function lookMap(dir) {
  if (!S.team) return;
  const v = viewMap(S.team) + dir;
  if (v < 0 || v >= MAPS.length) return;
  S.mapView = v;
  S.mapSlide = dir;
  S.mapSlideSeen = dir;
  S.mapPop = null;
  sfx("page");
  if (typeof MUSIC !== "undefined" && MUSIC.map) MUSIC.map(v); // (each map has its own piece)
  S.panelKey = null;
  S.worldKey = null;
  renderPanel(S.team);
  renderWorld(S.team);
}
// the map's panel: on screens that show the map, nothing (you choose on the map itself); on a phone that's the big
// screen's controller, the next stop(s) as cards, and the way to set off
export function mapView(t) {
  if (!PAD()) return "";
  const r = t.round,
    votes = r.votes || {},
    ids = memberIds(t),
    mine = votes[S.uid]?.mtn;
  const mi = currentMap(t),
    M = MAPS[mi],
    done = mapDone(t, mi),
    next = done ? M.steps.flat() : nextOn(t, mi),
    pick = mapPick(t),
    m = pick && MOUNTAINS[pick],
    can = m && mayGo(t, pick);
  const card = k => {
    const x = MOUNTAINS[k];
    return `<button class="route mcard ${mine === k ? "sel" : ""}" data-mtn="${k}"><h4 lang="en">${esc(x.name)}</h4>
    <span class="rmeta">${x.final ? `${ICON.flag} ${tt("Summit")}` : tt("Stop {i} of {n}", { i: x.step + 1, n: M.steps.length })}</span><span class="mfacts">${fmt(x.alt.top)} m · ${x.secs} s · ${tn(x.hooks, "{n} hook", "{n} hooks")}</span></button>`;
  };
  return frameQ(
    t,
    `<div class="qhead"><span>${esc(M.name)} · ${tt("Map {i} of {n}", { i: mi + 1, n: MAPS.length })}</span></div>
   <p class="qsub">${next.length > 1 ? tt("<b>The trail forks.</b> Choose your path.") : tt("<b>Next stop on the trail.</b>")}</p>
   <div class="routes mts">${next.map(card).join("")}</div>
   ${can ? `<button class="btn rope" id="setOffBtn">${tt("Set off for {m}", { m: esc(m.name) })}</button>` : m ? `<p class="note">${tt("Waiting for your partner to choose {m} too.", { m: esc(m.name) })}</p>` : ""}
   ${(t.stats?.daily || {})[dayOf()] ? "" : `<button class="btn" id="padDaily">${tt("Daily climb: {m}", { m: esc(MOUNTAINS[dailyMtn(dayOf())].name) })}</button>`}`
  );
}
// may this climber set off for k now (alone, leading this choice, or both chose it)?
function mayGo(t, k) {
  const ids = memberIds(t),
    v = t.round.votes || {},
    solo = ids.length < 2,
    lead = solo || leaderOf(t) === S.uid || leaderOf(t) === SIM;
  return isOpen(t, k) && (lead || ids.every(i => i === S.uid || v[i]?.mtn === k));
}
/* the map itself, while the team chooses: one painting filling the whole screen (the part of it the question box
   leaves, when that is a column down the side), a pin on each mountain (its name, its difficulty, who picked it, a
   flag once climbed) and the team's camp at the foot of the trails */
// every map painting, loaded and decoded once (on the first visit to the map), so switching maps never waits on one
const MAPIMG = {};
export function mapImg(src) {
  let im = MAPIMG[src];
  if (!im) {
    im = MAPIMG[src] = new Image();
    im.decoding = "async";
    im.src = asset(src);
    im.ready = (im.decode ? im.decode() : Promise.resolve()).catch(() => {});
  }
  return im;
}
function preloadMaps() {
  for (const M of MAPS) for (const sh of ["wide", "tall"]) mapImg(M.art[sh].src);
}
export function renderWorld(t) {
  const el = $("#world");
  if (!el) return;
  const r = t && t.round,
    on = !!(r && r.phase === "map" && !PAD());
  // (leaving the map for the climb, it fades away over the scene rather than vanishing in one frame; coming back
  // to it meanwhile just stops the fade)
  const gone = () => {
    clearTimeout(S.worldOut);
    S.worldOut = 0;
    el.classList.remove("leaving");
    el.hidden = true;
    el.innerHTML = "";
    S.worldKey = null;
    S.mapPop = null;
    MAPFX.stop();
  };
  if (!on) {
    if (!el.hidden) {
      if (!t || RM.matches) gone();
      else if (!S.worldOut) {
        el.classList.add("leaving");
        S.worldOut = setTimeout(gone, 300);
      }
    }
    return;
  }
  if (S.worldOut) {
    clearTimeout(S.worldOut);
    S.worldOut = 0;
    el.classList.remove("leaving");
  }
  const votes = r.votes || {},
    ids = memberIds(t),
    pk = t.stats?.peaks || {},
    shape = mapShape(),
    mi = viewMap(t),
    key = JSON.stringify([
      votes,
      pk,
      ids,
      shape,
      mi,
      t.stats?.trail || {},
      S.mapPop,
      t.look || {},
      t.stats?.daily || {},
      S.popTab
    ]);
  if (el.hidden) {
    el.hidden = false;
    el.classList.remove("in");
    void el.offsetWidth;
    el.classList.add("in");
    preloadMaps();
  }
  if (S.worldKey !== key) {
    const fresh = S.worldMap !== mi || S.worldShape !== shape;
    S.worldKey = key;
    S.worldMap = mi;
    S.worldShape = shape;
    const M = MAPS[mi],
      A = M.art[shape],
      P = A.pins,
      open = mapOpen(t, mi),
      done = mapDone(t, mi),
      next = done || !open ? [] : nextOn(t, mi);
    // a banner on each mountain: named where the team has been or can go, "???" further along the trail
    const pin = k => {
      const m = MOUNTAINS[k],
        [x, y] = P[k],
        op = isOpen(t, k),
        known = op || climbed(t, k),
        tags = ids
          .filter(i => votes[i]?.mtn === k)
          .map(i => `<em class="${i === S.uid ? "me" : ""}">${ptag(t, i)}</em>`)
          .join("");
      return `<button class="wpin d${m.diff} ${votes[S.uid]?.mtn === k || S.mapPop === k ? "sel" : ""} ${op ? "" : "lk"} ${pk[k] ? "dn" : ""} ${next.includes(k) ? "nx" : ""} ${y < A.h * 0.3 ? "low" : ""}" data-mtn="${k}" style="left:${(100 * x) / A.w}%;top:${(100 * y) / A.h}%" ${op && !TV() ? "" : "disabled"} aria-label="${esc(known ? m.name : tt("Unknown mountain"))}${pk[k] ? ", " + tt("climbed") : op ? ", " + tt("next stop") : ", " + tt("further along the trail")}">
        <span class="wflag" aria-hidden="true"></span><span class="wplate"><b lang="en">${known ? esc(m.name) : "???"}</b><small>${m.final ? `${ICON.flag} ${tt("Summit")}` : known ? tt("Stop {i}", { i: m.step + 1 }) : tt("Ahead")}</small>${known ? starRow(starsOf(t, k)) : ""}${tags ? `<span class="wtags">${tags}</span>` : ""}</span></button>`;
    };
    if (fresh || !el.querySelector(".wmap")) {
      // (sliding to another map: the old one is kept for a moment as a picture, frozen, and slides away)
      // (only the map on show is kept to slide out: any other left from a quick run of switches goes at once)
      const dir = S.mapSlide || 0,
        old = S.liveMap && S.liveMap.isConnected ? S.liveMap : el.querySelector(".wmap:last-of-type");
      el.querySelectorAll(".wmap").forEach(g => {
        if (g !== old) g.remove();
      });
      const dx0 = S.mapDragX || 0;
      S.mapDragX = 0;
      el.querySelector(".wpeek")?.remove();
      // (the slide is the whole transition: neither map keeps the fade-in it came with, which as a CSS animation would
      // override the slide's own fade, so the old map blinked out at once and the new one came in see-through)
      let ghost = null;
      if (dir && old && !RM.matches) {
        ghost = old;
        ghost.classList.add("wghost");
        ghost.querySelector(".wpins")?.remove();
        ghost.style.animation = "none";
        ghost.style.transition = "none";
        ghost.style.transform = `translate3d(${dx0}px,0,0)`;
      } else old?.remove();
      if (!el.querySelector(".wnav"))
        el.insertAdjacentHTML(
          "beforeend",
          `<div class="wlock" hidden></div><div class="wtools"></div><div class="wnav"></div><div class="wpop" hidden></div>`
        );
      const im = mapImg(A.src).cloneNode();
      im.alt = `A painted map of ${M.name}: six mountains along a winding trail`;
      const box = document.createElement("div");
      box.className = `wmap ${open ? "" : "locked"}`;
      box.dataset.shape = shape;
      box.dataset.map = mi;
      box.append(im);
      box.insertAdjacentHTML(
        "beforeend",
        `<canvas class="wfx" width="${A.w}" height="${A.h}" aria-hidden="true"></canvas><span class="wcamp" style="left:${(100 * A.camp[0]) / A.w}%;top:${(100 * A.camp[1]) / A.h}%">${tt("Camp")}</span><div class="wpins"></div>`
      );
      el.insertBefore(box, el.querySelector(".wlock"));
      S.liveMap = box;
      S.mapPan = null;
      if (!(S.mapPop || "").startsWith("@")) S.mapPop = null;
      S.mapSlide = 0;
      if (ghost) {
        const W = dx0 ? ghost.offsetWidth : el.getBoundingClientRect().width;
        box.style.animation = "none";
        box.style.transition = "none";
        box.style.transform = `translate3d(${dir * W + dx0}px,0,0)`;
        const go = () =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const ease = "transform .5s cubic-bezier(.22,.8,.25,1)";
              box.style.transition = ease;
              box.style.transform = "translate3d(0,0,0)";
              ghost.style.transition = ease;
              ghost.style.transform = `translate3d(${-dir * W * 0.6}px,0,0)`;
              ghost.style.opacity = "0";
              ghost.style.transitionProperty = "transform,opacity";
              setTimeout(() => {
                ghost.remove();
                box.style.transition = "";
                box.style.transform = "";
              }, 520);
            })
          );
        mapImg(A.src).ready.then(go);
      } else {
        el.classList.remove("in");
        void el.offsetWidth;
        el.classList.add("in");
      }
    }
    S.liveMap.querySelector(".wpins").innerHTML = M.steps.flat().map(pin).join("");
    // the map's own plate along the bottom: its name and place, the stops climbed, and arrows to the maps either side
    const reached = M.steps.filter(st => st.some(k => climbed(t, k))).length,
      got = M.steps.flat().reduce((a, k) => a + starsOf(t, k), 0);
    el.querySelector(".wnav").innerHTML =
      `<button class="wnarrow" id="mapPrev" ${mi > 0 ? "" : "disabled"} aria-label="${tt("Previous map")}">◀</button>
      <div class="wnplate"><b lang="en" class="${M.name.length > 12 ? "long" : ""}">${esc(M.name)}</b><small>${tt("Map {i} of {n}", { i: mi + 1, n: MAPS.length })} · ${M.label}${done ? " · " + tt("Collected") : ""}</small><small class="wntheme">${M.theme ? tt(M.theme + " questions") : tt("Every kind of question")}</small>
        <span class="wprog" role="progressbar" aria-valuemin="0" aria-valuemax="${M.steps.length}" aria-valuenow="${reached}" aria-label="${tt("{i} of {n} stops", { i: reached, n: M.steps.length })}"><i style="width:${(100 * reached) / M.steps.length}%"></i></span>
        <span class="wpline"><span>${tt("{i}/{n} stops", { i: reached, n: M.steps.length })}</span><span>${ICON.star}${got}/${M.steps.flat().length * 3}</span></span>
        <span class="wndots">${MAPS.map((X, k) => `<i class="${k === mi ? "on" : ""} ${mapDone(t, k) ? "dn" : mapOpen(t, k) ? "op" : ""}"></i>`).join("")}</span></div>
      <button class="wnarrow" id="mapNext" ${mi < MAPS.length - 1 ? "" : "disabled"} aria-label="${tt("Next map")}">▶</button>`;
    if (fresh && !RM.matches) {
      const pl = el.querySelector(".wnplate"),
        d = S.mapSlideSeen || 0;
      pl?.animate(
        [
          { opacity: 0, transform: `translateX(${d * 14}px)` },
          { opacity: 1, transform: "none" }
        ],
        { duration: 280, easing: "cubic-bezier(.22,1,.36,1)" }
      );
    }
    el.querySelector("#mapPrev").onclick = () => lookMap(-1);
    el.querySelector("#mapNext").onclick = () => lookMap(1);
    // a map not reached yet: seen through, darker, under a lock
    const lk = el.querySelector(".wlock");
    lk.hidden = open;
    if (!open)
      lk.innerHTML = `<div class="wlplate">${ICON.flag}<b lang="en">${esc(M.name)}</b><span>${tt("Complete {map} to unlock", { map: esc(MAPS[mi - 1].name) })}</span></div>`;
    S.liveMap.classList.toggle("locked", !open);
    // (on the big screen the phones choose; it only shows the map)
    if (TV() && open) {
      lk.hidden = false;
      lk.innerHTML = `<div class="wlplate tvnote"><b>${tt("Choose on your phones")}</b><span>${next.length > 1 ? tt("The trail forks: pick one of two mountains.") : tt("Next stop: {m}", { m: esc(MOUNTAINS[next[0]]?.name || "") })}</span></div>`;
      lk.classList.add("tv");
    } else lk.classList.remove("tv");
    el.querySelectorAll(".wpin").forEach(
      b =>
        (b.onclick = e => {
          e.stopPropagation();
          openPop(b.dataset.mtn);
        })
    );
    {
      const tl = el.querySelector(".wtools");
      tl.classList.toggle("fresh", !!fresh);
      tl.innerHTML = typeof toolsHtml === "function" ? toolsHtml(t) : "";
      if (typeof wireTools === "function") wireTools(tl);
    }
    renderPop(t, mi, shape);
    MAPFX.set(t, mi, shape, S.liveMap.querySelector(".wfx"), S.liveMap.querySelector("img"));
  }
  fitWorld();
}
// the confirm card on a banner: the mountain, its numbers and what it is, and the way to set off (or to choose it, if
// the partner leads this choice); a tap anywhere else on the map closes it
function openPop(k) {
  if (!S.team || !isOpen(S.team, k) || TV()) return;
  sfx("pin");
  S.mapPop = S.mapPop === k ? null : k;
  S.worldKey = null;
  renderWorld(S.team);
}
function renderPop(t, mi, shape) {
  const el = $("#world .wpop");
  if (!el) return;
  const k = S.mapPop,
    m = k && MOUNTAINS[k];
  if (k && k[0] === "@" && typeof toolPopHtml === "function") {
    el.innerHTML = toolPopHtml(t, k);
    el.hidden = false;
    el.classList.add("tool");
    el.querySelector(".wpx").onclick = () => popAway();
    wireToolPop(el, k);
    placePop();
    return;
  }
  el.classList.remove("tool");
  if (!m || m.map !== mi || !isOpen(t, k)) {
    el.hidden = true;
    return;
  }
  const ids = memberIds(t),
    votes = t.round.votes || {},
    mine = votes[S.uid]?.mtn === k,
    go = mayGo(t, k),
    pid = partnerId(t),
    theirs = pid && votes[pid]?.mtn;
  el.innerHTML = `<div class="wphead"><b lang="en">${esc(m.name)}</b><button class="ibtn wpx" type="button" aria-label="${tt("Close")}">${ICON.x}</button></div>
    <small>${m.final ? `${ICON.flag} ${tt("Summit of {map}", { map: esc(MAPS[mi].name) })}` : tt("Stop {i} of {n}", { i: m.step + 1, n: 4 })} · ${fmt(m.alt.top)} m</small>
    <p>${esc(m.desc)}</p>
    <div class="wpfacts"><span><b>${m.secs} s</b>${tt("to answer")}</span><span><b>${m.hooks}</b>${tt("hooks a stage")}</span><span>${tierMarks(Math.max(1, Math.min(4, 2 + m.tier)))}<i>${tt("questions")}</i></span></div>
    <div class="ptabs" role="tablist">${[
      ["stars", tt("Stars")],
      ["all", tt("Fastest")],
      ["week", tt("Week")]
    ]
      .map(
        ([id, n]) =>
          `<button role="tab" data-tab="${id}" class="${(S.popTab || "stars") === id ? "on" : ""}" aria-selected="${(S.popTab || "stars") === id}">${n}</button>`
      )
      .join("")}</div>
    ${
      (S.popTab || "stars") === "stars"
        ? `<div class="goals">${GOALS.map(G => {
            const w = goalsWon(t, k) & G.b;
            return `<span class="${w ? "on" : ""}">${w ? ICON.star : ICON.starOff}${G.name}</span>`;
          }).join("")}</div>
    ${climbed(t, k) ? `<p class="note">${tt("Climbed {n}×", { n: t.stats.peaks[k].n })}${t.stats.peaks[k].ms ? ` · ${tt("best {t}", { t: fmtDur(t.stats.peaks[k].ms) })}` : ""}</p>` : ""}`
        : `<div class="lbbox" id="lbMtn"></div><p class="note">${tt("Fastest three-star ascents (no falls, no hooks), by rope team.")}</p>`
    }
    ${go ? `<button class="btn rope" id="popGo">${tt("Set off")}</button>` : mine ? `<p class="note">${tt("Waiting for {name} to choose it too.", { name: esc(nameOf(pid)) })}</p>` : `<button class="btn rope" id="popPick">${tt("Choose {m}", { m: esc(m.name) })}</button>${theirs && theirs !== k ? `<p class="note">${tt("{name} chose {m}.", { name: esc(nameOf(pid)), m: esc(MOUNTAINS[theirs].name) })}</p>` : ""}`}`;
  el.hidden = false;
  el.querySelector(".wpx").onclick = () => popAway();
  el.querySelector("#popGo")?.addEventListener("click", () => {
    pickMountain(k);
    chooseMountain(k);
    S.mapPop = null;
  });
  el.querySelector("#popPick")?.addEventListener("click", () => {
    pickMountain(k);
  });
  el.querySelectorAll(".ptabs button").forEach(
    b =>
      (b.onclick = e => {
        e.stopPropagation();
        S.popTab = b.dataset.tab;
        S.worldKey = null;
        renderWorld(S.team);
      })
  );
  const tab = S.popTab || "stars";
  if (tab !== "stars" && typeof lbFill === "function")
    lbFill(
      el.querySelector("#lbMtn"),
      tab === "week" ? `lbw/${weekOf()}/${k}` : `lb/${k}`,
      tab === "week" ? tt("No three-star ascent this week yet.") : tt("No three-star ascent yet. Be the first.")
    );
  placePop();
}
// the card eases out (a short fade and drop) before the map forgets it; a tap meanwhile just finishes it
export function popAway() {
  const el = $("#world .wpop");
  if (!el || el.hidden || RM.matches) {
    S.mapPop = null;
    S.worldKey = null;
    if (S.team) renderWorld(S.team);
    return;
  }
  if (el.classList.contains("out")) return;
  el.classList.add("out");
  setTimeout(() => {
    el.classList.remove("out");
    S.mapPop = null;
    S.worldKey = null;
    if (S.team) renderWorld(S.team);
  }, 140);
}
// (next to its banner: below it if there's room, else above; kept on the screen)
export function placePop() {
  const el = $("#world .wpop"),
    tool = (S.mapPop || "")[0] === "@",
    b = S.mapPop && $(tool ? `#world .wtool[data-k="${S.mapPop}"]` : `#world .wpin[data-mtn="${S.mapPop}"]`);
  if (!el || el.hidden || !b) return;
  const W = $("#world").getBoundingClientRect(),
    r = b.getBoundingClientRect(),
    w = Math.min(300, W.width - 24);
  el.style.width = w + "px";
  // (never taller than the map below the top bar: on a short screen, a phone on its side, it scrolls inside instead of
  // running off the bottom with its button out of reach)
  el.style.maxHeight = Math.max(160, W.height - 76) + "px";
  el.style.overflowY = "auto";
  const h = el.offsetHeight;
  let x = r.left + r.width / 2 - w / 2 - W.left,
    y = r.bottom + 10 - W.top;
  if (y + h > W.height - 90) y = r.top - h - 10 - W.top;
  el.style.left = Math.max(12, Math.min(W.width - w - 12, x)) + "px";
  el.style.top = Math.max(64, Math.min(W.height - h - (h < W.height - 250 ? 100 : 12), y)) + "px";
}
