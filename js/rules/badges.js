import { tt } from "../core/i18n.js";
import { MAPS } from "../data/content.js";
import { S, esc, toast } from "../core/base.js";
import { MT, popc } from "./route.js";
import { TV } from "../ui/lobby.js";
import { ICON } from "../ui/icons.js";
import { profSave, profSummits, profile } from "./profile.js";
import { RANKS, pointsSeen, profPoints } from "./points.js";
import { lbSubmit } from "../net/leaderboards.js";
import { sfx } from "../audio/sfx.js";
/* ---------- badges ----------
   Earned from what the profile holds, so nothing new has to be counted; once earned a badge is kept in p.ach
   ({id: when}) even if what earned it is later pruned (the days of a streak). A profile's first check files the
   badges it already deserves quietly; after that each new one is announced. */
const BADGES = [
  {
    id: "summit1",
    icon: "flag",
    name: tt("First summit"),
    desc: tt("Reach the top of a mountain"),
    ok: (p, N) => N.summits >= 1
  },
  {
    id: "clean",
    icon: "heart",
    name: tt("Clean climb"),
    desc: tt("Summit with no falls"),
    ok: (p, N, R) => R.some(r => r.g & 2)
  },
  {
    id: "free",
    icon: "anchor",
    name: tt("Free climb"),
    desc: tt("Summit with no hooks used"),
    ok: (p, N, R) => R.some(r => r.g & 4)
  },
  {
    id: "stars3",
    icon: "star",
    name: tt("Three stars"),
    desc: tt("Win all three stars on a mountain"),
    ok: p => Object.values(p.peaks).some(v => popc(v.g || 0) === 3)
  },
  {
    id: "sharp",
    icon: "up",
    name: tt("Sharp minds"),
    desc: tt("Summit with 90% right (10+ questions)"),
    ok: (p, N, R) => R.some(r => r.q >= 10 && r.right >= 0.9 * r.q)
  },
  {
    id: "flawless",
    icon: "up",
    name: tt("Flawless"),
    desc: tt("Summit without a wrong answer (8+ questions)"),
    ok: (p, N, R) => R.some(r => r.q >= 8 && r.right >= r.q)
  },
  {
    id: "swift",
    icon: "rope",
    name: tt("Swift ascent"),
    desc: tt("Summit in under 10 minutes"),
    ok: (p, N, R) => R.some(r => r.ms > 0 && r.ms < 6e5)
  },
  {
    id: "summit10",
    icon: "flag",
    name: tt("Peak bagger"),
    desc: tt("Reach 10 summits"),
    ok: (p, N) => N.summits >= 10
  },
  { id: "map1", icon: "mtn", name: tt("Cartographer"), desc: tt("Collect a map"), ok: (p, N) => N.maps >= 1 },
  {
    id: "mapstars",
    icon: "star",
    name: tt("Star chart"),
    desc: tt("Every star on one map"),
    ok: p => MAPS.some(M => M.steps.flat().every(k => popc((p.peaks[k] || {}).g || 0) === 3))
  },
  {
    id: "mapall",
    icon: "mtn",
    name: tt("Every map"),
    desc: tt("Collect all the maps"),
    ok: (p, N) => N.maps >= MAPS.length
  },
  {
    id: "daily1",
    icon: "tent",
    name: tt("Daily climber"),
    desc: tt("Finish a daily climb"),
    ok: (p, N) => N.daily >= 1
  },
  { id: "daily7", icon: "tent", name: tt("Regular"), desc: tt("Finish 7 daily climbs"), ok: (p, N) => N.daily >= 7 },
  { id: "streak3", icon: "rope", name: tt("On a roll"), desc: tt("Play 3 days running"), ok: p => bestStreak(p) >= 3 },
  {
    id: "streak7",
    icon: "rope",
    name: tt("Week on the rope"),
    desc: tt("Play 7 days running"),
    ok: p => bestStreak(p) >= 7
  },
  {
    id: "streak30",
    icon: "rope",
    name: tt("Mountain life"),
    desc: tt("Play 30 days running"),
    ok: p => bestStreak(p) >= 30
  },
  {
    id: "right100",
    icon: "heart",
    name: tt("Know-it-all"),
    desc: tt("100 right answers on summited climbs"),
    ok: (p, N) => N.rightN >= 100
  },
  {
    id: "right500",
    icon: "heart",
    name: tt("Walking atlas"),
    desc: tt("500 right answers on summited climbs"),
    ok: (p, N) => N.rightN >= 500
  },
  {
    id: "alpinist",
    icon: "up",
    name: tt("Alpinist"),
    desc: tt("Reach the rank of Alpinist"),
    ok: p => profPoints(p) >= 5000
  },
  {
    id: "legend",
    icon: "star",
    name: tt("Legend"),
    desc: tt("Reach the highest rank"),
    ok: p => profPoints(p) >= RANKS[RANKS.length - 1][0]
  }
];
// the longest run of consecutive days in the profile's days played
function bestStreak(p) {
  const ks = Object.keys(p.days).sort();
  let best = 0,
    n = 0,
    prev = 0;
  for (const k of ks) {
    const d = Date.parse(k);
    n = prev && d - prev <= 864e5 + 36e5 ? n + 1 : 1;
    best = Math.max(best, n);
    prev = d;
  }
  return best;
}
function badgesOf(p) {
  const R = Object.values(p.runs),
    N = {
      summits: profSummits(p),
      maps: Object.keys(p.maps).length,
      daily: Object.keys(p.daily).length,
      rightN: R.reduce((a, r) => a + (r.right || 0), 0)
    };
  return BADGES.filter(
    B =>
      p.ach[B.id] ||
      (() => {
        try {
          return B.ok(p, N, R);
        } catch (e) {
          return false;
        }
      })()
  );
}
// new badges into the profile (and announced, after a moment so they don't talk over the result)
export function badgesSeen(p) {
  const was = !!p.ach._,
    got = badgesOf(p).filter(B => !p.ach[B.id]);
  if (!got.length && was) return;
  for (const B of got) p.ach[B.id] = Date.now();
  p.ach._ = 1;
  profSave(p);
  if (!was || !got.length) return;
  setTimeout(() => {
    toast(
      tt("Badge earned: {name}", { name: got[0].name }) +
        (got.length > 1 ? " " + tt("(+{n} more)", { n: got.length - 1 }) : "")
    );
    sfx("fanfare");
  }, 4400);
}
export function badgesHtml(p) {
  const have = new Set(badgesOf(p).map(B => B.id));
  return `<div class="gs-label">${tt("Badges")} <small>${have.size}/${BADGES.length}</small></div><ul class="pf-badges">${BADGES.map(
    B => {
      const on = have.has(B.id);
      return `<li class="${on ? "on" : ""}" title="${esc(B.desc)}"><i aria-hidden="true">${ICON[B.icon]}</i><b>${esc(B.name)}</b><span>${esc(B.desc)}</span><em class="sr">${on ? tt("Earned") : tt("Not yet earned")}</em></li>`;
    }
  ).join("")}</ul>`;
}

