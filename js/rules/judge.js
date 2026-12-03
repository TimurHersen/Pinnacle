import { ALT, MOUNTAINS } from "../data/content.js";
import { clone, fmt, memberIds, now } from "../core/base.js";
import {
  MAX_GAP,
  MT,
  ascentScore,
  ascentStars,
  capOf,
  fallTo,
  goalsOf,
  lens,
  mAlt,
  popc,
  posOf,
  total
} from "./route.js";
import { quizById } from "./questions.js";
import { logLine } from "../ui/settings.js";
/* ============================== JUDGING ==============================
   Both climbers lock an answer in secret, and the two are shown together. Each climbs on their own answer: right,
   and they go up a pitch; wrong (or no answer), and they fall, as far as the highest hook below them (a hook stays
   in the wall where it was clipped, and catches either climber), or to the last camp if there is none. A hook
   clipped where they hang keeps them where they are.
   The rope ties the two together: they can be MAX_GAP pitches apart and no more. A climber who would go further
   ahead than that is held back by the rope (a rope jerk: they stay where they are until their partner catches up),
   and one who falls is caught by it MAX_GAP pitches below their partner. */
export function judge(t, ans) {
  const r = t.round,
    right = r.order.indexOf(0),
    picks = {};
  for (const id of memberIds(t)) {
    const c = ans[id]?.choice;
    if (typeof c === "number" && c >= 0 && c < r.order.length) picks[id] = c;
  }
  return { right, picks };
}
export function applyOutcome(t, o) {
  const exp = clone(t.exp),
    r = t.round,
    ids = memberIds(t),
    q = quizById(r.qid),
    cap = capOf(exp),
    before = exp.pitch,
    pl = {};
  for (const id of ids) {
    const from = posOf(exp, id),
      ok = o.picks[id] === o.right,
      x = (pl[id] = { from, to: from, ok, none: o.picks[id] == null });
    if (ok) x.to = Math.min(from + 1, cap);
    else {
      x.fall = true;
      const f = Math.min(from, fallTo(exp, r.ev === "loose" ? from - 2 : from)),
        onHook = (exp.hooks || []).includes(f);
      if (f < Math.min(from, fallTo(exp, from))) x.loose = true;
      if (f === from && onHook) x.caught = true;
      else {
        x.to = f;
        if (onHook && f < from) x.hooked = true;
      }
    }
  }
  // the lucky charm: the first fall of the climb is forgiven (they stay where they were)
  if (exp.charm > 0)
    for (const id of ids) {
      const x = pl[id];
      if (x.fall && x.to < x.from && exp.charm > 0) {
        x.to = x.from;
        x.caught = true;
        x.charm = true;
        exp.charm--;
      }
    }
  // the rope: the one who would get too far ahead is held where they were; one who falls too far is caught by it
  if (ids.length > 1)
    for (const [hi, lo] of [
      [ids[0], ids[1]],
      [ids[1], ids[0]]
    ]) {
      const H = pl[hi],
        L = pl[lo];
      if (H.to - L.to > MAX_GAP && H.to > H.from) {
        H.to = H.from;
        H.held = true;
      }
      if (H.to - L.to > MAX_GAP) {
        L.to = H.to - MAX_GAP;
        L.roped = true;
      }
    }
  exp.pitch = Math.min(...ids.map(id => pl[id].to));
  exp.up = {};
  for (const id of ids) exp.up[id] = pl[id].to - exp.pitch;
  // reaching a camp or the top (both of them): a camp also becomes the anchor, so no fall ever drops them below it
  let arrived = null;
  if (exp.pitch > before) {
    const L = lens(exp);
    arrived =
      exp.pitch === L[0]
        ? "Camp I"
        : L[1] && exp.pitch === L[0] + L[1]
          ? "Camp II"
          : exp.choice[1] && exp.pitch >= total(exp)
            ? "summit"
            : null;
    if (arrived) exp.anchor = exp.pitch;
  }
  const all = ids.map(id => pl[id]),
    n = f => all.filter(f).length,
    jerk = n(x => x.held) > 0;
  const stats = clone(t.stats || {});
  stats.rounds = (stats.rounds || 0) + 1;
  stats.jerks = (stats.jerks || 0) + n(x => x.held);
  if (ids.length > 1 && all.every(x => x.ok)) stats.synced = (stats.synced || 0) + 1;
  stats.falls = (stats.falls || 0) + n(x => x.fall && !x.caught);
  // this expedition's own tally, for the end of the climb
  const run = (exp.run = { ...(exp.run || {}) });
  run.q = (run.q || 0) + ids.length;
  run.right = (run.right || 0) + n(x => x.ok);
  run.jerks = (run.jerks || 0) + n(x => x.held);
  if (ids.length > 1 && all.every(x => x.ok)) run.synced = (run.synced || 0) + 1;
  run.slips = (run.slips || 0) + n(x => x.caught && !x.charm);
  run.falls = (run.falls || 0) + n(x => x.fall && !x.caught);
  // the summit: the ascent is timed and scored, and goes down as the team's best if it is
  if (arrived === "summit") {
    if (exp.t0) run.ms = Math.max(0, now() - exp.t0);
    run.pts = ascentScore(run);
    run.hu = run.hu || 0;
    run.g = goalsOf(run);
    stats.summits = (stats.summits || 0) + 1;
    if (exp.daily) {
      const dd = (stats.daily = clone(stats.daily || {}));
      dd[exp.daily] = { ms: run.ms || 0, g: run.g, right: run.right || 0, q: run.q || 0 };
      for (const k of Object.keys(dd).sort().slice(0, -14)) delete dd[k];
    } else {
      if (!stats.best || run.pts > stats.best.pts) {
        run.best = !!stats.best;
        stats.best = {
          pts: run.pts,
          right: run.right || 0,
          q: run.q || 0,
          falls: run.falls || 0,
          jerks: run.jerks || 0,
          ms: run.ms || 0,
          n: exp.n,
          m: exp.m
        };
      }
      // (and on the mountain's own record, which the map shows)
      const pk = (stats.peaks = clone(stats.peaks || {})),
        mine = pk[exp.m] || { n: 0, pts: 0 },
        was = mine.g != null ? mine.g : mine.n ? [0, 1, 3, 7][ascentStars({ pts: mine.pts || 0 })] : 0;
      pk[exp.m] = { n: mine.n + 1, pts: Math.max(mine.pts, run.pts), g: was | run.g };
      const ms = Math.min(mine.ms || Infinity, run.ms || Infinity);
      if (ms < Infinity) pk[exp.m].ms = ms;
      run.newStars = popc(was | run.g) - popc(was);
      // (the first time a map's own summit is climbed, the map is collected and the next one opens)
      const M = MT(exp);
      if (M.final && !mine.n) run.mapDone = M.map;
      // (and the team moves along the map's trail to it, unless it was a mountain behind them, climbed again)
      const tr = (stats.trail = clone(stats.trail || {})),
        at = MOUNTAINS[tr["m" + M.map]];
      if (!at || M.step >= at.step) tr["m" + M.map] = exp.m;
    }
  }
  const word = x =>
    x.charm
      ? "was saved by the lucky charm"
      : x.held
        ? "held by the rope"
        : x.loose && !x.roped
          ? "fell when the loose rock gave way"
          : x.ok
            ? x.to > x.from
              ? "climbed"
              : "waited at the ledge"
            : x.caught
              ? "slipped onto the hook"
              : x.hooked
                ? "fell to the hook"
                : x.roped
                  ? "fell onto the rope"
                  : x.to < x.from
                    ? "fell"
                    : "came off";
  const headline = ids.map(id => `${t.members[id]?.name || "Climber"} ${word(pl[id])}`).join(", ") + ".";
  const log = (t.log || []).slice(-39);
  // (with each climber's name and what they did, so each phone can tell it in its own language)
  log.push({
    at: Date.now(),
    text: `${q.cat}: ${headline}`,
    k: "@round",
    cat: q.cat,
    parts: ids.map(id => [t.members[id]?.name || "Climber", word(pl[id])])
  });
  if (arrived)
    log.push(
      arrived === "summit"
        ? logLine("Stood on top of {m}, {alt} m!", { m: MT(exp).name, alt: fmt(mAlt(exp, ALT.top)) })
        : logLine("Reached {camp}.", { camp: arrived })
    );
  return {
    ...t,
    exp,
    stats,
    log,
    round: {
      ...r,
      phase: "reveal",
      result: { right: o.right, picks: o.picks, pl, jerk, headline, arrived, from: before, to: exp.pitch },
      resolvedAt: now()
    }
  };
}
