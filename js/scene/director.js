import { tt } from "../core/i18n.js";
import { ALT, MAPS } from "../data/content.js";
import { S, SUSPENSE_MS, fmt, memberIds } from "../core/base.js";
import { MAX_GAP, MT, capOf, mAlt, posOf, stageOf, total } from "../rules/route.js";
import { revealNow } from "../ui/tips.js";
import { flagOf, ropeOf } from "../ui/kit.js";
import { charOf } from "../ui/climber-select.js";
import { SND, sfx } from "../audio/sfx.js";
import { DEMO, FX, HS, IDX_C1, IDX_C2, IDX_TOP, RM, WK } from "./state.js";
import { wait } from "./pixels.js";
import { TENT_UP, THEMES, loadTheme } from "./art.js";
import { loadSummit, summitOf } from "./summit.js";
import { applyLead, idxOf, leadOf, mateIdx, rigOfId, rigTargets, setOwn } from "./route.js";
import { LOOK, REST_MS, SLUMP_MS, climbGrip, climbPhase, setChars } from "./climber-art.js";
import { setWear } from "./dress.js";
import { ROPE } from "./rope.js";
import { pebbles, pop, puff, sparkle } from "./effects.js";
import { ensureScene } from "./loop.js";
import { caption, confetti, title } from "./overlays.js";
import { banner } from "./banner.js";
import {
  HOLD_MS,
  arrive,
  campOf,
  climbRig,
  fallRig,
  hookIdxAt,
  leaveCamp,
  makeCamp,
  place,
  placeTeam,
  stepMsFor
} from "./moves.js";
/* THE DIRECTOR. The climbers' moves come as sequences (a result played out, a climb to new places, the summit,
   breaking camp). Each one starts from where the last one left the climbers, so they run strictly one after another:
   a new one waits in the queue until the one before has finished, and while any wait the whole scene plays faster
   (catch-up) so it never falls far behind the game. Only a real cut (opening a team, a new mountain: snap, the
   lobby's demo) cancels what is under way, through the channel id; no sequence is ever cut off in the middle. */
export const DIR = { q: [], busy: false, gen: 0 };
function enqueue(fn) {
  DIR.q.push(fn);
  if (!DIR.busy) pump();
}
async function pump() {
  const gen = DIR.gen;
  DIR.busy = true;
  while (DIR.q.length && gen === DIR.gen) {
    const fn = DIR.q.shift(),
      id = FX.ch.main;
    try {
      await fn(id);
    } catch (e) {
      console.error(e);
    }
  }
  if (gen === DIR.gen) DIR.busy = false;
}
// (a cut: whatever is queued is dropped, what is under way is cancelled, and a fresh queue starts; a sequence whose
// tweens were thrown away with the old canvas can never hold the new queue up)
export function dirReset() {
  DIR.q.length = 0;
  DIR.gen++;
  DIR.busy = false;
  FX.ch.main++;
  FX.runner = null;
}
// a caption about one climber: this player's own needs no name, their partner's (and both on the big screen) says whose
const captionFor = (id, what) =>
  caption(id === S.uid ? what : tt("{name}: {what}", { name: S.names[id] || tt("Partner"), what }));
