import { tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { ROADS } from "../data/roads.js";
import { S, asset, esc, fmt, memberIds } from "../core/base.js";
import { total } from "../rules/route.js";
import { isOpen, mapOpen, stopState } from "../rules/progress.js";
import { ICON } from "./icons.js";
import { leaderOf, tierMarks } from "./render.js";
import { SIM } from "./menu.js";
/* ---------- the summit card: one mountain as a destination ----------
   What the map's card (js/ui/mountain-card.js) and the phone steering the big screen share: a mountain's state for the
   team (cardState), whether this climber may set off for it (mayGo), what opens it (unlockText); and the phone's
   compact card for the next stops (summitCard): its picture (cut from the map's own painting round its peak), its name,
   where it is on the road and its numbers in one row, with its state as a tag (the next stop red, climbed gold, locked
   grey with a padlock). */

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
export function unlockText(t, m) {
  if (!mapOpen(t, m.map)) return tt("Complete {map} to unlock", { map: esc(MAPS[m.map - 1].name) });
  return tt("Climb {m} to unlock", { m: esc(MOUNTAINS[MAPS[m.map].order[m.step - 1]].name) });
}

// the state's tag on the picture
const TAG = {
  next: () => `<span class="sctag nx">${tt("Next stop")}</span>`,
  done: () => `<span class="sctag dn">${ICON.star}${tt("Climbed")}</span>`,
  locked: () => `<span class="sctag lk">${ICON.lock}${tt("Locked")}</span>`,
  open: () => ""
};

/* the compact card for mountain k, for the phone steering the big screen (no buttons inside, as it sits in one); the
   map's own card is js/ui/mountain-card.js */
export function summitCard(t, k) {
  const m = MOUNTAINS[k],
    st = cardState(t, k),
    cls = `sc sc-${st} ${m.final ? "sc-fin" : ""}`;
  return `<span class="${cls} sc-pad"><span class="scart" style="${artStyle(m)}">${TAG[st]()}</span><span class="scid"><b lang="en">${esc(m.name)}</b><small>${where(m)} · ${fmt(m.alt.top)} m</small></span>${stats(m)}</span>`;
}
