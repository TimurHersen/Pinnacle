/* ============================== ROUTE MATH ============================== */
/* each stage's pitches (their question tiers) on this mountain: the route's own, shortened on the first maps, so a
   new team reaches a summit quickly (len: the share kept; the pitches kept are spread out and include the last) */
function trimTiers(T, len) {
  if (!len || len >= 1) return T;
  const n = Math.max(2, Math.round(T.length * len));
  return Array.from({ length: n }, (_, i) => T[Math.round((i * (T.length - 1)) / (n - 1))]);
}
function stageTiers(exp, s, choice) {
  const len = exp.daily ? DAILY.len : MT(exp).len,
    c = choice ?? (s ? exp.choice[s - 1] : null);
  if (s === 0) return trimTiers(SEG0_TIERS, len);
  return c ? trimTiers(FORKS[s - 1][c].tiers, len) : null;
}
function lens(exp) {
  return [
    stageTiers(exp, 0).length,
    exp.choice[0] ? stageTiers(exp, 1).length : null,
    exp.choice[1] ? stageTiers(exp, 2).length : null
  ];
}
function total(exp) {
  const L = lens(exp);
  return L[0] + (L[1] || 0) + (L[2] || 0);
}
function campStops(exp) {
  const L = lens(exp);
  const s = [L[0]];
  if (L[1]) s.push(L[0] + L[1]);
  if (L[1] && L[2]) s.push(L[0] + L[1] + L[2]);
  return s;
}
// the mountain an expedition is on (Kebne Wall until one is picked)
const MT = e => MOUNTAINS[e && e.m] || MOUNTAINS.moss;
/* the maps' progress. The team travels each map's trail: it stands at the last mountain it climbed there (trail, or
   for teams from before it was kept, the furthest one climbed), and the next step's mountains are where it can go:
   one, or a fork of two. A map is done once its summit is climbed; then the next map opens, and every mountain on a
   done map can be climbed again. */
const climbed = (t, id) => !!(t.stats?.peaks || {})[id];
// a mountain's star rating: the best ascent of it (0 if never climbed), and a row of three stars to show it
// (the goals a mountain's ascents have met between them: each one, once won, stays won)
const starsOf = (t, id) => {
  const r = (t.stats?.peaks || {})[id];
  return !r ? 0 : r.g != null ? popc(r.g) : ascentStars({ pts: r.pts || 0 });
};
const goalsWon = (t, id) => {
  const r = (t.stats?.peaks || {})[id];
  return !r ? 0 : r.g != null ? r.g : [0, 1, 3, 7][ascentStars({ pts: r.pts || 0 })];
};
const starRow = n =>
  `<span class="srow" role="img" aria-label="${tt("{n} of 3 stars", { n })}">${[0, 1, 2].map(i => (i < n ? ICON.star : ICON.starOff)).join("")}</span>`;
