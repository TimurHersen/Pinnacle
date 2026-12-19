import { tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { $, S, asset, esc, memberIds } from "../core/base.js";
import { currentMap, progress } from "../rules/progress.js";
import { SMAP, smapDock, smapHtml, smapPlace } from "./summit-map.js";
import { SMD } from "./summit-map-draw.js";
import { dailyMtn, dayOf } from "../rules/questions.js";
import { chooseMountain, mapPick, pickMountain } from "../rules/actions.js";
import { PAD, TV } from "./lobby.js";
import { mayGo, summitCard } from "./summit-card.js";
import { fitMountainCard, mountainCard } from "./mountain-card.js";
import { ICON } from "./icons.js";
import { renderPanel } from "./render.js";
import { frameQ } from "./panels.js";
import { toolPopHtml, toolsHtml, wireToolPop, wireTools } from "./kit.js";
import { sfx } from "../audio/sfx.js";
import { goLobby } from "../net/session.js";
import { closeMenu, openMenu } from "./menu.js";
import { MUSIC } from "../audio/music.js";
import { RM } from "../scene/state.js";
import { SHEET_OUT } from "./sheet-motion.js";
// the map's panel: the mountains open on the map being looked at as cards (the climbed ones marked, the next step
// glowing), the picked one's details, the way to set off, and along the bottom the maps: collected, current, locked
export const viewMap = t => {
  const c = currentMap(t);
  if (S.mapView == null || S.mapCur !== c) {
    S.mapView = c;
    S.mapCur = c;
  }
  return (S.mapView = Math.max(0, Math.min(MAPS.length - 1, S.mapView)));
};
// look at another map: dir -1 or +1 (the painting slides that way)
export function lookMap(dir) {
  if (!S.team) return;
  const v = viewMap(S.team) + dir;
  if (v < 0 || v >= MAPS.length) return;
  S.mapView = v;
  S.mapSlide = dir;
  S.mapSlideSeen = dir;
  S.mapPop = null;
  sfx("page");
  if (typeof MUSIC !== "undefined" && MUSIC.map) MUSIC.map(v); // (each map has its own piece)
  S.panelKey = null;
  S.worldKey = null;
  renderPanel(S.team);
  renderWorld(S.team);
}
// the map's panel: on screens that show the map, nothing (you choose on the map itself); on a phone that's the big
// screen's controller, the next stop(s) as cards, and the way to set off
export function mapView(t) {
  if (!PAD()) return "";
  const r = t.round,
    votes = r.votes || {},
    ids = memberIds(t),
    mine = votes[S.uid]?.mtn;
  const mi = currentMap(t),
    M = MAPS[mi],
    P = progress(t, mi),
    next = P.done ? M.order : P.next ? [P.next] : [],
    pick = mapPick(t),
    m = pick && MOUNTAINS[pick],
    can = m && mayGo(t, pick);
  const card = k =>
    `<button class="route mcard ${mine === k ? "sel" : ""}" data-mtn="${k}">${summitCard(t, k)}</button>`;
  return frameQ(
    t,
    `<div class="qhead"><span>${esc(M.name)} · ${tt("Map {i} of {n}", { i: mi + 1, n: MAPS.length })}</span></div>
   <p class="qsub">${P.done ? tt("<b>Map complete.</b> Climb any mountain again.") : tt("<b>Next stop on the road.</b>")}</p>
   <div class="routes mts">${next.map(card).join("")}</div>
   ${can ? `<button class="btn rope" id="setOffBtn">${tt("Set off for {m}", { m: esc(m.name) })}</button>` : m ? `<p class="note">${tt("Waiting for your partner to choose {m} too.", { m: esc(m.name) })}</p>` : ""}
   ${(t.stats?.daily || {})[dayOf()] ? "" : `<button class="btn" id="padDaily">${tt("Daily climb: {m}", { m: esc(MOUNTAINS[dailyMtn(dayOf())].name) })}</button>`}`
  );
}
/* the map itself, while the team chooses: a card with a close-up of the map's painting, its stops on the mountain
   tops along one trail (js/ui/summit-map.js), the maps either side peeking in */
// every map painting, loaded and decoded once (on the first visit to the map), so switching maps never waits on one
const MAPIMG = {};
export function mapImg(src) {
  let im = MAPIMG[src];
  if (!im) {
    im = MAPIMG[src] = new Image();
    im.decoding = "async";
    im.src = asset(src);
    im.ready = (im.decode ? im.decode() : Promise.resolve()).catch(() => {});
  }
  return im;
}
function preloadMaps() {
  for (const M of MAPS) mapImg(M.art.tall.src);
}
export function renderWorld(t) {
  const el = $("#world");
  if (!el) return;
  const r = t && t.round,
    on = !!(r && r.phase === "map" && !PAD());
  // (leaving the map for the climb, it fades away over the scene rather than vanishing in one frame; coming back
  // to it meanwhile just stops the fade)
  const gone = () => {
    clearTimeout(S.worldOut);
    S.worldOut = 0;
    el.classList.remove("leaving");
    el.hidden = true;
    el.innerHTML = "";
    S.worldKey = null;
    S.mapPop = null;
    SMD.stop();
  };
  if (!on) {
    if (!el.hidden) {
      if (!t || RM.matches) gone();
      else if (!S.worldOut) {
        el.classList.add("leaving");
        S.worldOut = setTimeout(gone, 300);
      }
    }
    return;
  }
  if (S.worldOut) {
    clearTimeout(S.worldOut);
    S.worldOut = 0;
    el.classList.remove("leaving");
  }
  const votes = r.votes || {},
    ids = memberIds(t),
    pk = t.stats?.peaks || {},
    shape = "tall",
    mi = viewMap(t),
    key = JSON.stringify([votes, pk, ids, shape, mi, S.mapPop, t.look || {}, t.stats?.daily || {}]);
  if (el.hidden) {
    el.hidden = false;
    el.classList.remove("in");
    void el.offsetWidth;
    el.classList.add("in");
    preloadMaps();
  }
  if (S.worldKey !== key) {
    const fresh = S.worldMap !== mi || !el.querySelector(".wmap");
    S.worldKey = key;
    S.worldMap = mi;
    S.worldShape = shape;
    const M = MAPS[mi],
      PR = progress(t, mi),
      open = PR.open;
    if (fresh) {
      // (sliding to another map: the old card is kept for a moment, frozen, and slides away; only the card on show
      // is kept to slide out: any other left from a quick run of switches goes at once)
      const dir = S.mapSlide || 0,
        old = S.liveMap && S.liveMap.isConnected ? S.liveMap : el.querySelector(".wmap:last-of-type");
      el.querySelectorAll(".wmap").forEach(g => {
        if (g !== old) g.remove();
      });
      let ghost = null;
      if (dir && old && !RM.matches) {
        ghost = old;
        ghost.classList.add("wghost");
        ghost.querySelector(".smstops")?.remove();
        ghost.style.animation = "none";
        ghost.style.transition = "none";
      } else old?.remove();
      if (!el.querySelector(".wtools"))
        el.insertAdjacentHTML(
          "beforeend",
          `<div class="wlock" hidden></div><div class="wtools"></div><div class="wpop" hidden></div><div class="mcm" hidden></div>`
        );
      const box = document.createElement("div");
      box.className = `wmap smap ${open ? "" : "locked"}`;
      box.dataset.shape = shape;
      box.dataset.map = mi;
      box.innerHTML = smapHtml(t, mi);
      el.insertBefore(box, el.querySelector(".wlock"));
      S.liveMap = box;
      if (!(S.mapPop || "").startsWith("@")) S.mapPop = null;
      S.mapSlide = 0;
      SMAP.start(box, t, mi);
      if (ghost) {
        const W = box.offsetWidth + 40;
        box.style.animation = "none";
        box.style.transition = "none";
        box.style.transform = `translate3d(${dir * W}px,0,0)`;
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const ease = "transform .45s cubic-bezier(.22,.8,.25,1)";
            box.style.transition = ease;
            box.style.transform = "translate3d(0,0,0)";
            ghost.style.transition = ease + ",opacity .45s";
            ghost.style.transform = `translate3d(${-dir * W}px,0,0) scale(.9)`;
            ghost.style.opacity = "0";
            setTimeout(() => {
              ghost.remove();
              box.style.transition = "";
              box.style.transform = "";
            }, 470);
          })
        );
      } else {
        el.classList.remove("in");
        void el.offsetWidth;
        el.classList.add("in");
      }
    }
    SMAP.stops(S.liveMap, t, mi);
    // a map not reached yet: seen through, darker, under a lock
    const lk = el.querySelector(".wlock");
    lk.hidden = open;
    if (!open)
      lk.innerHTML = `<div class="wlplate">${ICON.flag}<b lang="en">${esc(M.name)}</b><span>${tt("Complete {map} to unlock", { map: esc(MAPS[mi - 1].name) })}</span></div>`;
    S.liveMap.classList.toggle("locked", !open);
    // (on the big screen the phones choose; it only shows the map)
    if (TV() && open) {
      lk.hidden = false;
      lk.innerHTML = `<div class="wlplate tvnote"><b>${tt("Choose on your phones")}</b><span>${PR.next ? tt("Next stop: {m}", { m: esc(MOUNTAINS[PR.next].name) }) : tt("Climb any mountain again.")}</span></div>`;
      lk.classList.add("tv");
    } else lk.classList.remove("tv");
    // (the daily climb, the kit and the climber are no longer a strip over the map, which the owner found
    // unnecessary: they open from the gear's menu, mapMenu below)
    el.querySelector(".wtools").innerHTML = "";
    if (fresh) {
      smapPlace();
      // (a short screen scrolls the card: it opens on the next stop)
      const nx = S.liveMap.querySelector(".smstop.nx");
      if (nx && el.scrollHeight > el.clientHeight + 4)
        el.scrollTop =
          nx.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - el.clientHeight / 2;
    }
    renderPop(t, mi, shape);
  }
}
// (the card's turns, taps and Back, wired from here: js/ui/summit-map.js can't import this file back; the rules tests
// load this file without it)
if (typeof SMAP !== "undefined")
  Object.assign(SMAP, { look: lookMap, open: k => openPop(k), back: () => goLobby(), menu: mapMenu });
