import { LANG, tt } from "./i18n.js";
import { ACCT, acctReady } from "../net/account.js";
/* Shared storage: Pinnacle's own Firebase Realtime Database (access rules live in database.rules.json). */
export const FB = "https://pinnacle-5f36a-default-rtdb.europe-west1.firebasedatabase.app";
export const S = {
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
export const $ = s => document.querySelector(s);
// the two players' clocks can be seconds apart, so shared times (when a question starts, who is online) are kept on
// the database's clock: each heartbeat has the server write its own time, and what comes back shows how far this
// device is off (see beat)
let SKEW = 0;
export const now = () => Date.now() + SKEW;
export const setSkew = v => (SKEW = v); // (the heartbeat in js/net/session.js measures it)
// a pitch opens with a short count before its clock starts, and its result waits a beat before it shows
export const LEAD_MS = 2200,
  SUSPENSE_MS = 1400;
export const esc = s =>
  String(s ?? "").replace(
    /[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
export const clone = o => JSON.parse(JSON.stringify(o));
export const fmt = n =>
  Math.round(n)
    .toLocaleString("en-US")
    .replace(/,/g, LANG === "tr" ? "." : " ");
// an art file's address at the art's version (see index.html), so a changed picture is fetched fresh
export const asset = p => (window.AV ? `${p}?${window.AV}` : p);
// a line for screen readers (the live region #sr), said once per key so a re-render never repeats it
// (html: the line is markup from the panels, read as plain text through DOMParser, which never runs anything in it)
export function say(text, key, html) {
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
export function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.hidden = true), 2600);
}
// in the order they joined, so whoever made the team is player 1
export const memberIds = t => {
  const m = t.members || {};
  return Object.keys(m).sort((a, b) => (m[a].joined || 0) - (m[b].joined || 0) || (a < b ? -1 : a > b ? 1 : 0));
};
export function nameOf(id) {
  if (id === S.uid) return tt("You");
  return S.names[id] || tt("Partner");
}
export function partnerId(t) {
  return memberIds(t).find(i => i !== S.uid);
}

/* Firebase REST + streaming (EventSource) — no SDK needed */
// (database calls wait for the first sign-in, if accounts are on, so they carry a token; js/net/account.js)
export const acctWait = () => (typeof acctReady === "function" ? acctReady() : Promise.resolve());
export const fb = {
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
