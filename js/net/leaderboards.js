import { tt } from "../core/i18n.js";
import { ACCT } from "./account.js";
import { FB, S, acctWait, esc, fb, memberIds } from "../core/base.js";
import { avatarSrc } from "../rules/profile.js";
import { fmtDur } from "../rules/route.js";
/* ---------- leaderboards ---------- */
export const weekOf = (ms = Date.now()) => "w" + Math.floor((ms / 864e5 + 3) / 7); // (weeks start on Monday, UTC)
async function lbPut(path, entry) {
  try {
    const old = await fb.get(path);
    if (old && old.ms && old.ms <= entry.ms) return;
    // (the climbers, "c", are new: a database whose rules don't take them yet refuses the entry, so it goes again
    // without them)
    await fb.put(path, entry).catch(() => {
      const { c, ...rest } = entry;
      return fb.put(path, rest);
    });
    delete LBC[path.split("/").slice(0, -1).join("/")];
  } catch (e) {}
}
// (the team's two climbers, for the faces on its row; climbers not chosen yet are left to the defaults)
const LB_CLIMBERS = ["modcut", "redcat"];
const lbClimbersOf = t =>
  memberIds(t)
    .map(id => t.members[id] && t.members[id].char)
    .filter(c => LB_CLIMBERS.includes(c))
    .slice(0, 2)
    .join(",");
export function lbSubmit(t) {
  const e = t.exp,
    run = e.run,
    code = t.code || S.code;
  if (!run || !run.ms || !/^[A-Z0-9]{6}$/.test(code)) return;
  const c = lbClimbersOf(t),
    entry = {
      name: String(t.name || tt("Rope team")).slice(0, 40),
      ms: Math.round(run.ms),
      at: Date.now(),
      ...(c ? { c } : {})
    };
  if (e.daily) {
    lbPut(`lbd/${e.daily}/${code}`, { ...entry, right: run.right || 0, q: run.q || 0 });
    return;
  }
  if (run.g !== 7) return;
  lbPut(`lb/${e.m}/${code}`, entry);
  lbPut(`lbw/${weekOf()}/${e.m}/${code}`, entry);
}
// the top of a board: fastest first. (A query on the real database; the test database is small, so it's sorted here)
const LBC = {};
async function lbTop(path, n = 10) {
  const c = LBC[path];
  if (c && Date.now() - c.at < 60000) return c.rows;
  let v;
  if (window.TEST) v = await fb.get(path);
  else {
    await acctWait();
    const q = `orderBy=%22ms%22&limitToFirst=${n}` + (ACCT.token ? `&auth=${encodeURIComponent(ACCT.token)}` : "");
    const r = await fetch(`${FB}/${path}.json?${q}`);
    if (!r.ok) throw new Error("lb " + r.status);
    v = await r.json();
  }
  const rows = Object.entries(v || {})
    .filter(([k, x]) => x && x.ms > 0)
    .map(([k, x]) => ({ code: k, ...x }))
    .sort((a, b) => a.ms - b.ms)
    .slice(0, n);
  LBC[path] = { at: Date.now(), rows };
  return rows;
}
/* A board's rows (redesign T08): place, both climbers' faces, the team's name, its time, and its stars (a three-star
   board: every row has all three) or, on the daily climb, how many it got right. The player's own teams are
   highlighted, and one that is not in the top rows is pinned under them with its own time. */
const lbFaces = c => {
  const ids = String(c || "")
    .split(",")
    .filter(x => LB_CLIMBERS.includes(x));
  const two = [ids[0] || LB_CLIMBERS[0], ids[1] || LB_CLIMBERS.find(x => x !== (ids[0] || LB_CLIMBERS[0]))];
  return `<span class="lbf">${two.map(id => `<img src="${avatarSrc(id)}" alt="">`).join("")}</span>`;
};
// (a time as a clock, 5:12 or 1:02:09, so the team's name keeps the room)
const lbClock = ms => {
  const t = Math.round(ms / 1000),
    h = Math.floor(t / 3600),
    m = Math.floor(t / 60) % 60,
    x = String(t % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`;
};
const lbMineCodes = () => new Set([S.code, ...(S.myTeams || []).map(x => x.code)].filter(Boolean));
function lbRow(x, place, mine, o) {
  const tail = o.daily
    ? `<em>${tt("{n}/{of} right", { n: x.right || 0, of: x.q || 0 })}</em>`
    : `<em class="lbst" aria-label="${tt("Three stars")}">★★★</em>`;
  return `<li class="${mine.has(x.code) ? "me" : ""}"><i>${place}</i>${lbFaces(x.c)}<b>${esc(x.name)}</b><span title="${esc(fmtDur(x.ms))}">${lbClock(x.ms)}</span>${tail}</li>`;
}
function lbRows(rows, empty, o = {}, pinned = []) {
  if (!rows) return `<p class="note">${tt("Loading…")}</p>`;
  const mine = lbMineCodes();
  if (!rows.length) return `<p class="note">${empty}</p>${o.emptyHtml || ""}`;
  const pins = pinned.filter(x => !rows.some(r => r.code === x.code));
  return `<ol class="lbl lbr">${rows.map((x, i) => lbRow(x, i + 1, mine, o)).join("")}${pins.map(x => lbRow(x, "–", mine, o).replace('<li class="me">', '<li class="me pin">')).join("")}</ol>`;
}
// (the player's own teams' entries on a board, at most three looked up)
async function lbMine(path) {
  const codes = [...mineCodes()].slice(0, 3);
  const got = await Promise.all(codes.map(k => fb.get(`${path}/${k}`).catch(() => null)));
  return got
    .map((x, i) => (x && x.ms > 0 ? { code: codes[i], ...x } : null))
    .filter(Boolean)
    .sort((a, b) => a.ms - b.ms)
    .slice(0, 1);
}
// fill a board in place: from what's known at once, then again when the fresh one arrives (if it's still on screen)
// (o: daily, a daily board's rows end with how many were right; emptyHtml, shown under an empty board)
export function lbFill(el, path, empty, o = {}) {
  if (!el) return;
  const c = LBC[path];
  el.innerHTML = lbRows(c && c.rows, empty, o);
  el.dataset.path = path;
  Promise.all([lbTop(path, 8), lbMine(path).catch(() => [])])
    .then(([rows, pins]) => {
      if (el.isConnected && el.dataset.path === path) el.innerHTML = lbRows(rows, empty, o, rows.length ? pins : []);
    })
    .catch(() => {
      if (el.isConnected && el.dataset.path === path)
        el.innerHTML = `<p class="note">${tt("Couldn't load the leaderboard.")}</p>`;
    });
}
