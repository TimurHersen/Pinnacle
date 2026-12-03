import { tt } from "../core/i18n.js";
import { ACCT } from "./account.js";
import { FB, S, acctWait, esc, fb } from "../core/base.js";
import { fmtDur } from "../rules/route.js";
/* ---------- leaderboards ---------- */
export const weekOf = (ms = Date.now()) => "w" + Math.floor((ms / 864e5 + 3) / 7); // (weeks start on Monday, UTC)
async function lbPut(path, entry) {
  try {
    const old = await fb.get(path);
    if (old && old.ms && old.ms <= entry.ms) return;
    await fb.put(path, entry);
    delete LBC[path.split("/").slice(0, -1).join("/")];
  } catch (e) {}
}
export function lbSubmit(t) {
  const e = t.exp,
    run = e.run,
    code = t.code || S.code;
  if (!run || !run.ms || !/^[A-Z0-9]{6}$/.test(code)) return;
  const entry = { name: String(t.name || tt("Rope team")).slice(0, 40), ms: Math.round(run.ms), at: Date.now() };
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
function lbRows(rows, empty) {
  if (!rows) return `<p class="note">${tt("Loading…")}</p>`;
  if (!rows.length) return `<p class="note">${empty}</p>`;
  return `<ol class="lbl">${rows.map((x, i) => `<li class="${x.code === S.code ? "me" : ""}"><i>${i + 1}</i><b>${esc(x.name)}</b><span>${fmtDur(x.ms)}</span></li>`).join("")}</ol>`;
}
// fill a board in place: from what's known at once, then again when the fresh one arrives (if it's still on screen)
export function lbFill(el, path, empty) {
  if (!el) return;
  const c = LBC[path];
  el.innerHTML = lbRows(c && c.rows, empty);
  el.dataset.path = path;
  lbTop(path, 8)
    .then(rows => {
      if (el.isConnected && el.dataset.path === path) el.innerHTML = lbRows(rows, empty);
    })
    .catch(() => {
      if (el.isConnected && el.dataset.path === path)
        el.innerHTML = `<p class="note">${tt("Couldn't load the leaderboard.")}</p>`;
    });
}