// the gear's menu on the map: the team menu with the daily climb, the kit and the climber at its top; a tap on one
// closes the menu first, then opens it as the strip over the map used to
function mapMenu() {
  openMenu();
  const body = $("#menu .msheet .mbody");
  if (!body || TV() || !S.team) return;
  body.insertAdjacentHTML("afterbegin", `<div class="mtools">${toolsHtml(S.team)}</div>`);
  const tl = body.firstElementChild;
  tl.addEventListener("click", closeMenu, true);
  wireTools(tl);
}
// the confirm card on a banner: the mountain, its numbers and what it is, and the way to set off (or to choose it, if
// the partner leads this choice); a tap anywhere else on the map closes it
function openPop(k) {
  if (!S.team || TV()) return;
  sfx("pin");
  S.mapPop = S.mapPop === k ? null : k;
  S.worldKey = null;
  renderWorld(S.team);
}
function renderPop(t, mi, shape) {
  const el = $("#world .wpop");
  if (!el) return;
  const k = S.mapPop,
    m = k && MOUNTAINS[k];
  if (k && k[0] === "@" && typeof toolPopHtml === "function") {
    el.innerHTML = toolPopHtml(t, k);
    el.hidden = false;
    el.classList.add("tool");
    el.querySelector(".wpx").onclick = () => popAway();
    wireToolPop(el, k);
    placePop();
    return;
  }
  el.classList.remove("tool", "summit");
  el.hidden = true;
  // the mountain's card (js/ui/mountain-card.js): beside the map on a wide screen, else over it, the map blurred
  let mc = $("#world .mcm");
  if (!mc) {
    $("#world").insertAdjacentHTML("beforeend", `<div class="mcm" hidden></div>`);
    mc = $("#world .mcm");
  }
  if (!m || m.map !== mi) {
    mc.hidden = true;
    mc.innerHTML = "";
    smapDock();
    return;
  }
  // (it eases in when it opens, not each time the map is drawn again under it: a vote, the partner's pick)
  const fresh = mc.hidden || mc.dataset.k !== k;
  mc.dataset.k = k;
  mc.innerHTML = mountainCard(t, k);
  mc.hidden = false;
  // (on a wide screen it docks beside the map, the map moving aside for it: js/ui/summit-map.js)
  smapDock();
  mc.classList.toggle("in", fresh && !RM.matches);
  const card = mc.firstElementChild;
  fitMountainCard(card);
  mc.onclick = e => e.target === mc && popAway();
  card.querySelector(".mc-x").onclick = () => popAway();
  card.querySelector(".mc-back").onclick = () => popAway();
  card.querySelector("#popGo")?.addEventListener("click", () => {
    pickMountain(k);
    chooseMountain(k);
    S.mapPop = null;
  });
  card.querySelector("#popPick")?.addEventListener("click", () => pickMountain(k));
}
// the card eases out (a short fade and drop) before the map forgets it; a tap meanwhile just finishes it
export function popAway() {
  const mc = $("#world .mcm"),
    el = mc && !mc.hidden ? mc : $("#world .wpop"),
    done = () => {
      el?.classList.remove("out");
      S.mapPop = null;
      S.worldKey = null;
      if (S.team) renderWorld(S.team);
    };
  if (!el || el.hidden || RM.matches) return done();
  if (el.classList.contains("out")) return;
  sfx("back");
  el.classList.add("out");
  setTimeout(done, SHEET_OUT);
}
// (the mountain's card keeps its picture and climbers in whole screen pixels when the window changes size)
addEventListener("resize", () => fitMountainCard($("#world .mcm:not([hidden]) .mc-card")));
// (Escape closes the mountain's card)
addEventListener("keydown", e => {
  if (e.key === "Escape" && $("#world .mcm:not([hidden])")) popAway();
});
// (next to its banner: below it if there's room, else above; kept on the screen)
export function placePop() {
  const el = $("#world .wpop"),
    tool = (S.mapPop || "")[0] === "@",
    b = S.mapPop && $(tool ? `#world .wtool[data-k="${S.mapPop}"]` : `#world .smstop[data-mtn="${S.mapPop}"]`);
  if (!el || el.hidden || !b) return;
  const W = $("#world").getBoundingClientRect(),
    r = b.getBoundingClientRect(),
    w = Math.min(300, W.width - 24);
  el.style.width = w + "px";
  // (never taller than the map below the top bar: on a short screen, a phone on its side, it scrolls inside instead of
  // running off the bottom with its button out of reach)
  el.style.maxHeight = Math.max(160, W.height - 76) + "px";
  const h = el.offsetHeight;
  let x = r.left + r.width / 2 - w / 2 - W.left,
    y = r.bottom + 10 - W.top;
  if (y + h > W.height - 90) y = r.top - h - 10 - W.top;
  el.style.left = Math.max(12, Math.min(W.width - w - 12, x)) + "px";
  el.style.top = Math.max(64, Math.min(W.height - h - (h < W.height - 250 ? 100 : 12), y)) + "px";
}
