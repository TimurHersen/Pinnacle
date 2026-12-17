// The climb's heads-up display (#hud), over the scene (the owner's climbing UI redesign, 2026-12-14): on the left the
// rope team, a card each with its portrait, name, pitch and how its answer stands (thinking, locked in, right, wrong),
// so it's plain who the round waits for (in the exact pass, 2026-12-17, a round portrait with the hearts and a
// bar under them, the round's time left, as the reference draws it); across the top the expedition route, a pitch a notch from base camp through
// both camps to the summit, gold as far as this climber has climbed, with both climbers' portraits pinned on it; on
// the right the mountain and its height. Rendered with the rest (js/ui/render.js) and again each tick while a
// question is open (js/ui/panel-wiring.js updateDynamic), only when something in it changed.
import { tt } from "../core/i18n.js";
import { $, S, esc, fmt, memberIds, nameOf, now } from "../core/base.js";
import { MT, altOf, campStops, posOf, stageOf, total } from "../rules/route.js";
import { ICON } from "./icons.js";
import { portrait } from "./portraits.js";
import { lookOf, ptag, remaining } from "./render.js";

// how a climber's answer stands this round: ready (the count before the clock), think, locked, right, wrong, none
export function answerState(t, id) {
  const r = t.round,
    o = r.result || {};
  if (r.phase === "answer") return now() < r.startedAt ? "ready" : S.answers[id] ? "locked" : "think";
  if (r.phase === "reveal") {
    if (S.sus === r.id) return "locked";
    const x = (o.pl || {})[id];
    return !x ? "" : x.ok ? "right" : x.none ? "none" : "wrong";
  }
  return "";
}
const LABEL = {
  ready: () => tt("Get ready"),
  think: () => tt("Thinking…"),
  locked: () => tt("Locked in"),
  right: () => tt("Right"),
  wrong: () => tt("Wrong"),
  none: () => tt("No answer")
};

export function renderHud(t) {
  const e = t.exp,
    ids = memberIds(t),
    me = ids.includes(S.uid) ? S.uid : ids[0],
    pos = posOf(e, me),
    so = stageOf(e, pos),
    r = t.round;
  // the team's hooks left, as the life row on each card (a hook is what saves a climber from a fall; the team shares
  // them, so both cards show the same row)
  const most = Math.max(MT(e).hooks || 3, e.rope || 0),
    hearts = `<span class="ch-life" title="${esc(tt("{n} hooks left", { n: e.rope || 0 }))}">${Array.from({ length: most }, (_, i) => `<i class="${i < (e.rope || 0) ? "on" : ""}"></i>`).join("")}</span>`;
  // the team: a card each, the one being played first
  const team = [me, ...ids.filter(i => i !== me)]
    .map(id => {
      const st = answerState(t, id),
        // (the one still to answer while the other has: the card the round waits on)
        waited = st === "think" && ids.some(i => i !== id && S.answers[i]);
      return `<div class="ch-p ${id === me ? "me" : "mate"} ${ptag(t, id).toLowerCase()} st-${st || "idle"} ${waited ? "waited" : ""}">
        <img class="port" src="${portrait(lookOf(t, id))}" alt="">
        <div class="ch-id"><b>${esc(S.names[id] || nameOf(id))}${id === me ? ` <em>${tt("you")}</em>` : ""}</b>
          ${hearts}<span class="ch-time" aria-hidden="true"><i></i></span></div>
        ${st ? `<span class="ch-st" role="status">${LABEL[st]()}</span>` : ""}</div>`;
    })
    .join("");
  // the route: every pitch of the whole climb as it will be (the stages ahead counted by their usual length)
  const E = { ...e, choice: [e.choice?.[0] || "A", e.choice?.[1] || "A"] },
    tot = Math.max(1, total(E)),
    camps = campStops(E).filter(c => c < tot),
    at = p => `${((100 * Math.min(p, tot)) / tot).toFixed(2)}%`,
    prev = S.hudPos || {},
    nodes = [];
  for (let p = 0; p <= tot; p++) {
    const kind = p === 0 ? "base" : p === tot ? "top" : camps.includes(p) ? "camp" : "pitch";
    nodes.push(
      `<i class="ch-n ${kind} ${p <= pos ? "on" : ""}" style="left:${at(p)}">${kind === "camp" ? ICON.tent : kind === "top" ? ICON.flag : ""}</i>`
    );
  }
  const pins = ids
    .map(
      id =>
        `<i class="ch-pin ${id === me ? "me" : "mate"} ${prev[id] != null && posOf(e, id) > prev[id] ? "up" : ""}" style="left:${at(posOf(e, id))}" title="${esc(S.names[id] || nameOf(id))}">${id === me ? `<b class="ch-mk"></b>` : ""}<img src="${portrait(lookOf(t, id))}" alt=""></i>`
    )
    .join("");
  const route = `<div class="ch-route" role="img" aria-label="${esc(tt("Pitch {i} of {n} to the summit", { i: pos, n: tot }))}"><div class="ch-rail"><i class="ch-fill" style="width:${at(pos)}"></i>${nodes.join("")}${pins}</div></div>`;
  const m = MT(e),
    plate = `<div class="ch-plate" title="${esc(tt("Stage {s}", { s: so.s + 1 }))} – ${esc(m.name)}"><b>${tt("Stage {s}", { s: so.s + 1 })} – <span lang="en">${esc(m.name)}</span></b><small>${ICON.mtn}<span class="ch-alt">${fmt(altOf(e, pos))} m</span></small></div>`;
  const html = `<div class="ch-team">${team}</div>${route}${plate}`;
  if (S.hudHtml !== html) {
    S.hudHtml = html;
    $("#hud").innerHTML = html;
    // (a climber who moved up since the last drawing: their pin hops, once)
    S.hudPos = Object.fromEntries(ids.map(id => [id, posOf(e, id)]));
  }
  // (the clock running out for a climber who never locked in reads as no answer, not thinking)
  if (r.phase === "answer" && remaining(r) <= 0) $("#hud").classList.add("timeout");
  else $("#hud").classList.remove("timeout");
}

/* the two climbers' answer cards under the question (the owner's reference: "Birch ✓ Answered!", "Juniper ⏱
   Waiting…"): this climber first, each with portrait, name and how their answer stands */
const CARD = {
  ready: () => ["⏱", tt("Get ready")],
  think: () => ["⏱", tt("Waiting…")],
  locked: () => ["✓", tt("Answered!")],
  right: () => ["✓", tt("Right!")],
  wrong: () => ["✗", tt("Wrong")],
  none: () => ["✗", tt("No answer")]
};
export function teamStatusHtml(t) {
  const ids = memberIds(t);
  if (ids.length < 2) return "";
  const me = ids.includes(S.uid) ? S.uid : ids[0];
  return [me, ...ids.filter(i => i !== me)]
    .map(id => {
      const st = answerState(t, id) || "think",
        [ic, lab] = CARD[st]();
      return `<div class="cq-pl st-${st}"><img class="port" src="${portrait(lookOf(t, id))}" alt=""><div><b>${esc(S.names[id] || nameOf(id))}</b><span><i aria-hidden="true">${ic}</i>${lab}</span></div></div>`;
    })
    .join("");
}
