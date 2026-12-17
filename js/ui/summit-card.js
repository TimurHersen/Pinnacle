import { tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { ROADS } from "../data/roads.js";
import { S, asset, esc, fmt, memberIds, nameOf, partnerId } from "../core/base.js";
import { GOALS, fmtDur, goalsWon, total } from "../rules/route.js";
import { climbed, isOpen, mapOpen, stopState } from "../rules/progress.js";
import { ICON } from "./icons.js";
import { leaderOf, tierMarks } from "./render.js";
import { SIM } from "./menu.js";
/* ---------- the summit card: one mountain as a destination ----------
   The same card wherever a mountain is shown for choosing: the map's card (js/ui/map-panel.js renderPop) and, on a
   phone steering the big screen, the next stops as compact cards. Read top to bottom: its picture (cut from the map's
   own painting around its peak, so every mountain looks like itself) under its name on a plaque, how hard it is and
   where on a ribbon over the picture's foot, what it is, its rewards (the three goals, each a star),
   the route's numbers (height, time to answer, hooks, questions), one action, then the road's other stops. The
   phone's compact card keeps the numbers in one row. (The map's card, since the owner's exact pass of 2026-12-17, is
   the reference's: plaque, how hard, the height, what it is, the rewards as stars and one red button.) The fastest climbs and the week's are a second view behind a small link, so the
   first look stays simple. Its state shows at once: the next stop (a red tag), climbed (a gold tag and its stars),
   behind the team and never climbed (plain), or locked (grey, a padlock, and what opens it; no button). */

// (the state of mountain k for team t: done, next, open (behind, never climbed) or locked)
export const cardState = (t, k) => (mapOpen(t, MOUNTAINS[k].map) ? stopState(t, k) : "locked");

// may this climber set off for k now (alone, leading this choice, or both chose it)?
export function mayGo(t, k) {
  const ids = memberIds(t),
    v = t.round.votes || {},
    solo = ids.length < 2,
    lead = solo || leaderOf(t) === S.uid || leaderOf(t) === SIM;
  return isOpen(t, k) && (lead || ids.every(i => i === S.uid || v[i]?.mtn === k));
}

// the picture: a window on the map's wide painting, w x h painting pixels, with the peak a third of the way down
const ART_W = 132,
  ART_H = 78;
function artStyle(m) {
  const M = MAPS[m.map],
    A = M.art.wide,
    [px, py] = ROADS[M.id].wide.stops[m.id].pin,
    x = Math.max(0, Math.min(A.w - ART_W, px - ART_W / 2)),
    y = Math.max(0, Math.min(A.h - ART_H, py - ART_H * 0.3));
  return `background-image:url('${asset(A.src)}');background-size:${((100 * A.w) / ART_W).toFixed(2)}% auto;background-position:${((100 * x) / (A.w - ART_W)).toFixed(2)}% ${((100 * y) / (A.h - ART_H)).toFixed(2)}%`;
}

// the climb's numbers in one row, each an icon, a value and a word under it
function stats(m) {
  const q = total({ m: m.id, choice: ["A", "A"] }),
    cell = (icon, v, w, lab) => `<li aria-label="${esc(lab)}">${icon}<b>${v}</b><small>${w}</small></li>`;
  return `<ul class="scstats">${[
    cell(ICON.clock, `${m.secs} s`, tt("to answer"), `${m.secs} s ${tt("to answer")}`),
    cell(ICON.hook, m.hooks, tt("hooks a stage"), `${m.hooks} ${tt("hooks a stage")}`),
    cell(ICON.ask, q, tt("questions"), `${q} ${tt("questions")}`),
    `<li class="scdiff">${tierMarks(Math.max(1, Math.min(4, 2 + m.tier)))}<small>${esc(m.label)}</small></li>`
  ].join("")}</ul>`;
}

// "Stop 2 of 5", or the map's summit
const where = m =>
  m.final ? `${ICON.flag}${tt("Summit")}` : tt("Stop {i} of {n}", { i: m.step + 1, n: MAPS[m.map].order.length });

// what opens a locked mountain: the map before it, or the stop before it on the road
function unlockText(t, m) {
  if (!mapOpen(t, m.map)) return tt("Complete {map} to unlock", { map: esc(MAPS[m.map - 1].name) });
  return tt("Climb {m} to unlock", { m: esc(MOUNTAINS[MAPS[m.map].order[m.step - 1]].name) });
}

// the fastest climbs, all time and this week (filled in by js/net/leaderboards.js once the card is shown)
function recordsHtml(tab) {
  return `<div class="sctabs seg" role="tablist">${[
    ["all", tt("Fastest")],
    ["week", tt("Week")]
  ]
    .map(
      ([id, n]) =>
        `<button role="tab" data-tab="${id}" class="${tab === id ? "on" : ""}" aria-selected="${tab === id}">${n}</button>`
    )
    .join(
      ""
    )}</div><div class="lbbox" id="lbMtn"></div><p class="note">${tt("Fastest three-star ascents (no falls, no hooks), by rope team.")}</p>`;
}

// the one thing to do: set off (or climb again), choose it for the partner, or wait for the partner
function actionHtml(t, k, st) {
  if (st === "locked") return `<p class="scunlock">${ICON.lock}<span>${unlockText(t, MOUNTAINS[k])}</span></p>`;
  const m = MOUNTAINS[k],
    votes = t.round.votes || {},
    pid = partnerId(t),
    theirs = pid && votes[pid]?.mtn;
  if (mayGo(t, k))
    return `<button class="btn rope scgo" id="popGo">${st === "done" ? tt("Climb again") : tt("Choose mountain")}</button>`;
  if (votes[S.uid]?.mtn === k)
    return `<p class="note">${tt("Waiting for {name} to choose it too.", { name: esc(nameOf(pid)) })}</p>`;
  return `<button class="btn rope scgo" id="popPick">${tt("Choose mountain")}</button>${theirs && theirs !== k ? `<p class="note">${tt("{name} chose {m}.", { name: esc(nameOf(pid)), m: esc(MOUNTAINS[theirs].name) })}</p>` : ""}`;
}

// the state's tag on the picture
const TAG = {
  next: () => `<span class="sctag nx">${tt("Next stop")}</span>`,
  done: () => `<span class="sctag dn">${ICON.star}${tt("Climbed")}</span>`,
  locked: () => `<span class="sctag lk">${ICON.lock}${tt("Locked")}</span>`,
  open: () => ""
};

/* the whole card for mountain k. o.pad: the compact card for the phone steering the big screen (no buttons inside, as
   it sits in one); else the map's card, its records view when tab is "all" or "week" */
export function summitCard(t, k, o = {}) {
  const m = MOUNTAINS[k],
    st = cardState(t, k),
    cls = `sc sc-${st} ${m.final ? "sc-fin" : ""}`;
  if (o.pad)
    return `<span class="${cls} sc-pad"><span class="scart" style="${artStyle(m)}">${TAG[st]()}</span><span class="scid"><b lang="en">${esc(m.name)}</b><small>${where(m)} · ${fmt(m.alt.top)} m</small></span>${stats(m)}</span>`;
  const tab = o.tab === "all" || o.tab === "week" ? o.tab : null;
  // (the owner's reference card, 2026-12-17: the name on a plaque, how hard with a red mountain, the height with a dark
  // one, what it is, the rewards as icons, one red button; the fastest climbs stay behind a small link under it)
  return `<div class="${cls}">
    <button class="ibtn wpx xbtn" type="button" aria-label="${tt("Close")}">${ICON.x}</button>
    <h3 class="scplaque" lang="en">${esc(m.name)}</h3>
    ${TAG[st]()}
    ${
      tab
        ? recordsHtml(tab)
        : `<ul class="scfacts"><li class="scf-diff">${MTN_RED}<span>${esc(m.label)}</span></li><li class="scf-alt">${MTN_DARK}<span>${fmt(m.alt.top)}m</span></li></ul>
    <p class="scdesc">${esc(m.desc)}</p>
    ${st === "locked" ? "" : rewardsHtml(t, k)}`
    }
    ${actionHtml(t, k, st)}
    ${st === "locked" ? "" : `<button class="sclink" type="button" data-tab="${tab ? "stars" : "all"}">${tab ? `◀ ${tt("Back")}` : `${tt("Fastest climbs")} ▸`}</button>`}
  </div>`;
}
// the reference's two mountain marks: red for how hard, dark for the height (pixel art, as the kit's icons)
const MTN_RED = `<svg class="px" viewBox="0 0 13 8" shape-rendering="crispEdges" aria-hidden="true"><path d="M6 0h1v1H6zM5 1h3v1H5zM4 2h5v1H4zM3 3h7v1H3zM2 4h9v1H2zM1 5h11v1H1zM0 6h13v2H0z" fill="#d8392b"/><path d="M6 1h1v1H6zM5 2h1v1H5zM7 2h1v1H7z" fill="#fff"/></svg>`;
const MTN_DARK = `<svg class="px" viewBox="0 0 13 8" shape-rendering="crispEdges" aria-hidden="true"><path d="M6 0h1v1H6zM5 1h3v1H5zM4 2h5v1H4zM3 3h7v1H3zM2 4h9v1H2zM1 5h11v1H1zM0 6h13v2H0z" fill="#3a3a48"/><path d="M6 1h1v1H6zM5 2h1v1H5zM7 2h1v1H7zM4 3h1v1H4zM8 3h1v1H8z" fill="#fff"/></svg>`;
// the rewards as the reference shows them: a label and the three goals' stars, lit once won (each named on hover)
function rewardsHtml(t, k) {
  const won = goalsWon(t, k),
    pk = climbed(t, k) && t.stats.peaks[k];
  return `<div class="screw"><h4>${tt("Rewards:")}</h4><ul>${GOALS.map(G => `<li class="${won & G.b ? "on" : ""}" title="${esc(G.name)}" aria-label="${esc(G.name)}">${won & G.b ? ICON.star : ICON.starOff}</li>`).join("")}</ul>
    ${pk ? `<small class="scbest">${tt("Climbed {n}×", { n: pk.n })}${pk.ms ? ` · ${tt("best {t}", { t: fmtDur(pk.ms) })}` : ""}</small>` : ""}</div>`;
}
