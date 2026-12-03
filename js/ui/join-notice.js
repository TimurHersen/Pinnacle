import { tt } from "../core/i18n.js";
import { LS } from "../core/store.js";
import { S, toast } from "../core/base.js";
import { TV } from "./lobby.js";
import { SIM } from "./menu.js";
import { buzz, sfx } from "../audio/sfx.js";
/* ---------- someone joins the rope team: everyone already on it hears about it at once (a word, a fanfare, a buzz).
   With the game in the background the tab's title blinks, and, where the player has allowed it, the phone shows a
   notification (only while the page is still open somewhere: there is no push server). ---------- */
export function joinSeen(was, t) {
  if (!was || was.code !== t.code || window.TEST) return;
  const fresh = Object.keys(t.members).filter(id => !was.members[id] && id !== S.uid && id !== SIM);
  if (!fresh.length) return;
  const name = (t.members[fresh[0]].name || tt("Your partner")).slice(0, 24),
    msg = TV() ? tt("{name} roped up!", { name }) : tt("{name} joined the rope! You can climb together now.", { name });
  toast(msg);
  sfx("fanfare");
  if (typeof buzz === "function") buzz("arrive");
  if (document.visibilityState === "hidden") {
    titleBlink(`${name} joined!`);
    if ("Notification" in window && Notification.permission === "granted") {
      const o = {
        body: tt("{name} joined {team}. Time to climb.", { name, team: t.name || tt("your rope team") }),
        icon: "assets/icon-192.png",
        tag: "join-" + t.code
      };
      (navigator.serviceWorker ? navigator.serviceWorker.getRegistration() : Promise.resolve(null))
        .then(r => (r ? r.showNotification("Pinnacle", o) : new Notification("Pinnacle", o)))
        .catch(() => {});
    }
  }
}
// (the title takes turns with the news until the player comes back)
function titleBlink(text) {
  const base = document.title.replace(/^● .*? · /, "");
  let on = false;
  clearInterval(titleBlink.t);
  titleBlink.t = setInterval(() => {
    on = !on;
    document.title = on ? `● ${text} · ${base}` : base;
  }, 1000);
  const back = () => {
    if (document.visibilityState !== "visible") return;
    clearInterval(titleBlink.t);
    document.title = base;
    document.removeEventListener("visibilitychange", back);
  };
  document.addEventListener("visibilitychange", back);
}
// (asked once, from a tap, and only where notifications exist; a "no" is never asked again)
export function askNotify() {
  if (!("Notification" in window) || Notification.permission !== "default" || LS.get("askedNotify", 0)) return;
  LS.set("askedNotify", 1);
  try {
    Notification.requestPermission().catch(() => {});
  } catch (e) {}
}