// a summit, seen by one of its climbers: into the profile, once, and onto the leaderboards
export function climberSeen(t) {
  const r = t.round,
    e = t.exp;
  if (TV() || !t.members[S.uid] || !e || !e.m) return;
  pointsSeen(t);
  // (a climb counts as played once its first question is up)
  {
    const k = `${t.code || S.code}:${e.n}`;
    if (r.phase === "answer") {
      const p = profile();
      if (!p.started[k]) {
        p.started[k] = Date.now();
        profSave(p);
      }
    }
  }
  const top = r.phase === "summit" || (r.phase === "reveal" && r.result?.arrived === "summit");
  if (!top || !e.run || e.run.g == null) return;
  const key = `${t.code || S.code}:${e.n}`,
    p = profile();
  if (p.seen[key]) return;
  const run = e.run;
  p.started[key] = p.started[key] || Date.now();
  p.runs[key] = {
    q: run.q || 0,
    right: run.right || 0,
    falls: run.falls || 0,
    pts: run.pts ?? 0,
    ms: run.ms || 0,
    m: e.m,
    g: run.g,
    at: Date.now()
  };
  if (e.daily) {
    p.seen[key] = "@" + e.daily;
    const d = p.daily[e.daily];
    if (!d || (run.ms && run.ms < d.ms))
      p.daily[e.daily] = { ms: run.ms || 0, g: run.g, right: run.right || 0, q: run.q || 0 };
  } else {
    p.seen[key] = e.m;
    const m = p.peaks[e.m] || { g: 0 };
    p.peaks[e.m] = {
      g: m.g | run.g,
      ...(m.ms || run.ms ? { ms: Math.min(m.ms || Infinity, run.ms || Infinity) } : {})
    };
    const M = MT(e);
    if (M.final) p.maps[M.map] = 1;
  }
  profSave(p);
  badgesSeen(p);
  lbSubmit(t);
}
