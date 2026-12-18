import { $, S, now } from "../core/base.js";
import { campState, drawAt, drawDone } from "../rules/camp.js";
import { campFinish, campSettle } from "../rules/actions.js";
import { TV } from "./lobby.js";
import { campLine } from "./camp-summit.js";
import { sfx } from "../audio/sfx.js";
import { RM } from "../scene/state.js";
/* The camp's choice as it happens (the owner, T16 of the redesign, 2026-12-18; the rules are js/rules/camp.js): the
   seconds a lone pick still waits for the partner, the move to the next stage once the picks say so, and the draw
   between two different picks, shown on both screens from the same moment: a gold light flicking between the two
   cards, slowing down, landing on the winner with a shimmer, the other card dimmed. Under reduced motion the light
   doesn't flick: the winner simply lights when the draw ends. */

let busyAt = 0, // when this device last asked the rules to settle or finish (each asks at most every 1.5 s)
  raf = 0,
  lastFlick = -1,
  landed = null;

// from the quarter-second tick while the team is at camp
export function campTick(t) {
  const st = campState(t, now()),
    line = $("#campLine");
  if (st.kind === "wait") {
    const el = line?.querySelector(".campleft");
    if (el) el.textContent = Math.ceil(st.left / 1000);
  }
  if (st.kind === "draw" && !raf) raf = requestAnimationFrame(frame);
  // (the big screen only watches; a climber's device writes the outcome)
  if (TV() || !t.members[S.uid] || Date.now() - busyAt < 1500) return;
  if (st.kind === "pick" || st.kind === "differ" || (st.kind === "wait" && st.left <= 0)) {
    busyAt = Date.now();
    campSettle();
  } else if (st.kind === "draw" && drawDone(st.draw, now())) {
    busyAt = Date.now();
    campFinish();
  }
}

// one frame of the draw: which card is lit, a tick for each flick, the shimmer when it lands
function frame() {
  raf = 0;
  const d = S.team?.round?.phase === "camp" && S.team.round.draw,
    row = $("#panel .routes.bonus");
  if (!d || !row) {
    lastFlick = -1;
    landed = null;
    return;
  }
  const x = drawAt(d, now() - d.at),
    key = d.at + ":" + d.w,
    show = RM.matches && !x.landed ? null : x.lit;
  for (const b of row.querySelectorAll(".route[data-camp]")) {
    const k = b.dataset.camp;
    b.classList.toggle("lit", k === show);
    b.classList.toggle("won", x.landed && k === x.lit);
    b.classList.toggle("lost", x.landed && k !== x.lit);
  }
  if (x.flick !== lastFlick && x.flick >= 0 && !x.landed && !RM.matches) sfx("tick");
  lastFlick = x.flick;
  if (x.landed && landed !== key) {
    landed = key;
    sfx("shimmer");
    const line = $("#campLine");
    if (line) line.innerHTML = campLine(S.team);
  }
  // (on until the stage starts and the camp's card goes)
  raf = requestAnimationFrame(frame);
}
