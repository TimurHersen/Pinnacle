import { tt } from "../core/i18n.js";
import { LS } from "../core/store.js";
import { $, S, esc, now, partnerId, toast } from "../core/base.js";
import { MAX_GAP, posOf } from "../rules/route.js";
import { mapOpen } from "../rules/progress.js";
import { advance } from "../rules/actions.js";
import { PAD, TV } from "./lobby.js";
import { render } from "./render.js";
import { viewMap } from "./map-panel.js";
import { sfx } from "../audio/sfx.js";
import { DIR } from "../scene/director.js";
/* ============================== FIRST CLIMB TIPS ==============================
   The first time each thing matters, a short tip points at it: the map, the answers and Lock in, the gear, the
   result, the rope, the radio, a camp, a hook clipped. Each shows once on this device (and never on the big screen);
   "Got it" moves on, "Skip tips" turns them all off. They wait for the panel to settle, and never cover the answers. */
const TIPS = [
  {
    id: "map",
    when: t => t.round.phase === "map" && !PAD() && mapOpen(t, viewMap(t)),
    at: "#world .smstop.nx",
    text: tt(
      "Tap a mountain's banner to choose it. Use the arrows (or swipe) to see the maps ahead: finish one to unlock the next."
    )
  },
  {
    id: "answer",
    when: t => t.round.phase === "answer" && now() > t.round.startedAt + 600 && !S.answers[S.uid],
    at: "#panel .qopts",
    text: tt("Tap an answer, then Lock in. Your partner answers too, in secret. Right climbs a pitch; wrong falls.")
  },
  {
    id: "gear",
    when: t =>
      t.round.phase === "answer" &&
      now() > t.round.startedAt + 600 &&
      !S.answers[S.uid] &&
      !$("#hookBtn")?.disabled &&
      // (the climb's gear dock spells its chips out itself for a new player: js/ui/gear-labels.js)
      !$("#gearDock .qgear") &&
      S.tipsSeen.has("answer"),
    at: "#panel .qgear",
    text: tt(
      "Your gear, for any question: a Hook stops a fall where you hang, Chalk wipes out two wrong answers, a Hint gives a clue. The number is how many you have left."
    )
  },
  {
    id: "result",
    when: t => t.round.phase === "reveal" && S.sus !== t.round.id && S.susDone === t.round.id,
    at: "#panel .result",
    text: tt(
      "Right answers climb, wrong ones fall to the highest hook below you, or the last camp. The next question comes by itself."
    )
  },
  {
    id: "rope",
    when: t => {
      const p = partnerId(t);
      return p && t.round.phase === "answer" && Math.abs(posOf(t.exp, S.uid) - posOf(t.exp, p)) >= 2;
    },
    at: "#panel .qhead .role, #panel .qhead",
    text: tt(
      "You're roped together: {n} pitches apart is the limit. Get further ahead and the rope holds you until your partner catches up.",
      { n: MAX_GAP }
    )
  },
  {
    id: "radio",
    when: t => !!partnerId(t) && t.round.phase === "answer" && S.tipsSeen.has("answer"),
    at: "#radio .calls, #radioBtn, #radio",
    text: tt("Climbing apart? Talk on the rope radio: quick calls or a message.")
  },
  {
    id: "camp",
    when: t => t.round.phase === "camp",
    at: "#panel .routes",
    text: tt("At camp your gear is restocked. Pick one extra piece of gear for the climb on.")
  }
];
S.tipsSeen = new Set(LS.get("tips", []));
S.tipsOff = LS.get("tipsOff", false);
// the thing a tip points at is marked while the tip is up, so it can light up (.coached in css/climb-card.css): a tip that
// has to sit away from its target still draws the eye there
function unmark(keep) {
  document.querySelectorAll(".coached").forEach(x => x !== keep && x.classList.remove("coached"));
}
export function coach(t) {
  const el = $("#coach");
  if (TV() || S.tipsOff || !t) {
    if (el) el.hidden = true;
    unmark();
    return;
  }
  if (S.tip && !S.tip.when(t)) S.tip = null; // (the moment passed: the tip goes, and comes back next time)
  if (!S.tip) S.tip = TIPS.find(x => !S.tipsSeen.has(x.id) && x.when(t)) || null;
  if (!S.tip) {
    if (el) el.hidden = true;
    unmark();
    return;
  }
  // (a tip already up is only kept in place; a new one waits half a second for the panel to settle)
  if (S.tipShown === S.tip.id) {
    placeTip(S.tip);
    return;
  }
  if (!coach._t)
    coach._t = setTimeout(() => {
      coach._t = 0;
      placeTip(S.tip);
    }, 500);
}
function placeTip(tip) {
  if (!tip || S.tip !== tip) return;
  let el = $("#coach"),
    fresh = false;
  if (!el) {
    el = document.createElement("div");
    el.id = "coach";
    el.className = "coach";
    el.setAttribute("role", "dialog");
    document.body.appendChild(el);
    fresh = true;
  }
  const target = tip.at
    .split(",")
    .map(s => $(s.trim()))
    .find(x => x && x.getBoundingClientRect().width > 0);
  if (!target) {
    el.hidden = true;
    return;
  }
  if (fresh || S.tipShown !== tip.id || !el.querySelector(".cok")) {
    if (S.tipShown !== tip.id) sfx("pop");
    S.tipShown = tip.id;
    el.innerHTML = `<p>${esc(tip.text)}</p><div class="cact"><button class="linkbtn cskip" type="button">${tt("Skip tips")}</button><button class="btn rope cok" type="button">${tt("Got it")}</button></div><i class="carrow"></i>`;
    el.querySelector(".cok").onclick = () => {
      S.tipsSeen.add(tip.id);
      LS.set("tips", [...S.tipsSeen]);
      S.tip = null;
      el.hidden = true;
      unmark();
      if (S.team) coach(S.team);
    };
    el.querySelector(".cskip").onclick = () => {
      S.tipsOff = true;
      LS.set("tipsOff", true);
      S.tip = null;
      el.hidden = true;
      unmark();
    };
  }
  el.hidden = false;
  unmark(target);
  target.classList.add("coached");
  // it never covers the question: for something in the question panel it sits over the climb, just above the panel
  // (on a phone) or beside the column (on a wide screen), its arrow pointing at the thing; otherwise above or below it
  const r = target.getBoundingClientRect(),
    M = $("#main").getBoundingClientRect(),
    inPanel = $("#main").contains(target),
    side = M.left > innerWidth * 0.4;
  const w = Math.min(320, innerWidth - 24);
  el.style.width = w + "px";
  el.classList.remove("below", "right", "inline");
  el.querySelector(".carrow").style.cssText = "";
  // (with no room above the panel, as on the phone controller, it goes inside the panel just above the thing it's
  // about, pushing the rest down, so it never covers a button)
  if (inPanel && !side && M.top - el.offsetHeight - 14 <= 8) {
    el.classList.add("inline");
    el.style.left = el.style.top = el.style.width = "";
    if (target.previousElementSibling !== el) target.parentNode.insertBefore(el, target);
    return;
  }
  if (el.parentNode !== document.body) document.body.appendChild(el);
  if (inPanel && side) {
    const h = el.offsetHeight,
      x = M.left - w - 16,
      y = Math.max(8, Math.min(innerHeight - h - 8, r.top + r.height / 2 - h / 2));
    el.style.left = x + "px";
    el.style.top = y + "px";
    el.classList.add("right");
    el.querySelector(".carrow").style.top = Math.max(12, Math.min(h - 24, r.top + r.height / 2 - y - 6)) + "px";
    return;
  }
  const x = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2));
  el.style.left = x + "px";
  const h = el.offsetHeight;
  const anchorTop = inPanel ? M.top : r.top,
    up = anchorTop - h - 14 > 8;
  el.style.top = (up ? anchorTop - h - 12 : Math.min(innerHeight - h - 8, r.bottom + 12)) + "px";
  el.classList.toggle("below", !up);
  el.querySelector(".carrow").style.left = Math.max(14, Math.min(w - 22, r.left + r.width / 2 - x - 6)) + "px";
}
addEventListener("resize", () => {
  if (S.tip) placeTip(S.tip);
});
// (from the menu: show the tips again)
export function resetTips() {
  S.tipsSeen = new Set();
  S.tipsOff = false;
  LS.set("tips", []);
  LS.set("tipsOff", false);
  S.tip = null;
  S.tipShown = null;
  toast(tt("Tips will show again"));
  if (S.team) coach(S.team);
}

// the result's beat is over: the panel shows how it went, at the moment the scene starts to play it
export function revealNow(id) {
  if (S.sus === id) {
    S.sus = null;
    S.susDone = id;
    if (S.team) render();
  }
}
// a tap on the climb once it has played out goes on to the next question, without waiting for the count
export function tapNext() {
  const t = S.team;
  if (!t || TV() || !t.members[S.uid]) return;
  const r = t.round;
  if (r.phase !== "reveal" || !r.resolvedAt || r.result?.arrived || S.sus === r.id || S._auto === r.id) return;
  if (typeof DIR !== "undefined" && (DIR.busy || DIR.q.length)) return;
  const menu = $("#menu");
  if (menu && !menu.hidden) return;
  S._auto = r.id;
  sfx("pop");
  advance(false);
}
