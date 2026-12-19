import { tt } from "./core/i18n.js";
import { LS } from "./core/store.js";
import { $, S, fb, memberIds, toast } from "./core/base.js";
import { fixTeam, lens, posOf, stageOf } from "./rules/route.js";
import { renderWorld } from "./ui/map-panel.js";
import { setAllOpen } from "./rules/progress.js";
import { startPitch } from "./rules/actions.js";
import { renderLobby } from "./ui/lobby.js";
import { goLobby, openScreen, openTeam } from "./net/session.js";
import { openMenu } from "./ui/menu.js";
import { toggleRadio } from "./ui/radio.js";
import { tapNext } from "./ui/tips.js";
import { uiArtReady } from "./ui/ui-art.js";
import { charOf } from "./ui/climber-select.js";
import { FX } from "./scene/state.js";
import { artReady } from "./scene/climber-art.js";
import { DIR } from "./scene/director.js";
/* ============================== BOOT ============================== */
// the page's own words (index.html), in this phone's language
for (const [sel, attr, en] of [
  ["#privLink", null, "Privacy"],
  ["#boot", "aria-label", "Loading Pinnacle"],
  ["#topo", "aria-label", "A rope team climbing a granite cliff from base camp to the summit"],
  ["#radioBtn", "title", "Rope radio"],
  ["#radioBtn", "aria-label", "Rope radio"],
  ["#homeBtn", null, "Menu"],
  ["#pauseBtn", "title", "Menu"],
  ["#pauseBtn", "aria-label", "Menu"],
  ["#acctBtn", "title", "Account"],
  ["#acctBtn", "aria-label", "Sign in to save your progress"],
  ["#acctBub", null, "Sign in to save progress"],
  ["#sndBtn", "title", "Sound"],
  ["#sndBtn", "aria-label", "Sound"],
  ["#fsBtn", "title", "Fullscreen"],
  ["#fsBtn", "aria-label", "Fullscreen"],
  ["#conn", null, "Reconnecting…"]
]) {
  const el = $(sel);
  if (el) {
    if (attr) el.setAttribute(attr, tt(en));
    else el.textContent = tt(en);
  }
}
$("#homeBtn").onclick = () => (S.team ? openMenu() : goLobby()); // (in a climb: the menu, with the way out in it)
$("#radioBtn").onclick = () => toggleRadio();
// (the pause button at the climb's corner, after the owner's reference: it opens the same menu; the clock keeps
// running, as the owner decided 2026-12-16, since a shared pause would be a new rule)
$("#pauseBtn").onclick = () => S.team && openMenu();
{
  const fs = $("#fsBtn"),
    root = document.documentElement; // real fullscreen where the browser allows it
  if (!root.requestFullscreen) fs.hidden = true;
  else {
    fs.onclick = () =>
      document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen().catch(() => {});
    document.addEventListener("fullscreenchange", () =>
      fs.setAttribute("aria-pressed", document.fullscreenElement ? "true" : "false")
    );
  }
}
(function boot() {
  // test mode: a fixed test player, straight onto the test rope team
  // (with a big-screen or controller link in the address, test mode tries those instead)
  if (window.TEST && !/^#(tv|pad)-/.test(location.hash || "")) {
    S.uid = TEST.as;
    S.myName = TEST.name;
    document.title = `Pinnacle test · ${TEST.as.toUpperCase()}`;
    openTeam(TEST.code);
    return;
  }
  if (window.TEST) {
    S.uid = TEST.as;
    S.myName = TEST.name;
    S.myTeams = [];
  } else {
    S.uid = LS.get("pid", null);
    if (!S.uid) {
      const a = "abcdefghijkmnpqrstuvwxyz23456789";
      S.uid = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => a[b % 32]).join("");
      LS.set("pid", S.uid);
    }
    S.myName = LS.get("name", "");
    S.myTeams = LS.get("teams", []);
  }
  renderLobby();
  // a big screen opened on its link goes straight back to watching; a phone that scanned the screen's code becomes
  // a controller (straight in if it is already on that rope, otherwise after giving a name)
  const tv = /^#tv-([A-Z0-9]{6})$/.exec(location.hash || ""),
    pd = /^#pad-([A-Z0-9]{6})$/.exec(location.hash || "");
  if (tv) {
    openScreen(tv[1]);
    return;
  }
  if (pd) {
    S.wantPad = pd[1];
    fb.get("teams/" + pd[1])
      .then(v => {
        const t = fixTeam(v);
        if (t && t.members[S.uid]) openTeam(pd[1]);
        else renderLobby({ code: pd[1], name: t ? t.name : "the big screen", pad: true });
      })
      .catch(() => toast(tt("Couldn't reach the mountain. Check your connection.")));
    return;
  }
  const m = /^#t-([A-Z0-9]{6})$/.exec(location.hash || "");
  if (m)
    fb.get("teams/" + m[1])
      .then(v => {
        const t = fixTeam(v);
        if (t && t.members[S.uid]) openTeam(m[1]);
        // (an invite says who is waiting: whoever made the team, or else its first climber, with their climber's face)
        else if (t) {
          const ids = memberIds(t),
            by = t.members[t.createdBy] ? t.createdBy : ids[0];
          renderLobby({ code: m[1], name: t.name, by: by ? t.members[by].name : "", char: by ? charOf(t, by) : null });
        } else toast(tt("That invite link's rope team doesn't exist."));
      })
      .catch(() => toast(tt("Couldn't reach the mountain. Check your connection.")));
})();
// the loading screen lifts once the first picture can be shown whole: the title painting with its logo, or (opened
// straight onto a climb) the climb's art, and the windows' pictures are in (js/ui/ui-art.js); after eight seconds it
// lifts anyway
{
  const t0 = Date.now(),
    boot = $("#boot"),
    ready = () => {
      if (!uiArtReady()) return false;
      if (document.body.classList.contains("home")) {
        const bg = $("#menubg");
        return !!(bg && bg.dataset.ready === "1" && $("#home .tlogo img")?.complete);
      }
      return S.code ? artReady() : false;
    };
  const iv = setInterval(() => {
    if (!ready() && Date.now() - t0 < 8000) return;
    clearInterval(iv);
    if (boot) {
      boot.classList.add("out");
      setTimeout(() => boot.remove(), 400);
    }
  }, 80);
}
// the service worker (sw.js): installed once the game has loaded, never in test mode
// (once it runs, it is told this page's versions, so it drops cached files of older ones)
if ("serviceWorker" in navigator && !window.TEST && location.protocol === "https:")
  addEventListener("load", () =>
    navigator.serviceWorker
      .register("sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then(r => r.active?.postMessage({ sweep: [window.V, window.AV] }))
      .catch(() => {})
  );
// (test.html's "Open every map" switch: every map and mountain open, whatever the team has climbed)
if (window.TEST && /[?&]allmaps\b/.test(location.search)) setAllOpen(true);
// what test.html and the QA scripts (tools/qa) reach into the game for, from outside its modules
Object.assign(window, {
  S,
  FX,
  DIR,
  fb,
  posOf,
  memberIds,
  tapNext,
  openMenu,
  fixTeam,
  lens,
  stageOf,
  startPitch,
  setAllOpen,
  renderWorld
});
