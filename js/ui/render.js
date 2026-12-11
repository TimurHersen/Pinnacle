import { tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { LS } from "../core/store.js";
import { $, S, SUSPENSE_MS, asset, esc, fmt, memberIds, nameOf, now, partnerId } from "../core/base.js";
import { MAX_GAP, MT, altOf, posOf, stageOf } from "../rules/route.js";
import { currentMap } from "../rules/progress.js";
import { ROADS } from "../data/roads.js";
import { PAD, TV } from "./lobby.js";
import { ICON, pix } from "./icons.js";
import { portrait } from "./portraits.js";
import { invite } from "./menu.js";
import { answerView, flipFirst, flipLast, readyView, revealView } from "./panels.js";
import { mapView, renderWorld, viewMap } from "./map-panel.js";
import { campView, summitView } from "./camp-summit.js";
import { renderRadio } from "./radio.js";
import { updateDynamic, wirePanel } from "./panel-wiring.js";
import { coach, revealNow } from "./tips.js";
import { climberSeen } from "../rules/badges.js";
import { charCheck, charOf } from "./climber-select.js";
import { rewardKey, rewardView, wardrobeCheck, wireReward } from "./reward.js";
import { buzz, sfx } from "../audio/sfx.js";
import { MUSIC } from "../audio/music.js";
import { AMB } from "../audio/ambience.js";
import { LOOK } from "../scene/climber-art.js";
import { drawTopo } from "../scene/director.js";
/* ============================== RENDER ==============================
   As in the concept sheet: the climb fills the screen, the HUD sits along the top (both climbers' portraits and
   roles, the team's hooks as hearts, the gear row, altitude and rope), and the question interface is a framed panel
   along the bottom with the rope radio beside it. */
// the chalk bag and the scout's binoculars, drawn to read at the size of a thumb
ICON.chalk = pix([
  "..w.w.w...",
  "...wwww...",
  "..kwcwwk..",
  ".kkkkkkkk.",
  ".kbbbbbbk.",
  "kbbBbbbbbk",
  "kbbbbbBbbk",
  "kbBbbbbbbk",
  "kbbbbbbbbk",
  ".kbbbbbbk.",
  "..kkkkkk.."
]);
ICON.scout = pix([
  "...kkkk...",
  "..kyyyyk..",
  ".kyywyyyk.",
  ".kyyyyyyk.",
  ".kyyyyyyk.",
  "..kyyyyk..",
  "...kyyk...",
  "...kGGk...",
  "...kggk...",
  "....kk...."
]);
export function renderBar() {
  const t = S.team;
  if (!t) {
    $("#teambar").innerHTML = "";
    return;
  }
  const ids = memberIds(t);
  $("#teambar").classList.toggle("full", ids.length > 1);
  $("#teambar").innerHTML = `<span class="teamname">${esc(t.name)}</span>
   <button class="chip" id="codeChip" title="${tt("Copy invite link")}">${esc(t.code)}<span class="long"> · ${tt("copy invite link")}</span></button>
   <span class="climbers">${ids.map(id => `<span class="climber"><i class="dot ${id === S.uid || S.online.has(id) ? "on" : ""}"></i>${esc(nameOf(id))}</span>`).join("")}${ids.length < 2 ? `<span class="climber"><i class="dot"></i>${tt("Waiting for partner")}</span>` : ""}</span>`;
  $("#codeChip").onclick = invite;
  // (phones: the radio opens from the bar, where a dot shows a message waiting)
  const rb = $("#radioBtn");
  if (rb) {
    rb.hidden = ids.length < 2 || TV();
    rb.classList.toggle("unread", !!S.unread && !S.radioOpen);
    rb.setAttribute("aria-pressed", !!S.radioOpen);
  }
  $("#homeBtn").hidden = false;
}
export function render() {
  const t = S.team;
  if (!t) return;
  renderBar();
  const main = $("#main");
  if (!main.classList.contains("game2")) {
    main.className = "game2";
    main.innerHTML = `<button class="qgrab" id="qgrab" type="button" aria-expanded="true"><span>${tt("Less")}</span></button><div class="panel qpanel" id="panel"></div><div class="card radio2" id="radio"></div>`;
    S.hudHtml = S.radioKey = null;
    // (on a phone, the cards after a question can fold down to how it went and the button on, so the climb has the screen)
    const gb = $("#qgrab");
    const sync = () => {
      const m = !!LS.get("qmin", false);
      document.body.classList.toggle("qmin", m);
      gb.setAttribute("aria-expanded", String(!m));
      gb.firstChild.textContent = m ? tt("More") : tt("Less");
    };
    gb.onclick = () => {
      LS.set("qmin", !LS.get("qmin", false));
      sfx("pop");
      sync();
    };
    sync();
    // (the strip's own button opens the full card or folds it again; remembered, see the qfold toggle below)
    main.addEventListener("click", ev => {
      const b = ev.target.closest("#qwhy");
      if (!b) return;
      const open = !LS.get("qopen", false);
      LS.set("qopen", open);
      sfx("pop");
      document.body.classList.toggle("qfold", !open);
      b.setAttribute("aria-expanded", String(open));
    });
  }
  // a result seen as it happens waits a beat: the answers show first, then (with the climb) how it went
  const r = t.round;
  // (the scene says when: once its own beat is over and the climb starts, see revealNow; if the scene is still busy
  // with something before it, the result shows after a while all the same)
  if (r.phase === "reveal" && S.seen && S.seen.id === r.id && S.seen.phase === "answer") {
    S.sus = r.id;
    setTimeout(() => revealNow(r.id), SUSPENSE_MS * 3);
  }
  S.seen = { id: r.id, phase: r.phase };
  for (const ph of ["answer", "reveal", "camp", "summit", "map"])
    document.body.classList.toggle("ph-" + ph, r.phase === ph);
  // (on a phone the result folds to a strip while the climbers move, so the camera has the room to keep both in view;
  // the question, the fact and the report fold behind the strip's Why? button)
  document.body.classList.toggle(
    "qfold",
    r.phase === "reveal" &&
      S.sus !== r.id &&
      !TV() &&
      !PAD() &&
      !LS.get("qopen", false) &&
      matchMedia("(max-width: 600px)").matches
  );
  if (typeof climberSeen === "function") climberSeen(t);
  if (typeof charCheck === "function") charCheck(t);
  wardrobeCheck(t);
  // (the partner's climber is remembered, so the title screen shows this rope team on its cliff)
  {
    const pid = partnerId(t),
      pc = pid && typeof charOf === "function" ? charOf(t, pid) : null;
    if (pc && LS.get("partnerChar", null) !== pc) LS.set("partnerChar", pc);
  }
  if (typeof MUSIC !== "undefined") {
    const m = r.phase === "map" ? "map" : r.phase === "camp" ? "camp" : r.phase === "summit" ? "summit" : "climb";
    if (m === "climb") MUSIC.level(stageOf(t.exp, Math.max(...memberIds(t).map(i => posOf(t.exp, i)), 0)).s);
    if (m !== "climb") MUSIC.tension(false);
    if (m === "map" && MUSIC.map) MUSIC.map(viewMap(t));
    MUSIC.want(true, m);
  }
  {
    // (the environment's sound: the map on show, or the mountain being climbed)
    const m = r.phase === "map" ? "map" : r.phase === "camp" ? "camp" : r.phase === "summit" ? "summit" : "climb";
    AMB.scene(m, m === "map" ? viewMap(t) : MT(t.exp).map);
  }
  const atMap = r.phase === "map";
  $("#hud").hidden = atMap;
  document.body.classList.toggle("atmap", atMap);
  // (on the map the painting has the whole screen: no panel, except on a phone that's the big screen's controller)
  document.body.classList.toggle("mapfull", atMap && !PAD());
  drawTopo(t);
  if (S.sus !== r.id && !atMap) renderHud(t);
  renderPanel(t);
  renderRadio(t);
  renderWorld(t);
  coach(t);
}
// who leads this pitch (or the next one, between pitches)
export function leaderOf(t) {
  const r = t.round,
    ids = memberIds(t);
  return ["pre", "answer", "reveal"].includes(r.phase) ? r.leader : ids[(r.id + 1) % ids.length];
}
// player 1 (who made the team) climbs in red, player 2 in yellow
export const lookOf = (t, id) => (memberIds(t).indexOf(id) > 0 ? LOOK.mate : LOOK.me);
export const ptag = (t, id) => "P" + (memberIds(t).indexOf(id) + 1);
function renderHud(t) {
  const e = t.exp,
    ids = memberIds(t),
    me = ids.includes(S.uid) ? S.uid : ids[0],
    pos = posOf(e, me),
    alt = altOf(e, pos),
    so = stageOf(e, pos),
    pid = ids.find(i => i !== me);
  const gap = pid ? pos - posOf(e, pid) : 0,
    top = Math.max(...ids.map(i => posOf(e, i)));
  // a hook that was spent since the last render cracks away
  const lost = S.prevRope != null && S.prevRope > e.rope && S.prevN === e.n ? S.prevRope : e.rope;
  S.prevRope = e.rope;
  S.prevN = e.n;
  const n = Math.max(MT(e).hooks, e.rope, lost);
  // (each climber's own pitch under their name; the one ahead is framed in red)
  const who = ids
    .map(id => {
      const p = posOf(e, id),
        s2 = stageOf(e, p);
      return `<div class="who ${pid && p === top && gap !== 0 ? "lead" : ""}"><img class="port" src="${portrait(lookOf(t, id))}" alt=""><div><div class="nm">${ptag(t, id)} ${esc(S.names[id] || nameOf(id))}${id === S.uid ? " " + tt("(you)") : ""}</div>
    <span class="role belay">${tt("Pitch {i}/{n}", { i: Math.min(s2.i + 1, s2.n), n: s2.n })}</span></div></div>`;
    })
    .join("");
  const hearts = `<div class="hearts ${lost > e.rope ? "spend" : ""}" title="${tt("Hooks left to clip: a fall stops at the highest hook below you.")}" aria-label="${tt("{n} hooks left", { n: e.rope })}">${e.rope ? ICON.hook : ICON.hookUsed}<span class="hlbl">${tt("Hooks")}</span><b>${e.rope}</b></div>`;
  // (the hooks left show on the hook button with the other gear, not up here)
  const html = `<div class="hud-l">${who}</div>
   <div class="hud-r"><div class="stat">${ICON.mtn}<span class="k">${tt("Alt")}</span><span class="v">${fmt(alt)} m</span></div>
     ${pid ? `<div class="stat">${ICON.rope}<span class="k">${tt("Gap")}</span><span class="v">${Math.abs(gap)}/${MAX_GAP}</span></div>` : ""}
     <div class="stat">${ICON.flag}<span class="k">${tt("Pitch")}</span><span class="v">${Math.min(so.i + 1, so.n)}/${so.n}</span></div></div>`;
  if (S.hudHtml !== html) {
    S.hudHtml = html;
    $("#hud").innerHTML = html;
  }
}
// seconds left on a question's clock: more than its length during the count before it starts, below zero once it's over
export function remaining(r) {
  return (r.startedAt + r.dur * 1000 - now()) / 1000;
}
export const clock = rem => {
  const s = Math.max(0, Math.ceil(rem));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
// the question panel's picture: the mountain being climbed, cut from the map at its own pixel size (the camp while
// the team is still choosing)
export function panelArt(t) {
  const m = t.exp.m && MOUNTAINS[t.exp.m],
    mi = m ? m.map : currentMap(t),
    A = MAPS[mi].art.wide,
    R = ROADS[MAPS[mi].id].wide,
    [cx, cy] = m ? [R.stops[m.id].pin[0], R.stops[m.id].pin[1] + 26] : R.camp;
  const x = Math.max(0, Math.min(A.w - 112, cx - 56)),
    y = Math.max(0, Math.min(A.h - 88, cy - 44));
  return `<div class="qart"><i style="background-image:url('${asset(A.src)}');background-position:${-x}px ${-y}px"></i></div>`;
}
// difficulty as filled and empty triangles: k of n (questions and routes out of 4, mountains out of 3)
export const tierMarks = (k, n = 4) =>
  `<span class="tier" aria-label="difficulty ${k} of ${n}">${"▲".repeat(k)}<i>${"▲".repeat(n - k)}</i></span>`;
// "Stage 2 · Pitch 3/5": where a pitch sits on the whole climb
export const pitchLabel = (e, p) => {
  const so = stageOf(e, p);
  return tt("Stage {s} · Pitch {i}/{n}", { s: so.s + 1, i: Math.min(so.i + 1, so.n), n: so.n });
};

export function renderPanel(t) {
  const r = t.round,
    e = t.exp,
    panel = $("#panel"),
    mine = S.answers[S.uid];
  const key = [
    S.mode || "",
    S.mapView,
    r.id,
    r.phase,
    !!mine,
    memberIds(t).length,
    r.phase === "camp" || r.phase === "map" ? JSON.stringify(r.votes || {}) : "",
    JSON.stringify(t.stats?.peaks || {}),
    r.resolvedAt || "",
    String(r.cut),
    !!r.scout,
    !!r.hook,
    r.phase === "answer" && now() < r.startedAt,
    S.sus === r.id,
    e.chalk,
    e.scout,
    e.rope,
    JSON.stringify(e.up || {}),
    (e.hooks || []).join("."),
    Object.values(S.names).join(","),
    rewardKey(t)
  ].join("|");
  if (key === S.panelKey) {
    updateDynamic(t);
    return;
  }
  if (S.panelKey && S.panelKey.split("|")[1] !== String(r.id)) S.local = {};
  S.panelKey = key;
  S.local = S.local || {};
  // a new step of the round starts at its top (on a phone the panel is a sheet that scrolls)
  // (and its parts ease in)
  const step = r.id + "|" + r.phase,
    same = S.step && S.step.split("|")[0] === String(r.id) && S.step.endsWith("|answer") && r.phase === "reveal";
  // (where the question and its answers sit now, so after the redraw they can glide from there)
  const was = (r.phase === "answer" || r.phase === "reveal") && S.flipRid === r.id ? flipFirst(panel) : null;
  S.flipRid = r.id;
  if (S.step !== step) {
    S.step = step;
    $("#main").scrollTop = 0;
    panel.classList.remove("enter", "cont");
    void panel.offsetWidth;
    panel.classList.add(same ? "cont" : "enter");
  }
  panel.innerHTML =
    r.phase === "map"
      ? mapView(t)
      : r.phase === "ready"
        ? readyView(t)
        : r.phase === "pre"
          ? `<p class="note">${tt("Setting off…")}</p>`
          : r.phase === "answer"
            ? answerView(t, mine)
            : r.phase === "reveal"
              ? revealView(t)
              : r.phase === "camp"
                ? campView(t)
                : rewardView(t) || summitView(t);
  wirePanel(t);
  wireReward(t);
  updateDynamic(t);
  if (was) flipLast(panel, was);
  // the result lands with a sound of its own
  if (r.phase === "reveal" && S.sus !== r.id && S.susDone === r.id && S.stung !== r.id) {
    S.stung = r.id;
    if (!TV()) {
      const x = r.result?.pl?.[S.uid];
      buzz(x?.held ? "jerk" : x?.ok ? "right" : "wrong");
    }
    sfx((TV() ? Object.values(r.result?.pl || {}).some(x => x.ok) : r.result?.pl?.[S.uid]?.ok) ? "right" : "wrong");
  }
  // the summit card's own moment: a new star or a whole map finished gets the award sting and the grade pops, once
  // per climb (the summit's own sound has long finished by the time the prizes are opened and the card shows)
  const run = t.exp?.run,
    grade = r.phase === "summit" && panel.querySelector(".goals") && panel.querySelector(".grade");
  if (grade && run && (run.newStars > 0 || run.mapDone != null) && S.awarded !== t.exp.n) {
    S.awarded = t.exp.n;
    grade.classList.add("fresh");
    sfx("award");
  }
}