async function runEvent(exp, o, t) {
  const id = FX.ch.main,
    A = FX.A,
    ok = () => FX.ch.main === id,
    T = rigTargets(t);
  const who = memberIds(t)
    .map(u => ({ u, r: rigOfId(t, u), x: (o.pl || {})[u] || {} }))
    .filter(w => w.r);
  // (chalking up: a little dust off the hands, at the hand on the wall)
  for (const w of who) {
    const gp = w.r.mode === "climb" && !w.r.mantling && climbGrip(w.r.L, w.r.cy(), w.r.isStill());
    if (gp) puff(gp[0][0] - 2, gp[0][1] + 2);
    else puff(w.r.N.x + 5, w.r.N.y - 38);
  }
  sfx("chalk");
  // (while the holds are tested, a climber still on the wall gathers: sinks a little into the grip, and shakes out
  // the arm first where the pose allows it; the next move springs off that, so the answer's reply starts at once)
  for (const w of who)
    if (w.r.mode === "climb" && w.r.isStill() && !RM.matches) {
      w.r.gatherT = FX.time;
      if (w.r.L.art?.rest && climbPhase(w.r.cy(), true).f === 5)
        w.r.play([
          ["rest", REST_MS],
          ["hang", 1e9]
        ]);
    }
  if (!(await wait(SUSPENSE_MS))) return;
  if (typeof revealNow === "function") revealNow(t.round.id); // (the panel shows how it went as the climb starts)
  // the rope jerk: the one too far ahead is snapped back onto their holds, the rope twangs, their partner feels it
  const held = who.find(w => w.x.held);
  if (held) {
    const hr = held.r,
      y0 = hr.N.y,
      up = hr.mode === "climb";
    if (up) {
      hr.slide(hr.N.x, y0 - 9, 0.36);
      sfx("hup");
      if (!(await wait(360))) return;
    }
    FX.ropeJerk = FX.time;
    FX.ropeJerkKind = "jerk";
    FX.shake = Math.max(FX.shake, 1.8);
    sfx("jerk"); // (deliberately strong, like the rest of the jerk: see the worklog)
    sfx("thud");
    pebbles(hr);
    pebbles(hr);
    pop(hr, tt("ROPE JERK!"));
    if (up) hr.slide(hr.N.x, y0, 0.1);
    caption(tt("Rope jerk! {n} pitches ahead is as far as the rope goes", { n: MAX_GAP }));
    hr.jolt(up ? 14 : 6);
    const other = who.find(w => w !== held);
    if (other) {
      other.r.yank();
      if (other.r.mode === "climb") other.r.jolt(8);
    }
    if (!(await wait(950))) return;
  }
  // a right answer that climbs gets its own moment, as a fall gets "WHOOPS!": sparks round each climber going up, and,
  // when nobody fell, a card (camps and the summit have their own arrivals)
  const goers = who.filter(w => w.x.ok && w.x.to > w.x.from);
  for (const w of goers) sparkle(w.r);
  if (goers.length && !who.some(w => w.x.fall) && !o.arrived) {
    const both = goers.length > 1,
      cheer = [tt("NICE!"), tt("GREAT!"), tt("SPOT ON!"), tt("YES!")],
      tg = T.get(goers[0].r);
    // (both climbing: their heights differ, so the card says only that; one: where they are going)
    title(
      both ? tt("BOTH RIGHT!") : cheer[(t.round.id || 0) % cheer.length],
      both ? "" : tt("Up to {alt} m", { alt: fmt(mAlt(exp, (tg * HS) / WK + ALT.base)) }),
      "good"
    );
  }
  const side = [];
  for (const w of who.filter(w => w.x.fall)) {
    const r = w.r,
      tg = T.get(r);
    // still on the meadow or a ledge: a wrong answer doesn't get them onto the rock at all. They stay where they stand,
    // shoulders down, and it doesn't hold the partner up.
    if (r.mode === "stand") {
      captionFor(w.u, tt("Wrong answer. No way up this time"));
      if (r.L.art && r.L.art.slump) {
        r.play(
          [
            ["slump", SLUMP_MS],
            ["stand", 650],
            ["stand2", 650]
          ],
          1
        );
        r.calm();
      }
    } else if (w.x.caught || tg >= r.hi) {
      captionFor(w.u, w.x.caught ? tt("Wrong hold, but the hook holds") : tt("Wrong hold!"));
      if (!(await fallRig(r, r.hi - 1, r.hi, id, "main", true, w.x.caught ? hookIdxAt(exp, w.x.to) : null))) return;
    } else {
      title(
        tt("WHOOPS!"),
        w.x.hooked
          ? tt("Onto the hook at {alt} m", { alt: fmt(mAlt(exp, (tg * HS) / WK + ALT.base)) })
          : tt("Down to {alt} m", { alt: fmt(mAlt(exp, (tg * HS) / WK + ALT.base)) }),
        "bad"
      );
      if (!(await fallRig(r, tg, tg, id, "main", false, w.x.hooked ? hookIdxAt(exp, w.x.to) : null))) return;
    }
  }
  const ups = who.filter(w => !w.x.fall && T.get(w.r) > w.r.hi).sort((a, b) => T.get(b.r) - T.get(a.r));
  const jobs = ups.map((w, k) =>
    wait(k * 700).then(z => z && climbRig(w.r, T.get(w.r), stepMsFor(T.get(w.r) - w.r.hi), id))
  );
  for (const j of [...jobs, ...side]) if (!(await j)) return;
  // a right answer that took them up: a fist in the air (the owner's reference, 2026-12-14: the climbers cheer), each
  // climber who made it, whatever the other did
  if (!o.arrived)
    for (const w of who.filter(w => w.x.ok && w.x.to > w.x.from)) {
      const r = w.r;
      if (r.mode === "climb" && r.L.art && r.L.art.yes && climbPhase(r.cy(), true).f === 5) {
        r.play([
          ["yes", REST_MS],
          ["hang", 1e9]
        ]);
        r.calm();
      } else if (r.mode === "stand") r.cheer = 0.9;
    }
  // (anyone not yet where they belong, such as the partner drawn beside a lone climber, moves there)
  for (const r of FX.rigs) {
    const tg = T.get(r);
    if (ok() && tg != null && r.hi !== tg && r.mode !== "fall" && !(await climbRig(r, tg, HOLD_MS, id))) return;
  }
  if (o.arrived && ok()) {
    const to = idxOf(exp, exp.pitch);
    arrive(o.arrived, exp, to);
    if (o.arrived !== "summit") sfx("camp"); // (a camp is a small achievement of its own)
    if (o.arrived === "summit") A.mate.cheer = 1.8;
    else if (campOf(to)) {
      // (on the ledge at last: both cheer before they put the tent up)
      A.me.cheer = 1.1;
      A.mate.cheer = 1.1;
      if (!(await wait(1200))) return;
      await makeCamp(to);
    }
  }
}
async function runSummit(t) {
  const A = FX.A,
    id = FX.ch.main;
  for (const r of FX.rigs)
    if (r.hi < IDX_TOP || r.mode !== "stand") {
      if (!(await climbRig(r, IDX_TOP, HOLD_MS, id))) return;
    }
  // (the celebration: a golden banner near the top, not a title over the middle, so the summit stays in view; the
  // owner's reference, 2026-12-14)
  banner(
    tt("Level complete!"),
    t.round.prize ? tt("A gift is on its way!") : `${MT(t.exp).name} · ${fmt(mAlt(t.exp, ALT.top))} m`
  );
  confetti(34);
  sfx("summit");
  A.me.cheer = 3.2;
  if (!(await wait(400))) return;
  A.mate.cheer = 3;
}
async function runDemo() {
  // lobby: a rope team climbs the whole cliff on a loop
  dirReset();
  const id = FX.ch.main,
    A = FX.A,
    ok = () => FX.ch.main === id,
    tot = total(DEMO);
  placeTeam(DEMO, 0);
  if (RM.matches) return;
  while (ok()) {
    placeTeam(DEMO, 0);
    FX.cam = null;
    if (!(await wait(1500))) return;
    for (let p = 0; p < tot; p++) {
      const to = idxOf(DEMO, p + 1),
        ms = stepMsFor(to - A.me.hi),
        f = wait(700).then(r => r && climbRig(A.mate, mateIdx(to), ms, id));
      if (!(await climbRig(A.me, to, ms, id))) return;
      if (p === 2 && !(await fallRig(A.me, A.me.hi - 1, A.me.hi, id, "main", true))) return;
      if (to >= IDX_TOP) {
        A.me.cheer = 2;
        pop(A.me, tt("SUMMIT!"));
      }
      if (!(await f)) return;
      if (to >= IDX_TOP) {
        A.mate.cheer = 1.6;
        if (!(await wait(2600))) return;
      } else if (campOf(to)) {
        if (!(await makeCamp(to)) || !(await wait(2200))) return;
      } else if (!(await wait(600))) return;
    }
    if (!(await wait(2500))) return;
  }
}
// (opened or reloaded while the team is at a camp: the camp is already up and they are asleep in it)
function snap(exp, t) {
  dirReset();
  const A = FX.A,
    ix = idxOf(exp, exp.pitch);
  placeTeam(exp, ix);
  A.me.gear = exp.rope;
  if (t.round.phase === "summit") {
    A.me.cheer = 2;
    A.mate.cheer = 2;
  } else if (campOf(ix)) {
    FX.camp = { k: campOf(ix), ix, cy: -ix * HS, tent: TENT_UP, sleep: true };
    FX.night = 1;
    A.me.hidden = A.mate.hidden = true;
  } else for (const [rg, tg] of rigTargets(t)) if (rg && tg !== ix) place(rg, tg); // (each at their own pitch)
  FX.cam = null;
}

