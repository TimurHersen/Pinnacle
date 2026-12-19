import { tt } from "../core/i18n.js";
import { $, S, memberIds, nameOf, now, partnerId, say } from "../core/base.js";
import { LETTERS, quizById } from "../rules/questions.js";
import {
  advance,
  campChoose,
  chooseDaily,
  chooseMountain,
  mapPick,
  newExpedition,
  pickMountain,
  submit,
  useChalk,
  useHook,
  useScout
} from "../rules/actions.js";
import { TV } from "./lobby.js";
import { invite } from "./menu.js";
import { clock, ptag, remaining, renderPanel } from "./render.js";
import { renderHud, teamStatusHtml } from "./climb-hud.js";
import { renderWorld } from "./map-panel.js";
import { shareSummit } from "./camp-summit.js";
import { updateRadio } from "./radio.js";
import { wireReport } from "./report.js";
import { gearLabels, hide as hideGearTip } from "./gear-labels.js";
import { campTick } from "./camp-draw.js";
import { lbFill } from "../net/leaderboards.js";
import { buzz, sfx } from "../audio/sfx.js";
import { MUSIC } from "../audio/music.js";
import { RM } from "../scene/state.js";
import { LS } from "../core/store.js";
// a phone on its side: the result's button can sit below the climb's column (it scrolls, css/small-phones.css), so
// once the result has landed the column scrolls to it, once a round, so a player reading back up isn't pulled down
// again (redesign T20)
let shownNext = null;
function bringNextInView(P, roundId) {
  const nb = P.querySelector("#nextBtn");
  if (!nb || shownNext === roundId || !matchMedia("(orientation: landscape) and (max-height: 480px)").matches) return;
  shownNext = roundId;
  setTimeout(() => {
    if (nb.isConnected) nb.scrollIntoView({ block: "nearest", behavior: RM.matches ? "auto" : "smooth" });
  }, 1400);
}
export function wirePanel(t) {
  const r = t.round,
    P = $("#panel");
  wireReport(P);
  P.querySelector("#goBtn")?.addEventListener("click", () => advance(false));
  P.querySelector("#nextBtn")?.addEventListener("click", () => advance(false));
  bringNextInView(P, r.id);
  P.querySelector("#anchorBtn")?.addEventListener("click", () => advance(true));
  P.querySelector("#newExpBtn")?.addEventListener("click", newExpedition);
  P.querySelector("#shareBtn")?.addEventListener("click", shareSummit);
  P.querySelector("#inviteBtn")?.addEventListener("click", invite);
  // (camp: this climber's piece of gear; js/rules/camp.js decides when both are in)
  P.querySelectorAll(".route[data-camp]").forEach(b =>
    b.addEventListener("click", () => {
      sfx("pop");
      campChoose(b.dataset.camp);
    })
  );
  P.querySelectorAll(".route[data-mtn]").forEach(b => b.addEventListener("click", () => pickMountain(b.dataset.mtn)));
  P.querySelectorAll(".mthumb[data-map]").forEach(b =>
    b.addEventListener("click", () => {
      if (b.disabled) return;
      S.mapView = +b.dataset.map;
      sfx("page");
      S.panelKey = null;
      if (S.team) {
        renderPanel(S.team);
        renderWorld(S.team);
      }
    })
  );
  P.querySelector("#setOffBtn")?.addEventListener("click", () => {
    const v = mapPick(t);
    if (v) sfx("confirm");
    if (v) chooseMountain(v);
  });
  P.querySelector("#padDaily")?.addEventListener("click", () => chooseDaily());
  if (t.round.phase === "summit" && t.exp.daily && typeof lbFill === "function")
    lbFill(P.querySelector("#lbDailyTop"), `lbd/${t.exp.daily}`, tt("You're the first today."), { daily: true });
  // the gear in the climb's bottom left corner, as the reference's gear chip: the row is moved out of the card into
  // its own dock (its buttons keep their wiring), and the dock is emptied whenever no question is open
  let dock = $("#gearDock");
  if (!dock) {
    dock = document.createElement("div");
    dock.id = "gearDock";
    document.body.appendChild(dock);
  }
  dock.replaceChildren();
  hideGearTip();
  if (r.phase !== "answer") return;
  // (once any gear has been used, the gear row stops bobbing for attention: see answerView)
  P.querySelector("#hookBtn")?.addEventListener("click", () => {
    sfx("clip");
    useHook();
    LS.set("gearUsed", true);
  });
  P.querySelector("#chalkBtn")?.addEventListener("click", () => {
    sfx("hint");
    useChalk();
    LS.set("gearUsed", true);
  });
  P.querySelector("#scoutBtn")?.addEventListener("click", () => {
    sfx("hint");
    useScout();
    LS.set("gearUsed", true);
  });
  P.querySelectorAll(".qopt[data-i]").forEach(b =>
    b.addEventListener("click", () => {
      if (S.answers[S.uid]) return;
      // (the reference has no Lock in button: the picked answer turns gold, and a second tap on it locks it in)
      if (S.local.choice === +b.dataset.i && b.classList.contains("sel")) {
        $("#lockBtn")?.click();
        return;
      }
      S.local.choice = +b.dataset.i;
      sfx("pick");
      buzz("pick");
      P.querySelectorAll(".qopt").forEach(x => x.classList.toggle("sel", x === b));
      const l = $("#lockBtn");
      if (l) l.disabled = false;
    })
  );
  P.querySelector("#lockBtn")?.addEventListener("click", () => {
    if (S.local.choice != null && !S.answers[S.uid]) {
      sfx("lock");
      buzz("lock");
      submit({ choice: S.local.choice });
    }
  });
  const g = P.querySelector(".qgear");
  if (g) {
    dock.appendChild(g);
    // (spelled out for a new player's first questions, named on hover or a long press after: js/ui/gear-labels.js)
    gearLabels(dock, r.id);
  }
}
export function updateDynamic(t) {
  const r = t.round;
  updateRadio(t);
  if (r.phase !== "answer") {
    if (typeof MUSIC !== "undefined") MUSIC.tension(false);
    if (r.phase === "camp") campTick(t);
    return;
  }
  // the count before the clock starts, a tick for each number
  if (now() < r.startedAt) {
    const c = $("#count"),
      n = String(Math.ceil((r.startedAt - now()) / 1000));
    if (c && c.textContent !== n) {
      c.textContent = n;
      sfx("count");
      if (!RM.matches)
        c.animate(
          [
            { transform: "scale(1.5)", opacity: 0 },
            { transform: "scale(1)", opacity: 1 }
          ],
          { duration: 260, easing: "cubic-bezier(.22,1,.36,1)" }
        );
    }
    say(tt("Next question in {n} seconds.", { n }), "count" + r.id);
    return;
  }
  // the question comes up as the clock starts: a card sliding in (once a round)
  if (S._qc !== r.id) {
    S._qc = r.id;
    if (!S.answers[S.uid]) sfx("qcard");
  }
  {
    const q = quizById(r.qid);
    if (q) say(`${q.q} ${r.order.map((k, i) => `${LETTERS[i]}: ${q.o[k]}.`).join(" ")}`, "q" + r.id);
  }
  const rem = remaining(r),
    bar = $("#timerBar"),
    txt = $("#qtime"),
    ptx = $("#partnerTxt");
  if (typeof MUSIC !== "undefined") MUSIC.tension(rem > 0 && rem <= 10 && !memberIds(t).every(i => S.answers[i]));
  if (bar) bar.style.width = Math.max(0, Math.min(100, (100 * rem) / r.dur)) + "%";
  // (the same clock as the bar under each climber's hearts, emptying as the reference draws it)
  document
    .querySelectorAll("#hud .ch-time i")
    .forEach(i => (i.style.width = Math.max(0, Math.min(100, (100 * rem) / r.dur)) + "%"));
  if (txt) {
    // (seconds as the reference shows them, "12s", under a minute; minutes and seconds above)
    txt.textContent = rem < 60 ? tt("{n}s", { n: Math.max(0, Math.ceil(rem)) }) : clock(rem);
    txt.classList.toggle("low", rem <= 10);
  }
  if (rem > 0 && rem <= 10 && !S.answers[S.uid] && !TV()) say(tt("Ten seconds left."), "low" + r.id);
  // the last five seconds tick, for whoever hasn't locked in yet
  const s = Math.ceil(rem);
  if (
    rem > 0 &&
    s <= 5 &&
    (TV() ? !memberIds(t).every(i => S.answers[i]) : !S.answers[S.uid]) &&
    S._beep !== r.id + ":" + s
  ) {
    S._beep = r.id + ":" + s;
    sfx("tick", { v: 5 - s }); // (each second a step higher)
    buzz("tick");
  }
  // (the clock running out on someone who hadn't answered: a muted bell, once)
  if (rem <= 0 && !TV() && !S.answers[S.uid] && S._tu !== r.id) {
    S._tu = r.id;
    sfx("timeup");
  }
  const pid = partnerId(t);
  // (the partner locking in: two quiet notes, once a round, so it's heard without looking)
  if (pid && !TV() && S.answers[pid] && S._pl !== r.id) {
    S._pl = r.id;
    sfx("partner");
  }
  // (the team's cards above and under the question say live who has locked in)
  if (!TV()) {
    renderHud(t);
    const ct = $("#cqTeam"),
      h = ct && teamStatusHtml(t);
    if (ct && ct.dataset.h !== h) {
      ct.innerHTML = h;
      ct.dataset.h = h;
    }
  }
  if (ptx)
    ptx.textContent = TV()
      ? memberIds(t)
          .map(i => `${ptag(t, i)} ${S.names[i] || tt("Climber")}: ${S.answers[i] ? tt("locked in") : tt("thinking…")}`)
          .join("   ·   ")
      : pid
        ? S.answers[pid]
          ? tt("{name} is locked in", { name: nameOf(pid) })
          : tt("{name} is thinking…", { name: nameOf(pid) })
        : "";
}
