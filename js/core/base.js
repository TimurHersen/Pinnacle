/* Shared storage: Pinnacle's own Firebase Realtime Database (access rules live in database.rules.json). */
const FB = "https://pinnacle-5f36a-default-rtdb.europe-west1.firebasedatabase.app";
const S = {
  uid: null,
  myName: "",
  code: null,
  team: null,
  answers: {},
  names: {},
  online: new Set(),
  pres: {},
  local: {},
  unsubTeam: null,
  unsubAns: null,
  unsubPres: null,
  presTimer: null,
  ansRound: null,
  resolving: false,
  acting: false,
  myTeams: [],
  panelKey: null,
  sample: null
};
const $ = s => document.querySelector(s);
// the two players' clocks can be seconds apart, so shared times (when a question starts, who is online) are kept on
// the database's clock: each heartbeat has the server write its own time, and what comes back shows how far this
// device is off (see beat)
let SKEW = 0;
const now = () => Date.now() + SKEW;
// a pitch opens with a short count before its clock starts, and its result waits a beat before it shows
const LEAD_MS = 2200,
  SUSPENSE_MS = 1400;
const esc = s =>
  String(s ?? "").replace(
    /[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
const clone = o => JSON.parse(JSON.stringify(o));
const fmt = n =>
  Math.round(n)
    .toLocaleString("en-US")
    .replace(/,/g, LANG === "tr" ? "." : " ");
// an art file's address at the art's version (see index.html), so a changed picture is fetched fresh
const asset = p => (window.AV ? `${p}?${window.AV}` : p);
// a line for screen readers (the live region #sr), said once per key so a re-render never repeats it
// (html: the line is markup from the panels, read as plain text through DOMParser, which never runs anything in it)
function say(text, key, html) {
  if (key != null) {
    if (say._k === key) return;
    say._k = key;
  }
  const el = $("#sr");
  if (!el) return;
  if (html) text = new DOMParser().parseFromString(text, "text/html").body.textContent.replace(/\s+/g, " ").trim();
  el.textContent = "";
  setTimeout(() => {
    el.textContent = text;
  }, 50);
}
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.hidden = true), 2600);
}
// in the order they joined, so whoever made the team is player 1
const memberIds = t => {
  const m = t.members || {};
  return Object.keys(m).sort((a, b) => (m[a].joined || 0) - (m[b].joined || 0) || (a < b ? -1 : a > b ? 1 : 0));
};
function nameOf(id) {
  if (id === S.uid) return tt("You");
  return S.names[id] || tt("Partner");
}
function partnerId(t) {
  return memberIds(t).find(i => i !== S.uid);
}
// in test mode each test player keeps its own settings, apart from the real game's
const LS_PRE = window.TEST ? `pinnacle.test.${TEST.as}.` : "pinnacle.";
const LS = {
  get(k, d) {
    try {
      const v = localStorage.getItem(LS_PRE + k);
      return v == null ? d : JSON.parse(v);
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(LS_PRE + k, JSON.stringify(v));
    } catch (e) {}
  }
};

