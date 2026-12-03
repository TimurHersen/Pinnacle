import { tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { S, memberIds, toast } from "../core/base.js";
import { popc } from "./route.js";
import { quizById } from "./questions.js";
import { profSave, profStars, profile } from "./profile.js";
import { badgesSeen } from "./badges.js";
import { buzz, sfx } from "../audio/sfx.js";
/* ---------- points and ranks ----------
   Points come from two places. Each question answered right is worth 5 + 5 a tier (10 at the foot of the wall, 25 on
   the summit push), and 5 more when both climbers got it; these are kept per expedition (pts[team:n] = {r, v}: the
   last round counted and the tally), so two devices merge by taking the larger tally. The rest follows from what the
   profile already holds, so it can never be counted twice: a summit is worth 100 and 50 more for each map further
   on, a star 40, a map collected 250, a daily climb finished 75. The total sets the rank. */
export const RANKS = [
  [0, tt("Hiker")],
  [250, tt("Scrambler")],
  [750, tt("Trailblazer")],
  [1500, tt("Climber")],
  [3000, tt("Mountaineer")],
  [5000, tt("Alpinist")],
  [8000, tt("Summiteer")],
  [12000, tt("Legend of the Peaks")]
];
export const summitPts = m => 100 + 50 * ((MOUNTAINS[m] || {}).map || 0);
export function roundPts(t, id, o) {
  const x = (o.pl || {})[id];
  if (!x || !x.ok) return 0;
  const q = quizById(t.round.qid),
    tier = (q && q.tier) || 2,
    ids = memberIds(t);
  return 5 + 5 * tier + (ids.length > 1 && ids.every(i => (o.pl[i] || {}).ok) ? 5 : 0);
}
export function profPoints(p) {
  const fromRounds = Object.values(p.pts).reduce((a, v) => a + ((v && v.v) || 0), 0);
  const summits = Object.entries(p.runs).reduce(
    (a, [k, r]) => a + (r.m && MOUNTAINS[r.m] && !String(p.seen[k] || "").startsWith("@") ? summitPts(r.m) : 0),
    0
  );
  return fromRounds + summits + 40 * profStars(p) + 250 * Object.keys(p.maps).length + 75 * Object.keys(p.daily).length;
}
export function rankOf(pts) {
  let i = 0;
  while (i + 1 < RANKS.length && pts >= RANKS[i + 1][0]) i++;
  const [lo, name] = RANKS[i],
    next = RANKS[i + 1];
  return {
    i,
    name,
    lo,
    next: next ? next[0] : null,
    nextName: next ? next[1] : null,
    k: next ? (pts - lo) / (next[0] - lo) : 1
  };
}
// days on which this climber answered a question, for the streak: consecutive days up to today (or yesterday)
const dayKey = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10);
export function profStreak(p) {
  let n = 0,
    d = Date.now();
  if (!p.days[dayKey(d)]) d -= 864e5;
  while (p.days[dayKey(d)]) {
    n++;
    d -= 864e5;
  }
  return n;
}
// the next map to work on and how many of its stars are won: what the title shows under Continue
export function profWhere(p) {
  let mi = 0;
  while (mi < MAPS.length - 1 && p.maps[mi]) mi++;
  const M = MAPS[mi],
    ks = M.steps.flat(),
    st = ks.reduce((a, k) => a + popc((p.peaks[k] || {}).g || 0), 0);
  return { mi, name: M.name, stars: st, of: ks.length * 3, all: Object.keys(p.maps).length >= MAPS.length };
}
// a round's points into the profile, once; a new rank is announced
export function pointsSeen(t) {
  const r = t.round,
    e = t.exp,
    o = r.result;
  if (r.phase !== "reveal" || !o || !o.pl || !o.pl[S.uid] || !e || !e.m) return;
  const key = `${t.code || S.code}:${e.n}`,
    p = profile(),
    was = p.pts[key] || { r: 0, v: 0 };
  if (r.id <= was.r) return;
  const before = profPoints(p),
    gain = roundPts(t, S.uid, o);
  p.pts[key] = { r: r.id, v: was.v + gain };
  p.days[dayKey()] = 1;
  for (const k of Object.keys(p.days).sort().slice(0, -120)) delete p.days[k];
  profSave(p);
  badgesSeen(p);
  const a = rankOf(before),
    b = rankOf(profPoints(p));
  if (b.i > a.i)
    setTimeout(() => {
      toast(tt("New rank: {rank}!", { rank: b.name }));
      sfx("fanfare");
      if (typeof buzz === "function") buzz("arrive");
    }, 2600);
}
