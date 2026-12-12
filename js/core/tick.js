import { $, S, SUSPENSE_MS, memberIds, now } from "./base.js";
import { advance, submit, tryResolve } from "../rules/actions.js";
import { TV } from "../ui/lobby.js";
import { updateOnline } from "../net/session.js";
import { SIM, simTick } from "../ui/menu.js";
import { remaining, renderPanel } from "../ui/render.js";
import { updateDynamic } from "../ui/panel-wiring.js";
import { coach } from "../ui/tips.js";
import { idxOf } from "../scene/route.js";
import { HOLD_MS } from "../scene/moves.js";
/* ============================== TICK ============================== */
// after an ordinary pitch the next question comes by itself, a few seconds after the result (the button counts down
// and still works, and so does a tap on the climb once it has played out; a camp or the summit waits for a press,
// and so does an open menu)
// (the wait before the next question: long enough for the climb to play out at its steady pace, then a few seconds
// to read how it went; a long pitch on a short climb has more holds to it)
function nextAfterMs(t) {
  const o = t.round.result || {},
    e = t.exp;
  let n = 0;
  if (typeof idxOf === "function")
    for (const x of Object.values(o.pl || {})) n = Math.max(n, Math.abs(idxOf(e, x.to) - idxOf(e, x.from)));
  const hold = typeof HOLD_MS === "number" ? HOLD_MS : 650;
  // (2 s to read how it went once the climb is over: owner, 2026-12-12, was 3.5 s)
  return Math.max(7000, SUSPENSE_MS + 900 + n * hold + 2000);
} // (long enough for the slower climb to finish and the result to be read)
function autoNext(t) {
  const r = t.round,
    el = $("#nextIn");
  if (r.phase !== "reveal" || !r.resolvedAt || r.result?.arrived || S.sus === r.id) {
    if (el) el.textContent = "";
    return;
  }
  const left = Math.ceil((r.resolvedAt + nextAfterMs(t) - now()) / 1000);
  if (el) el.textContent = left > 0 ? ` · ${left}` : "";
  const menu = $("#menu");
  if (left <= 0 && S._auto !== r.id && !(menu && !menu.hidden) && (t.members[S.uid] || TV())) {
    S._auto = r.id;
    advance(false);
  }
}
let tickN = 0;
const LATE_S = 5;
setInterval(() => {
  if (++tickN % 40 === 0) updateOnline();
  const t = S.team;
  if (!t) return;
  simTick(t);
  autoNext(t);
  if (tickN % 2 === 0) coach(t);
  if (t.round.phase !== "answer") {
    updateDynamic(t);
    return;
  }
  renderPanel(t); // (the count gives way to the question; otherwise this only moves the clock)
  const r = t.round,
    rem = remaining(r);
  // out of time: whatever is selected is locked in (or no answer)
  if (rem <= 0 && !TV() && !S.answers[S.uid] && S._autoSent !== r.id) {
    S._autoSent = r.id;
    submit({ choice: S.local.choice ?? null });
  }
  const all = memberIds(t).every(id => S.answers[id]);
  // (a climber who is online but whose answer hasn't come in yet may only be on a slow line: their own device locks it
  // in at its zero, so the judging waits a few seconds more for it before counting it as no answer, a fall)
  const late = memberIds(t).some(id => id !== SIM && !S.answers[id] && S.online.has(id)),
    grace = late ? -LATE_S : -2;
  // the pitch's leader judges; the partner steps in if the leader is away or slow
  const mine =
    TV() || r.leader === S.uid || !t.members[r.leader] || !S.online.has(r.leader) || r.leader === SIM || rem <= -10;
  if ((all || rem <= grace) && mine && Date.now() - (S._lastTry || 0) > 2500) {
    S._lastTry = Date.now();
    tryResolve();
  }
}, 250);
