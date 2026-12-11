import { tt } from "../core/i18n.js";
import { $, S, acctWait, esc, fb, memberIds, now, setSkew, toast } from "../core/base.js";
import { fixTeam } from "../rules/route.js";
import { climbOn } from "../rules/actions.js";
import { qrHtml, renderLobby, setMode } from "../ui/lobby.js";
import { SIM, closeMenu, simOf } from "../ui/menu.js";
import { joinSeen } from "../ui/join-notice.js";
import { authId, seatFor } from "./account.js";
import { render, renderBar } from "../ui/render.js";
import { renderWorld } from "../ui/map-panel.js";
import { charScreen } from "../ui/climber-select.js";
import { MUSIC } from "../audio/music.js";
import { hideHome } from "../ui/title.js";
import { drawTopo } from "../scene/director.js";
/* ============================== GAME SESSION ============================== */
// leaving a rope team (or closing the page) takes this climber off its online list straight away
const leavePresence = keepalive => {
  if (S.code && S.uid) fb.del(`presence/${S.code}/${S.uid}`, keepalive);
};
addEventListener("pagehide", () => leavePresence(true));
export function closeTeam() {
  leavePresence(false);
  setMode(null);
  WAKE.off();
  S.unsubTeam?.();
  S.unsubAns?.();
  S.unsubPres?.();
  clearInterval(S.presTimer);
  S.unsubTeam = S.unsubAns = S.unsubPres = null;
  S.team = null;
  S.code = null;
  S.answers = {};
  S.ansRound = null;
  S.panelKey = null;
  S.online = new Set();
  S.pres = {};
  S.sus = S.seen = S.step = null;
  S.unread = 0;
  S.radioOpen = false;
  closeMenu();
  const rb = $("#radioBtn"),
    bb = $("#rbubble");
  if (rb) rb.hidden = true;
  if (bb) bb.hidden = true;
}
export function goLobby() {
  document.body.classList.remove("atmap", "mapfull");
  closeTeam();
  if (typeof charScreen === "function") charScreen(null, false);
  renderWorld(null);
  try {
    history.replaceState(null, "", location.pathname + location.search);
  } catch (e) {}
  renderLobby();
}
// the heartbeat: "I'm here", stamped by the server with its own time. The stamp comes straight back, and against
// the moment it was sent (the middle of the round trip) it gives this device's offset from the server's clock
function beat() {
  if (!S.code || document.visibilityState !== "visible") return;
  const path = `presence/${S.code}/${S.uid}`;
  if (window.TEST) {
    fb.put(path, Date.now()).catch(() => {});
    return;
  }
  // (the first beat can come before sign-in has finished: wait for it, or the database turns the beat away)
  acctWait()
    .then(() => {
      const t0 = Date.now();
      return fetch(fb.url(path), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: '{".sv":"timestamp"}'
      })
        .then(r => r.json())
        .then(v => {
          const mid = (t0 + Date.now()) / 2;
          if (Date.now() - t0 > 3000) return; // (too slow a round trip to trust)
          if (typeof v === "number") {
            setSkew(v - mid);
            return;
          }
          // (should the reply not carry the stamp, it arrives on the presence stream a moment later)
          setTimeout(() => {
            const own = S.pres && S.pres[S.uid];
            if (typeof own === "number" && own !== S.ownPres) {
              S.ownPres = own;
              setSkew(own - mid);
            }
          }, 600);
        });
    })
    .catch(() => {});
}
document.addEventListener("visibilitychange", beat);
// a phone would dim and lock its screen while the two talk a question over, so the screen is kept awake during a
// climb (where the browser can; the lock is dropped whenever the page is hidden, so it's taken again on return)
const WAKE = {
  lock: null,
  async on() {
    if (WAKE.lock || !navigator.wakeLock || document.visibilityState !== "visible") return;
    try {
      const l = (WAKE.lock = await navigator.wakeLock.request("screen"));
      l.addEventListener("release", () => {
        if (WAKE.lock === l) WAKE.lock = null;
      });
      if (!S.code) WAKE.off();
    } catch (e) {
      WAKE.lock = null;
    }
  },
  off() {
    const l = WAKE.lock;
    WAKE.lock = null;
    if (l) l.release().catch(() => {});
  }
};
document.addEventListener("visibilitychange", () => {
  if (S.code) WAKE.on();
});
export function updateOnline() {
  const n = now();
  S.online = new Set(
    Object.entries(S.pres || {})
      .filter(([, v]) => n - v < 60000)
      .map(([k]) => k)
  );
  if (simOf(S.team)) S.online.add(SIM);
  // (since when each climber has been away, for the stand-in offer in the team menu, js/ui/menu.js)
  S.awaySince = S.awaySince || {};
  for (const id of memberIds(S.team || {})) {
    if (S.online.has(id)) delete S.awaySince[id];
    else S.awaySince[id] = S.awaySince[id] || Date.now();
  }
  if (S.team) renderBar();
}
export function openTeam(code) {
  const pad = S.wantPad === code;
  closeTeam();
  setMode(pad ? "pad" : null);
  S.code = code;
  hideHome();
  $("#main").hidden = false;
  if (typeof MUSIC !== "undefined") MUSIC.want(true, "climb");
  try {
    history.replaceState(null, "", (pad ? "#pad-" : "#t-") + code);
  } catch (e) {}
  const main = $("#main");
  main.className = "";
  main.innerHTML = `<div class="panel"><p class="note">${tt("Clipping in…")}</p></div>`;
  let first = true;
  S.unsubTeam = fb.listen("teams/" + code, raw => {
    const t = fixTeam(raw);
    if (!t || !t.members[S.uid]) {
      if (first || S.team) {
        toast(
          t
            ? simOf(t)
              ? tt("A stand-in is climbing in your place. Join the team again with its code to take it back.")
              : tt("You're not on this rope team.")
            : tt("That rope team doesn't exist.")
        );
        goLobby();
      }
      return;
    }
    claimSeat(code, t);
    joinSeen(S.team, t);
    first = false;
    S.team = t;
    S.names = {};
    for (const [id, m] of Object.entries(t.members)) S.names[id] = m.name || tt("Partner");
    if (t.round.id !== S.ansRound) subAnswers(t.round.id);
    render();
    if (t.round.phase === "pre") climbOn();
  });
  beat();
  S.presTimer = setInterval(beat, 25000);
  WAKE.on();
  S.unsubPres = fb.listen(`presence/${code}`, p => {
    S.pres = p || {};
    updateOnline();
  });
}
// the big screen: watches a team without being on its rope. Until a first phone has scanned the code there is no
// team yet, and the screen shows the QR code large
export function openScreen(code) {
  closeTeam();
  setMode("tv");
  S.code = code;
  S.wantPad = null;
  hideHome();
  if (typeof MUSIC !== "undefined") MUSIC.want(true, "climb");
  try {
    history.replaceState(null, "", "#tv-" + code);
  } catch (e) {}
  const main = $("#main");
  main.hidden = false;
  const waiting = () => {
    S.team = null;
    S.panelKey = null;
    $("#hud").hidden = true;
    document.body.classList.remove("atmap");
    renderWorld(null);
    drawTopo(null);
    $("#teambar").innerHTML = "";
    $("#homeBtn").hidden = false;
    main.className = "tvwait";
    main.innerHTML = `<div class="panel tvcard"><div class="tvqr">${qrHtml(code)}</div>
      <div><div class="clabel">${tt("Play on this screen")}</div><div class="qtitle">${tt("Scan to climb")}</div>
      <ol class="tvsteps"><li>${tt("Point your phone's camera at the code.")}</li><li>${tt("Add your name and press Join.")}</li><li>${tt("Your phone is the controller; the climb plays here.")}</li></ol>
      <p class="note">${tt("Two climbers can rope up. No camera? Open the game on your phone, choose Join team and type <strong>{code}</strong>.", { code: esc(code) })}</p></div></div>`;
  };
  waiting();
  S.unsubTeam = fb.listen("teams/" + code, raw => {
    const t = fixTeam(raw);
    if (t) joinSeen(S.team, t);
    if (!t || !memberIds(t).length) {
      if (S.team || main.className !== "tvwait") waiting();
      return;
    }
    S.team = t;
    S.names = {};
    for (const [id, m] of Object.entries(t.members)) S.names[id] = m.name || tt("Climber");
    if (t.round.id !== S.ansRound) subAnswers(t.round.id);
    render();
  });
  beat();
  S.presTimer = setInterval(beat, 25000);
  WAKE.on();
  S.unsubPres = fb.listen(`presence/${code}`, p => {
    S.pres = p || {};
    updateOnline();
  });
}
function subAnswers(rid) {
  S.unsubAns?.();
  S.ansRound = rid;
  S.answers = {};
  S.unsubAns = fb.listen(`answers/${S.code}/${rid}`, a => {
    S.answers = a || {};
    if (S.team) render();
  });
}

// a climber's device takes its seat in the team's auth (teams made before the seats existed, or a climber who joined
// from an older version, take theirs the first time they open the team), so the rules let it write
function claimSeat(code, t) {
  const k = seatFor(t, S.uid),
    u = authId();
  if (!k || (t.auth?.[k]?.u === u && t.auth[k].p === S.uid) || S.claimed === code + u) return;
  S.claimed = code + u;
  fb.patch(`teams/${code}/auth/${k}`, { u, p: S.uid }).catch(() => (S.claimed = null));
}
