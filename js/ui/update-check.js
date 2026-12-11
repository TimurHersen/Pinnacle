// A newer version of the game: a tab left open, or the installed app, keeps running the code it loaded, so it checks
// now and then (every ten minutes, and when the player comes back to it) whether the page on the server names a newer
// version (window.V in index.html) and, if so, offers a reload in a bar at the top. It never reloads by itself: the
// player may be in the middle of a question. The climb is kept on the team, so a reload carries on where it was.
import { tt } from "../core/i18n.js";
import { sfx } from "../audio/sfx.js";

const EVERY = 10 * 60000;
let last = 0,
  shown = false;
// (?vcheck: the service worker lets this through to the network and doesn't keep it)
async function check() {
  if (shown || window.TEST || !window.V || document.hidden || Date.now() - last < 60000) return;
  last = Date.now();
  try {
    const html = await (await fetch("index.html?vcheck=" + Date.now(), { cache: "no-store" })).text(),
      m = /window\.V="([^"]+)"/.exec(html);
    if (m && m[1] !== window.V) offer();
  } catch (e) {}
}
function offer() {
  shown = true;
  const b = document.createElement("div");
  b.className = "upbar";
  b.setAttribute("role", "status");
  b.innerHTML = `<span>${tt("A new version of Pinnacle is ready.")}</span><button class="btn rope" id="upGo">${tt("Reload")}</button><button class="btn ghost" id="upLater">${tt("Later")}</button>`;
  document.body.appendChild(b);
  b.querySelector("#upGo").onclick = () => location.reload();
  b.querySelector("#upLater").onclick = () => {
    sfx("back");
    b.remove();
    // (asked again in an hour)
    setTimeout(() => (shown = false), 60 * 60000);
  };
}
setInterval(check, EVERY);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) check();
});
