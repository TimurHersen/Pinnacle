import { tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { ACCT, acctNamed, acctRender } from "../net/account.js";
import { LS } from "../core/store.js";
import { asset, esc, fb } from "../core/base.js";
import { popc } from "./route.js";
import { ICON } from "../ui/icons.js";
import { profPoints, profStreak, rankOf } from "./points.js";
import { myChar } from "../ui/profile-panel.js";
import { mergeWardrobe } from "./wardrobe.js";
/* ============================== THE CLIMBER: PROFILE, LEADERBOARDS, DAILY CLIMB, KIT ==============================
   The profile is the climber's own, across every rope team they climb with: summits, stars won on each mountain,
   maps collected, best times and daily climbs. It's kept on the device, and on the account when signed in (merged,
   so two devices never undo each other). Each summit is counted once, by the team and the expedition.

   Leaderboards: the fastest three-star ascent of each mountain, by rope team, all-time (lb/<mountain>/<team>) and
   this week (lbw/<week>/<mountain>/<team>); and each day's daily climb (lbd/<day>/<team>), fastest to the top.

   The kit: rope colours and summit flags, won by collecting maps and stars, and the lucky charm (three maps), which
   forgives one fall a climb. The team's choice is kept on the team (t.look), so both climbers see the same rope. */

/* ---------- profile ---------- */
export function profile() {
  const p = LS.get("profile", null) || {};
  for (const k of [
    "peaks",
    "maps",
    "seen",
    "daily",
    "started",
    "runs",
    "pts",
    "days",
    "ach",
    "wardrobe",
    "prized",
    "merges"
  ])
    p[k] = p[k] && typeof p[k] === "object" ? p[k] : {};
  return p;
}
function profMerge(a, b) {
  const o = { peaks: {}, maps: {}, seen: {}, daily: {}, started: {}, runs: {}, pts: {}, days: {}, ach: {} };
  for (const P of [a, b]) {
    if (!P) continue;
    Object.assign(o.seen, P.seen || {});
    Object.assign(o.maps, P.maps || {});
    Object.assign(o.started, P.started || {});
    Object.assign(o.runs, P.runs || {});
    for (const [k, v] of Object.entries(P.peaks || {})) {
      const m = o.peaks[k] || { g: 0 };
      o.peaks[k] = { g: m.g | v.g || 0, ...(m.ms || v.ms ? { ms: Math.min(m.ms || Infinity, v.ms || Infinity) } : {}) };
    }
    for (const [k, v] of Object.entries(P.daily || {})) {
      const m = o.daily[k];
      if (!m || (v.ms && v.ms < m.ms)) o.daily[k] = v;
    }
    // (points per expedition only ever grow, so the larger of two devices' tallies is the true one)
    for (const [k, v] of Object.entries(P.pts || {})) {
      const m = o.pts[k];
      if (!m || (v && v.v > m.v)) o.pts[k] = v;
    }
    Object.assign(o.days, P.days || {});
    // (badges, once earned, are kept: the earliest date wins)
    for (const [k, v] of Object.entries(P.ach || {})) o.ach[k] = o.ach[k] ? Math.min(o.ach[k], v) : v;
    // (the summit prizes won and the merges made: see js/rules/wardrobe.js and inventory.js; each climber's outfit is
    // the one changed last, and the old single list of what's worn the last device's)
    Object.assign(o, mergeWardrobe(o, P));
    if (P.wear) o.wear = P.wear;
    if (P.avatar) o.avatar = P.avatar;
  }
  return o;
}
export function profSave(p) {
  LS.set("profile", p);
  if (typeof acctNamed === "function" && acctNamed()) fb.put("users/" + ACCT.user.uid + "/profile", p).catch(() => {});
}
// the player's avatar: a face for the account icon and the profile, any climber's or Ash the cat's (until one is
// picked, the face of the climber they play)
export const AVATARS = [
  { id: "lumberjack", name: "Birch" },
  { id: "woman", name: "Juniper" },
  { id: "modcut", name: "Onyx" },
  { id: "redcat", name: "Ember" },
  { id: "ash", name: "Ash" }
];
export function avatarOf() {
  const a = profile().avatar;
  return AVATARS.some(x => x.id === a) ? a : myChar();
}
export const avatarSrc = id => asset(`assets/avatars/${id}.png`);
export function setAvatar(id) {
  if (!AVATARS.some(x => x.id === id)) return;
  const p = profile();
  p.avatar = id;
  profSave(p);
  if (typeof acctRender === "function") acctRender();
}
// (signing in: the account's profile and this device's become one)
export async function profSync(uid) {
  try {
    const r = await fb.get("users/" + uid + "/profile");
    const p = profMerge(profile(), r);
    LS.set("profile", p);
    await fb.put("users/" + uid + "/profile", p);
  } catch (e) {}
}
export const profSummits = p => Object.keys(p.seen).length;
export function profNumbers(p) {
  const runs = Object.values(p.runs),
    sum = k => runs.reduce((a, r) => a + (r[k] || 0), 0),
    summits = profSummits(p);
  const played = Math.max(Object.keys(p.started).length, summits),
    best = runs.reduce((a, r) => Math.max(a, r.pts || 0), 0);
  const fastest = Object.values(p.peaks).reduce((a, v) => (v.ms && v.ms < a ? v.ms : a), Infinity),
    q = sum("q");
  return {
    played,
    summits,
    unfinished: Math.max(0, played - summits),
    rate: played ? Math.round((100 * summits) / played) : 0,
    best: runs.length ? best : null,
    fastest: fastest < Infinity ? fastest : null,
    stars: profStars(p),
    maps: Object.keys(p.maps).length,
    daily: Object.keys(p.daily).length,
    q,
    acc: q ? Math.round((100 * sum("right")) / q) : null,
    falls: sum("falls")
  };
}
// (stars of the mountains there are now: an old Mossback climb, now the first camp, no longer counts)
export const profStars = p =>
  Object.entries(p.peaks).reduce((a, [k, v]) => a + (MOUNTAINS[k] ? popc(v.g || 0) : 0), 0);

// the profile's progress: rank and points with the way to the next rank, the streak, and the journey through the maps
export function progressHtml(p) {
  const pts = profPoints(p),
    R = rankOf(pts),
    sk = profStreak(p),
    fmtN = n => n.toLocaleString("en-GB");
  const maps = MAPS.map((M, i) => {
    const ks = M.order,
      st = ks.reduce((a, k) => a + popc((p.peaks[k] || {}).g || 0), 0),
      of = ks.length * 3,
      got = !!p.maps[i];
    return `<li class="${got ? "got" : ""}"><b lang="en">${esc(M.name)}</b><span class="pf-jbar"><i style="width:${Math.round((100 * st) / of)}%"></i></span><span>${ICON.star}${st}/${of}</span>${got ? `<em>${tt("Collected")}</em>` : ""}</li>`;
  }).join("");
  return `<div class="pf-prog"><div class="pf-rk"><b>${esc(R.name)}</b><span>${tt("{n} points", { n: fmtN(pts) })}</span></div>
    <span class="pf-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(R.k * 100)}" aria-label="${tt("Progress to the next rank")}"><i style="width:${Math.round(R.k * 100)}%"></i></span>
    <div class="pf-next">${R.next ? tt("{n} to {rank}", { n: fmtN(R.next - pts), rank: esc(R.nextName) }) : tt("The highest rank")}${sk ? " · " + tt("{n}-day streak", { n: sk }) : ""}</div>
    <p class="pf-how">${tt("Right answers 10–25 · both right +5 · summit 100–350 · star 40 · map 250 · daily climb 75")}</p></div>
    <div class="gs-label">${tt("Journey")}</div><ol class="pf-journey">${maps}</ol>`;
}
