import { tt } from "../core/i18n.js";
import { FORKS, MAPS, MOUNTAINS } from "../data/content.js";
import { genQuiz } from "./quiz-gen.js";
import { LEAD_MS, S, fb, fmt, memberIds, now, toast } from "../core/base.js";
import { newPrize } from "./wardrobe.js";
import { PRIZES_ON } from "../data/wardrobe.js";
import { MT, fixTeam, needsChoice, newExp, posOf, total } from "./route.js";
import { isOpen, mapDone } from "./progress.js";
import {
  DAILY,
  EVENTS,
  GEN_SHARE,
  dailyMtn,
  dailyQuiz,
  dayOf,
  pickQuiz,
  quizById,
  rollEvent,
  shuffled4,
  themeOf,
  tierAt
} from "./questions.js";
import { applyOutcome, judge } from "./judge.js";
import { campState, drawDone, newDraw } from "./camp.js";
import { logLine } from "../ui/settings.js";
import { TV } from "../ui/lobby.js";
import { profile } from "./profile.js";
import { sfx } from "../audio/sfx.js";
/* ============================== ACTIONS ============================== */
// how long after the summit is reached the bird sets off with the prize (ms): after both have stepped up and the
// "top of the world" banner (about 2.7 s) has gone,
// so the bird is the next thing that happens rather than one more thing at once
export const PRIZE_AFTER = 9000;
export async function guarded(fn) {
  if (S.acting) return;
  S.acting = true;
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { val, etag } = await fb.getTagged("teams/" + S.code);
      const t = fixTeam(val);
      if (!t) return;
      const next = await fn(t);
      if (!next) return;
      if (await fb.put("teams/" + S.code, next, etag)) return;
    }
  } catch (e) {
    console.error(e);
    // (the big screen isn't a climber: the rules don't let it write, and the climbers' own devices make the move)
    if (!TV()) toast(tt("Couldn't save that move. Check your connection and try again."));
  } finally {
    S.acting = false;
  }
}
// the next pitch: its question is drawn, and after a short count (so both are ready) its clock starts. At the top of
// a stage the team makes camp and picks the route on; at the top of the last one they're on the summit.
export function startPitch(t) {
  const ids = memberIds(t),
    id = (t.round?.id || 0) + 1,
    exp = t.exp,
    nc = needsChoice(exp);
  if (nc >= 0) return { ...t, round: { id, phase: "camp", stage: nc, votes: {} } };
  // (the summit's prize is drawn here, once, and the claw machine comes down after the cheering: js/rules/wardrobe.js)
  if (exp.pitch >= total(exp))
    return { ...t, round: { id, phase: "summit", ...(PRIZES_ON ? { prize: newPrize(t, now() + PRIZE_AFTER) } : {}) } };
  const tier = tierAt(exp, exp.pitch);
  let q;
  if (exp.daily) {
    const k = (exp.dq || {})[tier] || 0;
    exp.dq = { ...(exp.dq || {}), [tier]: k + 1 };
    q = dailyQuiz(exp.daily, tier, k);
  } else {
    const gq = Math.random() < GEN_SHARE ? genQuiz(tier) : null;
    q = gq ? { ...gq, id: gq.id + ":" + tier } : pickQuiz(tier, exp.used, themeOf(exp));
  }
  exp.used = [...exp.used, q.id].slice(-100);
  if (!exp.t0) exp.t0 = now();
  const ev = rollEvent(exp),
    dur = secsFor(t);
  return {
    ...t,
    exp,
    round: {
      id,
      phase: "answer",
      qid: q.id,
      leader: ids[id % ids.length],
      order: shuffled4(q.o.length),
      startedAt: now() + LEAD_MS,
      dur: ev === "storm" ? Math.max(12, Math.round(dur * EVENTS.storm.cut)) : dur,
      ...(ev ? { ev } : {}),
      ...(ev === "calm" ? { scout: true, free: true } : {})
    }
  };
}
// a question's time: the mountain's, half as long again when the team has chosen the relaxed timer (t.opts.slow, set
// from the team menu: the clock is the team's, so both climbers have the same)
export const RELAXED = 1.5;
export const secsFor = t => window.TEST?.secs() || Math.round(MT(t.exp).secs * (t.opts && t.opts.slow ? RELAXED : 1));
export function advance(withAnchor) {
  const rid = S.team.round.id;
  guarded(t => {
    if (t.round.id !== rid) return null;
    return startPitch(t);
  });
}
// a hook: either climber can clip one while the question is open, into the wall where they hang. It stays there for
// the rest of the climb: a fall (theirs or their partner's) from there or above stops at it
export const canHook = (exp, id) => {
  const p = posOf(exp, id);
  return exp.rope > 0 && p > (exp.anchor || 0) && !(exp.hooks || []).includes(p);
};
export function useHook() {
  const rid = S.team.round.id;
  guarded(t => {
    const r = t.round;
    if (r.id !== rid || r.phase !== "answer" || !t.members[S.uid] || !canHook(t.exp, S.uid)) return null;
    const at = posOf(t.exp, S.uid);
    t.exp.rope--;
    t.exp.hooks = [...t.exp.hooks, at].sort((a, b) => a - b);
    t.exp.run = { ...(t.exp.run || {}), hu: ((t.exp.run || {}).hu || 0) + 1 };
    return { ...t, round: { ...r, hook: true, hookBy: S.uid, hookAt: at } };
  });
}
// (a team saved while the game still asked about the hook before each question goes straight on to the question)
export function climbOn() {
  const rid = S.team.round.id;
  guarded(t => {
    if (t.round.id !== rid || t.round.phase !== "pre") return null;
    return {
      ...t,
      round: {
        ...t.round,
        phase: "answer",
        order: shuffled4((quizById(t.round.qid)?.o || [0, 0, 0, 0]).length),
        startedAt: now() + LEAD_MS,
        dur: secsFor(t)
      }
    };
  });
}
// chalk: two wrong options crumble away, for both climbers
export function useChalk() {
  const rid = S.team.round.id;
  guarded(t => {
    const r = t.round;
    if (r.id !== rid || r.phase !== "answer" || r.cut || t.exp.chalk <= 0 || r.order.length < 4) return null;
    const wrong = [0, 1, 2, 3]
      .filter(i => r.order[i] !== 0)
      .sort(() => Math.random() - 0.5)
      .slice(0, 2);
    t.exp.chalk--;
    return { ...t, round: { ...r, cut: wrong } };
  });
}
// the route scout: a hint for the question, shown to both
export function useScout() {
  const rid = S.team.round.id;
  guarded(t => {
    const r = t.round;
    if (r.id !== rid || r.phase !== "answer" || r.scout || t.exp.scout <= 0) return null;
    t.exp.scout--;
    return { ...t, round: { ...r, scout: true } };
  });
}
// at camp: everything is restocked and the team picks one extra piece of gear: both tap a piece, and two different
// pieces are drawn between by chance (js/rules/camp.js); then the next stage, on the one route up from that camp,
// starts straight away
export const BONUS = {
  hook: { name: tt("Extra hook"), en: "extra hook", desc: tt("One more hook for the next stage.") },
  chalk: { name: tt("Extra chalk"), en: "extra chalk", desc: tt("Wipe out two wrong answers once more.") },
  scout: { name: tt("Extra hint"), en: "extra hint", desc: tt("A second hint.") }
};
// the camp's gear given out and the next stage begun (k a BONUS key, or "skip" for nothing extra)
function applyCamp(t, k) {
  const s = t.round.stage ?? needsChoice(t.exp),
    route = "A";
  if (t.round.phase !== "camp" || !(BONUS[k] || k === "skip") || !FORKS[s]?.[route]?.tiers) return null;
  Object.assign(t.exp, { rope: MT(t.exp).hooks, chalk: 1, scout: 1, anchors: 1 });
  if (k === "hook") t.exp.rope++;
  else if (BONUS[k]) t.exp[k]++;
  t.exp.choice[s] = route;
  t.log = t.log.slice(-39);
  t.log.push(
    BONUS[k]
      ? logLine("Rested at {camp}. Gear restocked, plus {gear}.", { camp: FORKS[s].camp, gear: BONUS[k].en })
      : logLine("Rested at {camp}. Gear restocked.", { camp: FORKS[s].camp })
  );
  return startPitch(t);
}
export function campPick(k) {
  const rid = S.team.round.id;
  guarded(t => (t.round.id === rid ? applyCamp(t, k) : null));
}
// this climber's piece at camp (when it was tapped counts for the partner's wait)
export async function campChoose(k) {
  if (TV() || !BONUS[k]) return;
  try {
    await fb.patch(`teams/${S.code}/round/votes/${S.uid}`, { bonus: k, at: now() });
  } catch (e) {
    toast(tt("Couldn't save your vote."));
  }
}
// once the picks say so: the piece given out, or a draw between two different ones begun (whoever's device gets there
// first writes it; the other finds it done)
export function campSettle() {
  const rid = S.team.round.id;
  guarded(t => {
    if (t.round.id !== rid || t.round.phase !== "camp") return null;
    const st = campState(t, now());
    if (st.kind === "pick") return applyCamp(t, st.k);
    if (st.kind === "differ") return { ...t, round: { ...t.round, draw: newDraw(st.o, now()) } };
    return null;
  });
}
// the draw over: its winner given out
export function campFinish() {
  const rid = S.team.round.id;
  guarded(t => {
    const d = t.round.draw;
    if (t.round.id !== rid || !d || !drawDone(d, now())) return null;
    return applyCamp(t, d.o[d.w]);
  });
}
// a camp vote is the bonus gear
export async function campVote(part, val) {
  if (TV()) return;
  try {
    await fb.patch(`teams/${S.code}/round/votes/${S.uid}`, { [part]: val });
  } catch (e) {
    toast(tt("Couldn't save your vote."));
  }
}
// on the map: each climber taps a mountain (their pick shows to both); the leader of the first pitch sets off, or
// either of them once both picked the same one. Setting off fits the team out for it and starts the first pitch
export function pickMountain(id) {
  if (!MOUNTAINS[id] || !S.team || !isOpen(S.team, id)) return;
  sfx("pop");
  campVote("mtn", id);
}
export function mapPick(t) {
  const v = t.round.votes || {},
    ids = memberIds(t),
    mine = v[S.uid]?.mtn,
    all = ids.map(i => v[i]?.mtn);
  return mine || (all.length && all.every(x => x && x === all[0]) ? all[0] : null);
}
export function chooseMountain(id) {
  const rid = S.team.round.id;
  guarded(t => {
    if (t.round.id !== rid || t.round.phase !== "map" || !MOUNTAINS[id] || !isOpen(t, id)) return null;
    const m = MOUNTAINS[id];
    t.exp.m = id;
    t.exp.rope = m.hooks;
    if (t.look?.charm && charmOK(t)) t.exp.charm = 1;
    t.log = t.log.slice(-39);
    t.log.push(
      logLine("Set off for {m} ({label}), {alt} m.", { m: m.name, label: m.labelEn.toLowerCase(), alt: fmt(m.alt.top) })
    );
    return startPitch(t);
  });
}
// the daily climb, set off from the map like a mountain (once a day per team)
export function chooseDaily() {
  const rid = S.team.round.id,
    day = dayOf();
  guarded(t => {
    if (t.round.id !== rid || t.round.phase !== "map" || (t.stats?.daily || {})[day]) return null;
    const id = dailyMtn(day),
      m = MOUNTAINS[id];
    Object.assign(t.exp, { m: id, daily: day, choice: DAILY.route.slice(), rope: m.hooks });
    t.log = t.log.slice(-39);
    t.log.push(logLine("Set off on the daily climb: {m}.", { m: m.name }));
    return startPitch(t);
  });
}
// (the lucky charm: once the team (or the climber) has collected three maps; it forgives one fall a climb)
export const CHARM_MAPS = 3;
export function charmOK(t) {
  return mapsGot(t) >= CHARM_MAPS;
}
export function mapsGot(t) {
  const mine = typeof profile === "function" ? Object.keys(profile().maps).length : 0;
  return Math.max(mine, MAPS.filter((M, i) => mapDone(t, i)).length);
}
export function newExpedition() {
  const rid = S.team.round.id;
  guarded(t => {
    if (t.round.id !== rid) return null;
    t.exp = newExp((t.exp?.n || 1) + 1, t.exp);
    t.log = t.log.slice(-39);
    t.log.push({ at: Date.now(), text: `Expedition ${t.exp.n} begins at base camp.` });
    return { ...t, round: { id: rid + 1, phase: "map", votes: {} } };
  });
}
export async function submit(payload) {
  const r = S.team.round;
  if (r.phase !== "answer") return;
  try {
    await fb.put(`answers/${S.code}/${r.id}/${S.uid}`, { roundId: r.id, uid: S.uid, at: Date.now(), ...payload });
  } catch (e) {
    toast(tt("Couldn't send your answer. Check your connection."));
  }
}
export async function tryResolve() {
  if (S.resolving || !S.team) return;
  const rid = S.team.round.id;
  S.resolving = true;
  try {
    const { val, etag } = await fb.getTagged("teams/" + S.code);
    const t = fixTeam(val);
    if (!t || t.round.id !== rid || t.round.phase !== "answer") return;
    const ans = (await fb.get(`answers/${S.code}/${rid}`)) || {};
    const ok = await fb.put("teams/" + S.code, applyOutcome(t, judge(t, ans)), etag);
    // (rounds without a question, at camp or on the map, keep radio messages too, so the ten rounds below the last
    // two are cleared in one go)
    if (ok) {
      const old = {};
      for (let i = rid - 12; i <= rid - 3; i++) if (i >= 0) old[i] = null;
      if (Object.keys(old).length) fb.patch(`answers/${S.code}`, old).catch(() => {});
    }
  } catch (e) {
    console.error(e);
  } finally {
    S.resolving = false;
  }
}