export function drawTopo(t) {
  if (!ensureScene()) return;
  if (!t) {
    FX.focus = "me";
    FX.label = null;
    FX.lit = { c1: 1, c2: 1 };
    FX.litAt = {};
    FX.A.me.gear = 3;
    SND.sceneQuiet = true; // (the demo climbs without a sound: see sfx.js)
    if (FX.mode !== "lobby") {
      FX.mode = "lobby";
      FX.exp = DEMO;
      setChars("lumberjack", "woman");
      setWear(LOOK.me, []);
      setWear(LOOK.mate, []);
      FX.cam = null;
      runDemo();
    }
    return;
  }
  const exp = t.exp,
    r = t.round;
  FX.exp = exp;
  setOwn(t);
  if (typeof charOf === "function") {
    const ids = memberIds(t),
      a = charOf(t, ids[0]);
    setChars(a, ids[1] ? charOf(t, ids[1]) : a === "woman" ? "lumberjack" : "woman");
  }
  // (the clothes each climber wears, their own choice: js/ui/wardrobe-panel.js)
  {
    const ids = memberIds(t);
    setWear(LOOK.me, t.members[ids[0]]?.wear);
    setWear(LOOK.mate, ids[1] ? t.members[ids[1]]?.wear : []);
  }
  // (the team's kit: its rope colour and summit flag)
  if (typeof ropeOf === "function") {
    Object.assign(ROPE, ropeOf(t).c);
    FX.flagC = flagOf(t).c;
  }
  FX.stormOn = r.phase === "answer" && r.ev === "storm";
  // (a wall event is heard as the question comes up: thunder far off, rocks rattling down, the wind dropping)
  if (r.phase === "answer" && r.ev && FX.evSeen !== r.id && FX.mode === "game") {
    FX.evSeen = r.id;
    sfx(r.ev);
  }
  // the hooks in the wall, each where it was clipped; a new one drops in with a word from whoever clipped it
  {
    const hs = (exp.hooks || []).map(p => hookIdxAt(exp, p)).filter(i => i != null),
      old = FX.hooks || [],
      fresh = hs.filter(i => !old.includes(i));
    if (fresh.length && FX.mode === "game" && r.phase === "answer" && FX.hooksOf === exp.n) {
      FX.hookNew = fresh[fresh.length - 1];
      FX.hookAt = FX.time;
      if (r.hookBy !== (typeof S !== "undefined" && S.uid)) sfx("clip");
      const who = rigOfId(t, r.hookBy);
      if (who) pop(who, tt("CLIPPED!"));
    }
    FX.hooks = hs;
    FX.hooksOf = exp.n;
  }
  const reached = Math.max(idxOf(exp, exp.pitch), idxOf(exp, exp.anchor));
  for (const [k, ix] of [
    ["c1", IDX_C1],
    ["c2", IDX_C2]
  ]) {
    const on = reached >= ix;
    if (on && !FX.lit[k] && FX.mode === "game") FX.litAt[k] = FX.time + 1.6;
    FX.lit[k] = on;
  }
  FX.focus = r.phase === "summit" ? "summit" : "me";
  const tot = total(exp);
  // (the goal marker stands at this player's own next pitch, while there is one to climb to)
  const mine = posOf(exp, memberIds(t).includes(S.uid) ? S.uid : memberIds(t)[0]);
  FX.label =
    r.phase !== "summit" && mine < tot && mine < capOf(exp)
      ? { i: idxOf(exp, mine + 1), text: `P${stageOf(exp, mine).i + 1}` }
      : null;
  const st = {
    n: exp.n,
    m: exp.m || "",
    pitch: exp.pitch,
    pos: memberIds(t)
      .map(u => posOf(exp, u))
      .join(","),
    res: r.phase === "reveal" ? r.resolvedAt : null,
    phase: r.phase,
    gear: exp.rope
  };
  const prev = FX.state;
  FX.state = st;
  // (the mountain sets the snow line: the wall is repainted when it changes)
  const sn = MT(exp).snow;
  if (FX.snow !== sn) {
    FX.snow = sn;
    FX.chunks.clear();
    FX.chunkGen = (FX.chunkGen || 0) + 1;
    FX.camps = {};
  }
  {
    const M = MAPS.find(M => M.order.includes(exp.m)),
      th = M && THEMES[M.id] ? M.id : null;
    if (FX.theme !== th) {
      FX.theme = th;
      loadTheme(th);
      FX.chunks.clear();
      FX.chunkGen = (FX.chunkGen || 0) + 1;
      FX.camps = {};
      FX.base = null;
      FX.signs = null;
    }
    // (the mountain's own summit painting, if it has one: the wall is repainted under it once it's in, since the
    // ground has changed)
    const sk = summitOf(exp.m);
    if (FX.summit !== sk) {
      FX.summit = sk;
      loadSummit(sk, () => {
        if (FX.summit !== sk) return;
        FX.chunks.clear();
        FX.chunkGen = (FX.chunkGen || 0) + 1;
      });
    }
  }
  if (FX.mode !== "game" || !prev || prev.n !== st.n || prev.m !== st.m) {
    FX.mode = "game";
    SND.sceneQuiet = false;
    FX.litAt = {};
    if (r.phase !== "map") {
      FX.leadWant = leadOf(t);
      applyLead(FX.leadWant);
    }
    snap(exp, t);
    return;
  }
  // (a change of lead goes into the queue, ahead of the sequence that shows it)
  if (r.phase !== "map") {
    const L = leadOf(t);
    if (L && L !== FX.leadWant) {
      FX.leadWant = L;
      enqueue(() => applyLead(L));
    }
  }
  // spent hooks leave the rack at once; a restock waits until the leader has pulled onto the camp ledge
  if (st.gear < prev.gear) FX.A.me.gear = st.gear;
  else if (st.gear > prev.gear)
    wait(2600, null).then(z => {
      if (!z || FX.mode !== "game" || !FX.state || FX.state.n !== st.n || FX.state.gear !== st.gear) return;
      const me = FX.A.me;
      me.gear = st.gear;
      pop(me, tt("GEAR RESTOCKED!"));
      sfx("restock");
    });
  if (st.res && st.res !== prev.res && r.result) {
    const res = r.result;
    enqueue(() => runEvent(exp, res, t));
  } else if (st.pos !== prev.pos)
    enqueue(async id => {
      const T = rigTargets(t);
      for (const rg of [FX.A.me, FX.A.mate]) {
        const tg = T.get(rg);
        if (tg != null && tg !== rg.hi && !(await climbRig(rg, tg, HOLD_MS, id))) return;
      }
    });
  if (st.phase === "summit" && prev.phase !== "summit") enqueue(() => runSummit(t));
  // morning: once the route on is picked, the team packs up camp before the next pitch
  else if (prev.phase === "camp" && st.phase !== "camp") enqueue(() => (FX.camp ? leaveCamp() : true));
}
