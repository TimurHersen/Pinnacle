import { tt } from "../core/i18n.js";
import { LS } from "../core/store.js";
import { esc } from "../core/base.js";
/* The climb's gear chips say what they are (the owner, T12 of the redesign, 2026-12-18): for a new player's first
   questions on this device each chip shows its name and a one-line tip; after that it is the icon and the count, and
   hovering over it, holding it down on a touch screen, or reaching it with the keyboard names it in a small bubble
   beside it. A long press only names it: it does not use the piece. The chips are made in js/ui/panels.js
   (answerView) and moved into #gearDock by js/ui/panel-wiring.js, which calls gearLabels each time. */

// how many questions show the chips spelled out
const LEARN = 8;
const HOLD = 450; // ms a finger rests on a chip before it is named rather than used

// each chip's one line, by its button's id (the hook's once one is clipped where the climber hangs)
const LINE = {
  hookBtn: b => (b.classList.contains("on") ? tt("A fall stops here") : tt("Stops a fall where you hang")),
  chalkBtn: () => tt("Wipes out two wrong answers"),
  scoutBtn: () => tt("A clue for this question")
};

let lastRound = null,
  bubble = null,
  held = false,
  hideT = 0;

export function gearLabels(dock, roundId) {
  // (a new question on screen counts once towards the questions that spell the chips out)
  let seen = +LS.get("gearLearn", 0) || 0;
  if (roundId != null && roundId !== lastRound) {
    lastRound = roundId;
    if (seen <= LEARN) LS.set("gearLearn", ++seen);
  }
  dock.classList.toggle("learn", seen <= LEARN);
  for (const b of dock.querySelectorAll(".gbtn")) {
    const line = LINE[b.id]?.(b);
    if (!line) continue;
    // (the native tooltip would show the old long text over the bubble; the bubble says it instead)
    b.removeAttribute("title");
    b.dataset.tip = line;
    if (!b.querySelector(".gline")) b.insertAdjacentHTML("beforeend", `<em class="gline">${esc(line)}</em>`);
  }
  if (!dock.dataset.wired) wire(dock);
}

// the bubble beside a chip: its name and its line
function show(b) {
  clearTimeout(hideT);
  if (!b || !b.isConnected || b.closest(".learn")) return hide();
  bubble ||= Object.assign(document.createElement("div"), { id: "gearTip", role: "tooltip" });
  if (!bubble.isConnected) document.body.appendChild(bubble);
  bubble.innerHTML = `<b>${esc(b.querySelector("span")?.textContent || "")}</b> ${esc(b.dataset.tip || "")}`;
  bubble.hidden = false;
  const r = b.getBoundingClientRect(),
    // (it stops short of the question's card when the card is beside the chips, wrapping instead of covering it)
    card = document.querySelector("#main.game2 > .panel")?.getBoundingClientRect(),
    beside = card && card.left > r.right && card.bottom > r.top && card.top < r.bottom;
  bubble.style.maxWidth = beside ? Math.max(120, card.left - r.right - 20) + "px" : "";
  const h = bubble.offsetHeight;
  bubble.style.left = Math.round(r.right + 8) + "px";
  bubble.style.top = Math.round(Math.max(8, Math.min(innerHeight - h - 8, r.top + r.height / 2 - h / 2))) + "px";
}
export function hide(later = 0) {
  clearTimeout(hideT);
  hideT = setTimeout(() => bubble && (bubble.hidden = true), later);
}

// the dock lives on across questions (its chips are replaced), so it is wired once
function wire(dock) {
  dock.dataset.wired = 1;
  let timer = 0;
  const chip = e => e.target.closest?.(".gbtn");
  dock.addEventListener("pointerover", e => e.pointerType === "mouse" && show(chip(e)));
  dock.addEventListener("pointerout", e => e.pointerType === "mouse" && hide());
  dock.addEventListener("focusin", e => chip(e)?.matches(":focus-visible") && show(chip(e)));
  dock.addEventListener("focusout", () => hide());
  dock.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse") return;
    held = false;
    const b = chip(e);
    clearTimeout(timer);
    if (b)
      timer = setTimeout(() => {
        held = true;
        show(b);
      }, HOLD);
  });
  const up = () => {
    clearTimeout(timer);
    if (held) hide(1600);
  };
  dock.addEventListener("pointerup", up);
  dock.addEventListener("pointercancel", up);
  // (a press held long enough to name the chip does not also use it; before the chip's own click runs)
  dock.addEventListener(
    "click",
    e => {
      if (!held) return;
      held = false;
      e.preventDefault();
      e.stopPropagation();
    },
    true
  );
  dock.addEventListener("contextmenu", e => chip(e) && e.preventDefault());
}