/* Firebase REST + streaming (EventSource) — no SDK needed */
// (database calls wait for the first sign-in, if accounts are on, so they carry a token; js/net/account.js)
const acctWait = () => (typeof acctReady === "function" ? acctReady() : Promise.resolve());
const fb = {
  url: p =>
    `${FB}/${p}.json` + (typeof ACCT !== "undefined" && ACCT.token ? `?auth=${encodeURIComponent(ACCT.token)}` : ""),
  async get(p) {
    await acctWait();
    const r = await fetch(fb.url(p));
    if (!r.ok) throw new Error("get " + r.status);
    return r.json();
  },
  async getTagged(p) {
    await acctWait();
    try {
      const r = await fetch(fb.url(p), { headers: { "X-Firebase-ETag": "true" } });
      if (!r.ok) throw 0;
      return { val: await r.json(), etag: r.headers.get("ETag") };
    } catch (e) {
      return { val: await fb.get(p), etag: null };
    }
  },
  async put(p, v, etag) {
    await acctWait();
    const h = { "Content-Type": "application/json" };
    if (etag) h["if-match"] = etag;
    const r = await fetch(fb.url(p), { method: "PUT", headers: h, body: JSON.stringify(v) });
    if (r.status === 412) return false;
    if (!r.ok) throw new Error("put " + r.status);
    return true;
  },
  async patch(p, v) {
    await acctWait();
    const r = await fetch(fb.url(p), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(v)
    });
    if (!r.ok) throw new Error("patch " + r.status);
  },
  // (keepalive lets a delete sent as the page closes still go through)
  del(p, keepalive) {
    return fetch(fb.url(p), { method: "DELETE", keepalive: !!keepalive }).catch(() => {});
  },
  listen(p, cb) {
    let tree = null,
      es = null,
      closed = false;
    const isObj = x => x && typeof x === "object";
    const apply = (ev, isPatch) => {
      let d;
      try {
        d = JSON.parse(ev.data);
      } catch (e) {
        return;
      }
      if (!d || typeof d.path !== "string") return;
      const parts = d.path.split("/").filter(Boolean);
      if (!parts.length && !isPatch) {
        tree = d.data;
      } else {
        if (!isObj(tree)) tree = {};
        let o = tree;
        const keys = isPatch ? parts : parts.slice(0, -1);
        for (const k of keys) {
          if (!isObj(o[k])) o[k] = {};
          o = o[k];
        }
        if (isPatch) {
          for (const [k, v] of Object.entries(d.data || {})) {
            if (v === null) delete o[k];
            else o[k] = v;
          }
        } else {
          const k = parts[parts.length - 1];
          if (d.data === null) delete o[k];
          else o[k] = d.data;
        }
      }
      cb(tree == null ? null : clone(tree));
    };
    const open = () => {
      if (closed) return;
      es = new EventSource(fb.url(p));
      es.addEventListener("put", e => apply(e, false));
      es.addEventListener("patch", e => apply(e, true));
      es.addEventListener("auth_revoked", () => {
        es.close();
        setTimeout(open, 300);
      });
      es.addEventListener("cancel", () => {
        es.close();
        setTimeout(open, 2000);
      });
      es.onopen = () => conn(es, true);
      es.onerror = () => conn(es, false);
    };
    acctWait().then(open);
    return () => {
      closed = true;
      if (es) {
        es.close();
        conn(es, true);
      }
    };
  }
};
// the connection: when a live link to the database drops (the browser keeps retrying by itself), a note says so
// until it is back; a blip shorter than a second and a half never shows
const CONN = { bad: new Set(), timer: null };
function conn(src, ok) {
  if (ok) CONN.bad.delete(src);
  else CONN.bad.add(src);
  const off = () => CONN.bad.size > 0 || navigator.onLine === false,
    el = $("#conn");
  if (!el) return;
  clearTimeout(CONN.timer);
  if (!off()) el.hidden = true;
  else
    CONN.timer = setTimeout(() => {
      el.hidden = !off();
    }, 1500);
}
addEventListener("offline", () => conn(null, true));
addEventListener("online", () => conn(null, true));
// test mode (js/test/testdb.js): the same calls, answered by an in-memory database
if (window.TESTFB) Object.assign(fb, window.TESTFB);
/* Firebase drops empty arrays/objects and nulls; restore the shape the game expects */
function fixTeam(t) {
  if (!t || typeof t !== "object") return null;
  t = clone(t);
  t.members = t.members || {};
  t.log = Object.values(t.log || {});
  t.stats = t.stats || {};
  // a team saved under the old pitch types starts this quiz climb fresh at base camp
  if (!t.exp || t.exp.v !== 2) {
    t.exp = newExp((t.exp?.n || 0) + 1);
    t.round = { id: (t.round?.id || 0) + 1, phase: "ready" };
  }
  const e = t.exp;
  const c = e.choice || {};
  e.choice = [0, 1].map(i => (FORKS[i]?.[c[i]]?.tiers ? c[i] : c[i] === "B" ? "A" : null)); // (only real routes; the old second route is the one route now)
  e.used = Object.values(e.used || {});
  e.up = e.up && typeof e.up === "object" ? e.up : {};
  for (const k of ["pitch", "anchor", "rope", "chalk", "scout", "anchors"]) e[k] = e[k] || 0;
  e.hooks = Object.values(e.hooks || {})
    .filter(n => typeof n === "number")
    .sort((a, b) => a - b);
  t.round = t.round || { id: 0, phase: "ready" };
  t.round.id = t.round.id || 0;
  t.round.votes = t.round.votes || {};
  // a team that finished the stage-one prototype picks its route at Camp I; a camp vote is {route, bonus}
  if (t.round.phase === "stage") t.round = { id: t.round.id + 1, phase: "camp", stage: 0, votes: {} };
  // (an expedition starts on the map; one saved before there was a map climbs the first mountain on the second step)
  if (t.round.phase === "ready") t.round = { id: t.round.id, phase: "map", votes: t.round.votes };
  if (OLD_MOUNTAIN[e.m]) e.m = OLD_MOUNTAIN[e.m];
  if (!MOUNTAINS[e.m]) e.m = t.round.phase === "map" ? null : "fernhill";
  // (a team's record from before the maps keeps its climbs, under the mountains' names now)
  if (t.stats.peaks)
    for (const [k, v] of Object.entries(t.stats.peaks))
      if (OLD_MOUNTAIN[k] && !t.stats.peaks[OLD_MOUNTAIN[k]]) {
        t.stats.peaks[OLD_MOUNTAIN[k]] = v;
        delete t.stats.peaks[k];
      }
  if (t.stats.best && OLD_MOUNTAIN[t.stats.best.m]) t.stats.best.m = OLD_MOUNTAIN[t.stats.best.m];
  for (const [k, v] of Object.entries(t.round.votes)) if (!v || typeof v !== "object") delete t.round.votes[k];
  for (const k of ["order", "cut"]) if (t.round[k]) t.round[k] = Object.values(t.round[k]);
  return t;
}