const mapDone = (t, mi) => MAPS[mi].steps[MAPS[mi].steps.length - 1].some(id => climbed(t, id));
// (a map opens once the one before is done; one a team was already on before the maps changed stays open)
const mapOpen = (t, mi) => mi === 0 || mapDone(t, mi - 1) || MAPS[mi].steps.flat().some(k => climbed(t, k));
function posOn(t, mi) {
  const tr = (t.stats?.trail || {})["m" + mi];
  if (MOUNTAINS[tr] && MOUNTAINS[tr].map === mi && climbed(t, tr)) return tr;
  let best = null;
  for (const step of MAPS[mi].steps) for (const k of step) if (climbed(t, k)) best = k;
  return best;
}
function nextOn(t, mi) {
  const p = posOn(t, mi);
  return p ? MAPS[mi].steps[MOUNTAINS[p].step + 1] || [] : MAPS[mi].steps[0];
}
function isOpen(t, id) {
  const m = MOUNTAINS[id];
  if (!m || !mapOpen(t, m.map)) return false;
  if (mapDone(t, m.map)) return true;
  return nextOn(t, m.map).includes(id);
}
// the map the team is on now: the furthest one open
const currentMap = t => {
  let mi = 0;
  while (mi < MAPS.length - 1 && mapOpen(t, mi + 1)) mi++;
  return mi;
};
// a height on the drawn wall, as that mountain's own height in metres (the wall is drawn the same for all three)
const mAlt = (e, a) => {
  const m = MT(e).alt;
  return Math.round((m.base + ((a - ALT.base) * (m.top - m.base)) / (ALT.top - ALT.base)) / 10) * 10;
};
function altOf(exp, p) {
  return mAlt(exp, geoAlt(exp, p));
}
function geoAlt(exp, p) {
  const L = lens(exp);
  if (p <= L[0]) return ALT.base + ((ALT.c1 - ALT.base) * p) / L[0];
  if (L[1] && p <= L[0] + L[1]) return ALT.c1 + ((ALT.c2 - ALT.c1) * (p - L[0])) / L[1];
  if (L[2]) return ALT.c2 + ((ALT.top - ALT.c2) * (p - L[0] - L[1])) / L[2];
  return ALT.c2;
}
function needsChoice(exp) {
  const L = lens(exp);
  if (exp.pitch === L[0] && !exp.choice[0]) return 0;
  if (L[1] && exp.pitch === L[0] + L[1] && !exp.choice[1]) return 1;
  return -1;
}
// where a pitch sits: its stage (0 up to Camp I, 1 up to Camp II, 2 up to the summit), its place in it and the
// stage's length
function stageOf(exp, p) {
  const L = lens(exp);
  if (p < L[0] || !L[1]) return { s: 0, i: p, n: L[0] };
  if (p < L[0] + L[1] || !L[2]) return { s: 1, i: p - L[0], n: L[1] };
  return { s: 2, i: p - L[0] - L[1], n: L[2] };
}
const STAGE_TO = ["Camp I", "Camp II", "the summit"];
function nextStop(exp) {
  const L = lens(exp);
  if (exp.pitch < L[0]) return L[0];
  if (L[1] && exp.pitch < L[0] + L[1]) return L[0] + L[1];
  return total(exp);
}
/* Each climber has their own place on the route. exp.pitch is the pitch both have reached (the lower climber's);
   exp.up says how many pitches above it each one is. The rope lets them get MAX_GAP pitches apart and no more, and
   nobody climbs past a camp (or the top) until both are there. */
const MAX_GAP = 2; // (was 3 until 2026-11-29: the owner wants the two kept closer together)
const capOf = exp => (needsChoice(exp) >= 0 ? exp.pitch : Math.max(exp.pitch, nextStop(exp)));
const posOf = (exp, id) => Math.min(exp.pitch + Math.min(MAX_GAP, Math.max(0, (exp.up || {})[id] | 0)), capOf(exp));
// an expedition: the pitch reached, the last camp (anchor: no fall goes below it), the hooks clipped into the wall
// (hooks: the pitch each one is at) and the team's gear (rope = hooks left to clip)
// where a fall from pitch `from` stops: the highest hook at or below it, or the last camp (base camp at the start)
const fallTo = (exp, from) => Math.max(exp.anchor || 0, ...(exp.hooks || []).filter(h => h <= from));
function newExp(n, prev) {
  return {
    v: 2,
    n,
    m: null,
    choice: [null, null],
    pitch: 0,
    anchor: 0,
    hooks: [],
    rope: 3,
    chalk: 1,
    scout: 1,
    anchors: 1,
    used: prev ? prev.used.slice(-80) : []
  };
}
// an ascent's score out of 100: the share of questions answered right, less a little for every fall and rope jerk
const ascentScore = run =>
  Math.max(
    0,
    Math.round((100 * (run.right || 0)) / Math.max(1, run.q || 0)) - 5 * (run.falls || 0) - 2 * (run.jerks || 0)
  );
/* an ascent's three goals, a star each: reach the top (1), no falls (2), no hooks used (4); an ascent from before the
   goals is rated by its score */
const GOALS = [
  { b: 1, name: tt("Reach the top") },
  { b: 2, name: tt("No falls") },
  { b: 4, name: tt("No hooks used") }
];
const goalsOf = run => 1 | (run.falls > 0 ? 0 : 2) | (run.hu > 0 ? 0 : 4);
const popc = g => (g & 1) + ((g >> 1) & 1) + ((g >> 2) & 1);
const ascentStars = run => {
  if (run.g != null) return popc(run.g);
  if (run.hu != null) return popc(goalsOf(run));
  const p = run.pts ?? ascentScore(run);
  return p >= 85 ? 3 : p >= 60 ? 2 : 1;
};
const fmtDur = ms => {
  const s = Math.round(ms / 1000),
    H = tt("h"),
    M = tt("min"),
    X = tt("s");
  return s >= 3600
    ? `${Math.floor(s / 3600)} ${H} ${Math.round((s % 3600) / 60)} ${M}`
    : s >= 60
      ? `${Math.floor(s / 60)} ${M} ${s % 60} ${X}`
      : `${s} ${X}`;
};
