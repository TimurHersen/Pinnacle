import { LANG, LANGS, setLang, tt } from "../core/i18n.js";
import { LS } from "../core/store.js";
import { $, toast } from "../core/base.js";
import { resetTips } from "./tips.js";
import { SND, sfx, sndVolumes } from "../audio/sfx.js";
import { MUSIC } from "../audio/music.js";
/* ============================== LOBBY ============================== */
// the settings rows (title screen and the climb's menu): each button mirrors its switch and flips it on a click
/* ---------- getting the app: Pinnacle installs from the browser (manifest + sw.js). Chrome, Edge and Android offer an
   install prompt, kept here until the player asks for it; Safari on iPhone and iPad has none, so the card shows its two
   steps instead. Once it's installed (or opened from the home screen) the menu item goes. ---------- */
export const APP = {
  evt: null,
  installed: () =>
    LS.get("installed", 0) === 1 ||
    ["standalone", "fullscreen"].some(m => matchMedia(`(display-mode: ${m})`).matches) ||
    navigator.standalone === true,
  ios: () =>
    /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
};
addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  APP.evt = e;
  appSync();
});
addEventListener("appinstalled", () => {
  APP.evt = null;
  LS.set("installed", 1);
  appSync();
  toast(tt("Pinnacle is on your home screen."));
});
const SHARE_ICON = `<svg class="shareic" viewBox="0 0 16 18" aria-hidden="true"><path d="M8 1v10M4.5 4.5 8 1l3.5 3.5M5 7H2v10h12V7h-3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;
export function appHtml() {
  if (APP.installed())
    return `<p class="note">${tt("Pinnacle is installed. Open it from your home screen for the full-screen game.")}</p>`;
  const why = `<p class="note">${tt("Put Pinnacle on your home screen: it opens full screen like any other app, starts faster and copes with a weak connection. Nothing to download from a store.")}</p>`;
  if (APP.evt) return why + `<button class="btn rope" id="appInstall" type="button">${tt("Install Pinnacle")}</button>`;
  if (APP.ios())
    return (
      why +
      `<ol class="appsteps"><li>${tt("Tap <b>Share</b> {icon} in Safari's toolbar.", { icon: SHARE_ICON })}</li><li>${tt("Choose <b>Add to Home Screen</b>, then <b>Add</b>.")}</li></ol>
    <p class="note">${tt("On iPhone this works in Safari: open the game there first if you're in another browser.")}</p>`
    );
  return (
    why +
    `<ol class="appsteps"><li>${tt("Open your browser's menu (<b>⋮</b> or <b>⋯</b>).")}</li><li>${tt("Choose <b>Install app</b> or <b>Add to Home screen</b>.")}</li></ol>`
  );
}
function appSync() {
  const b = $("#appBody");
  if (b) b.innerHTML = appHtml();
}
document.addEventListener("click", async e => {
  if (!e.target.closest || !e.target.closest("#appInstall") || !APP.evt) return;
  sfx("pop");
  const ev = APP.evt;
  APP.evt = null;
  try {
    await ev.prompt();
    const c = await ev.userChoice;
    if (c && c.outcome === "accepted") LS.set("installed", 1);
  } catch (err) {}
  appSync();
});

// Text size: the panels (the question and its answers, the menus, the game screens) at a larger scale, for players who
// find the pixel lettering small. The climb's own picture keeps its size. Kept on this device.
export const TEXT_SIZES = [1, 1.15, 1.3];
const TS_NAME = ["Normal", "Large", "Larger"];
export const textSize = () => Math.max(0, Math.min(TEXT_SIZES.length - 1, LS.get("textSize", 0) | 0));
export function applyTextSize() {
  const k = TEXT_SIZES[textSize()],
    h = document.documentElement;
  if (!h?.style) return;
  h.style.setProperty("--ts", k);
  if (k > 1) h.dataset.ts = "";
  else delete h.dataset.ts;
}
applyTextSize();
// (in four groups under small ruled headings, redesign T07: Game, Sound, Display, Help; the title's Settings passes
// its links to How to play and Get the app for Help, the team menu has none)
export function settingsHtml(help = "") {
  const g = n => `<h4 class="sgroup">${n}</h4>`;
  return `${g(tt("Game"))}<div class="setrow"><label for="langSel">${tt("Language")}</label><select id="langSel" class="langsel">${LANGS.map(l => `<option value="${l.id}" ${l.id === LANG ? "selected" : ""}>${l.name}</option>`).join("")}</select></div>
  <div class="setrow">${tt("Tips")} <button class="btn ghost" data-set="tips">${tt("Show again")}</button></div>
  ${g(tt("Sound"))}<div class="setrow">${tt("Sound effects")} <button class="btn ghost" data-set="snd"></button></div>
  <div class="setrow">${tt("Music")} <button class="btn ghost" data-set="mus"></button></div>
  <div class="setrow vol"><label for="volFx">${tt("Effects volume")}</label><input type="range" id="volFx" min="0" max="100" step="5" value="${Math.round(LS.get("sfxVol", 1) * 100)}"></div>
  <div class="setrow vol"><label for="volMu">${tt("Music volume")}</label><input type="range" id="volMu" min="0" max="100" step="5" value="${Math.round(LS.get("musicVol", 1) * 100)}"></div>
  <div class="setrow vol"><label for="volAmb">${tt("Ambience volume")}</label><input type="range" id="volAmb" min="0" max="100" step="5" value="${Math.round(LS.get("ambVol", 1) * 100)}"></div>
  ${g(tt("Display"))}<div class="setrow">${tt("Text size")} <span class="tsrow">${TEXT_SIZES.map((k, i) => `<button class="btn ghost" data-ts="${i}" aria-pressed="${i === textSize()}" aria-label="${tt(TS_NAME[i])}">${["A", "A+", "A++"][i]}</button>`).join("")}</span></div>
  ${document.documentElement.requestFullscreen ? `<div class="setrow">${tt("Fullscreen")} <button class="btn ghost" data-set="fs"></button></div>` : ""}
  ${g(tt("Help"))}${help}<div class="setrow">${tt("Privacy")} <a class="btn ghost" href="privacy.html" target="_blank" rel="noopener">${tt("Read")}</a></div>`;
}
// (changing the language reloads the game in it; the climb carries on where it was)
document.addEventListener("change", e => {
  if (e.target && e.target.id === "langSel") setLang(e.target.value);
});
// a line of the expedition log: kept in English in the team, which both phones read, with the phrase and its parts,
// so each phone can show it in its own language (older lines have only the English text)
export const logLine = (k, v) => ({ at: Date.now(), text: k.replace(/\{(\w+)\}/g, (m, x) => v[x]), k, v });
export const logText = l => {
  if (l.k === "@round" && l.parts)
    return tt(l.cat) + ": " + l.parts.map(([n, w]) => tt("{name} " + w, { name: n })).join(", ") + ".";
  if (!l.k) return l.text;
  const v = { ...l.v };
  if (v.camp) v.camp = tt(v.camp);
  if (v.gear) v.gear = tt(v.gear);
  if (v.label) v.label = tt(v.label);
  return tt(l.k, v);
};
export function syncSettings() {
  document.querySelectorAll("[data-ts]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.ts === textSize()));
  document.querySelectorAll("[data-set]").forEach(b => {
    const k = b.dataset.set;
    if (k === "tips") return;
    b.textContent = (k === "snd" ? SND.on : k === "mus" ? MUSIC.on : !!document.fullscreenElement)
      ? tt("On")
      : tt("Off");
  });
}
// (the volume sliders: saved, and heard at once; a tick of the effects while sliding so the level can be judged)
const VOL = { volFx: "sfxVol", volMu: "musicVol", volAmb: "ambVol" };
document.addEventListener("input", e => {
  const id = e.target && e.target.id;
  if (!VOL[id]) return;
  const v = Math.max(0, Math.min(1, e.target.value / 100));
  LS.set(VOL[id], v);
  if (typeof sndVolumes === "function") sndVolumes();
  if (id === "volFx") sfx("pop");
});
document.addEventListener("click", e => {
  const t = e.target.closest && e.target.closest("[data-ts]");
  if (t) {
    LS.set("textSize", +t.dataset.ts);
    applyTextSize();
    syncSettings();
    sfx("pop");
    return;
  }
  const b = e.target.closest && e.target.closest("[data-set]");
  if (!b) return;
  const k = b.dataset.set;
  if (k === "tips") {
    resetTips();
    return;
  }
  if (k === "snd") $("#sndBtn").click();
  else if (k === "mus") MUSIC.toggle();
  else $("#fsBtn").click();
  syncSettings();
  // (a switch's click: up going on, down going off)
  const on = k === "snd" ? SND.on : k === "mus" ? MUSIC.on : !document.fullscreenElement;
  sfx(on ? "toggleon" : "toggleoff");
});
document.addEventListener("fullscreenchange", syncSettings);
