// The moment the answers are out, a ribbon over the scene says how it went (the owner's climbing UI redesign,
// 2026-12-14, after the reference's "Correct! You can climb higher!"): a parchment ribbon under a snowy peak,
// gold rays turning behind it and a "+1 pitch" chip for a right answer, a red word and a shake for a wrong one, amber
// when the rope or a hook decided it. It shows once per round (on this device), for a couple of seconds, and never
// takes a tap (the card underneath says the same and stays). Called from js/ui/panels.js revealView with its outcome.
import { tt } from "../core/i18n.js";
import { S } from "../core/base.js";
import { ICON } from "./icons.js";

const SHOW_MS = 2300;
let timer = 0;

// oc: [kind good|bad|warn, icon, line, more] as revealView worked it out (already escaped); mine: this climber's result
export function showFeedback(roundId, oc, mine) {
  if (S.fbRound === roundId) return;
  S.fbRound = roundId;
  const kind = oc[0],
    up = Math.max(0, (mine.to ?? 0) - (mine.from ?? 0)),
    title = kind === "good" ? tt("Correct!") : kind === "bad" ? tt("Missed!") : oc[2],
    line = kind === "warn" ? oc[3] || "" : oc[2];
  let el = document.getElementById("cfb");
  if (!el) {
    el = document.createElement("div");
    el.id = "cfb";
    el.setAttribute("aria-hidden", "true");
    document.body.appendChild(el);
  }
  el.className = kind;
  el.innerHTML = `${kind === "good" ? `<i class="cfb-rays"></i>` : ""}<span class="cfb-emb">${kind === "good" ? ICON.mtn : oc[1]}</span><div class="cfb-rib"><b>${title}</b>${line ? `<small>${line}</small>` : ""}</div>${up && kind !== "bad" ? `<span class="cfb-chip">${tt("+{n} pitch", { n: up })}</span>` : ""}`;
  // (restart the animation on a new round even when the element stays)
  el.hidden = true;
  void el.offsetWidth;
  el.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (el.hidden = true), SHOW_MS);
}
