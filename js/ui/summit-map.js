import { LANG, tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { $, S, asset, esc, memberIds } from "../core/base.js";
import { SUMMIT_MAPS } from "../data/summit-maps.js";
import { starsOf } from "../rules/route.js";
import { dayOf } from "../rules/questions.js";
import { mapOpen, progress, stopState } from "../rules/progress.js";
import { ICON, pix } from "./icons.js";
import { portrait } from "./portraits.js";
import { lookOf } from "./render.js";
import { openMenu } from "./menu.js";
import { TV } from "./lobby.js";
import { SMD } from "./summit-map-draw.js";
import { GAP, framing, setNeed } from "./summit-map-fit.js";
import { sfx } from "../audio/sfx.js";
import { RM } from "../scene/state.js";
/* ---------- the level map as a card (the owner's "Summit Map" reference, 2026-12-18: "zoom in on the map, forget the
   jeep, forget most of the stuff"): a close-up of the map's painting in a wooden frame, its name on a plaque over it,
   the stars won on this map top left and the menu's gear top right, Back at its foot. The stops sit on the mountain
   tops, each a paper card with its name and three stars (the next one glowing, with its flag; a padlock further on),
   and one trail of beads (js/ui/summit-map-draw.js) runs from card to card, into each at its middle (the owner's rule,
   2026-12-18: the circles always lead up to the card, then on from it to the next). The team's faces
   stand where it has got to. The maps either side are plank arrows beside it on a wide screen (a gold arrow on a phone held
   upright): tap one, or swipe the card, to go there.
   A tap on a stop squashes it, bursts sparkles and opens its summit card (js/ui/map-panel.js). ---------- */

const PAINT = { width: 384, height: 688 }; // every tall map painting's size
const src = mi => MAPS[mi].art.tall.src;

// the numbers of one map for this team: stops climbed in order, the next one's index, stars got of all
function mapState(t, mi) {
  const M = MAPS[mi],
    P = progress(t, mi);
  return {
    M,
    P,
    SM: SUMMIT_MAPS[M.id],
    done: P.pos + 1,
    next: P.next ? M.order.indexOf(P.next) : -1,
    got: M.order.reduce((a, k) => a + starsOf(t, k), 0),
    all: M.order.length * 3
  };
}

// the arrow to the next map (a phone, once that map is open): Back's arrow turned round, in the rewards' gold with
// a dark outline so it reads on any painting
const ARROW = `<svg class="px" viewBox="0 0 12 11" shape-rendering="crispEdges" aria-hidden="true"><path d="M5 0h1v1H5zM6 0h1v1H6zM7 0h1v1H7zM5 1h1v1H5zM7 1h1v1H7zM8 1h1v1H8zM5 2h1v1H5zM8 2h1v1H8zM9 2h1v1H9zM0 3h1v1H0zM1 3h1v1H1zM2 3h1v1H2zM3 3h1v1H3zM4 3h1v1H4zM5 3h1v1H5zM9 3h1v1H9zM10 3h1v1H10zM0 4h1v1H0zM10 4h1v1H10zM0 5h1v1H0zM10 5h1v1H10zM0 6h1v1H0zM10 6h1v1H10zM0 7h1v1H0zM1 7h1v1H1zM2 7h1v1H2zM3 7h1v1H3zM4 7h1v1H4zM5 7h1v1H5zM9 7h1v1H9zM10 7h1v1H10zM5 8h1v1H5zM8 8h1v1H8zM9 8h1v1H9zM5 9h1v1H5zM7 9h1v1H7zM8 9h1v1H8zM5 10h1v1H5zM6 10h1v1H6zM7 10h1v1H7z" fill="#3b1f07"/><path d="M6 2h1v1H6zM6 3h1v1H6zM7 3h1v1H7zM6 4h1v1H6zM7 4h1v1H7zM8 4h1v1H8zM1 5h1v1H1zM2 5h1v1H2zM3 5h1v1H3zM4 5h1v1H4zM5 5h1v1H5zM6 5h1v1H6zM7 5h1v1H7zM8 5h1v1H8zM9 5h1v1H9zM6 6h1v1H6zM7 6h1v1H7zM8 6h1v1H8zM6 7h1v1H6zM7 7h1v1H7zM6 8h1v1H6z" fill="#ffcf33"/><path d="M6 1h1v1H6zM7 2h1v1H7zM8 3h1v1H8zM1 4h1v1H1zM2 4h1v1H2zM3 4h1v1H3zM4 4h1v1H4zM5 4h1v1H5zM9 4h1v1H9z" fill="#fff6c8"/><path d="M1 6h1v1H1zM2 6h1v1H2zM3 6h1v1H3zM4 6h1v1H4zM5 6h1v1H5zM9 6h1v1H9zM8 7h1v1H8zM7 8h1v1H7zM6 9h1v1H6z" fill="#b5741c"/></svg>`;

// the menu's gear, in the icons' pixels
const GEAR = pix([
  "....kkk....",
  "..k.kgk.k..",
  ".kgkgGgkgk.",
  "..kgGGGgk..",
  "kkgGGkGGgkk",
  "kgGGk.kGGgk",
  "kkgGGkGGgkk",
  "..kgGGGgk..",
  ".kgkgGgkgk.",
  "..k.kgk.k..",
  "....kkk...."
]);

// three stars on a paper plaque: won in fat outlined gold, the rest flat taupe sunk into the paper (the owner's
// reference; art/tools/paperplaque.py draws them)
const paperStar = on => `<i class="smst ${on ? "on" : "off"}"></i>`;
const paperStars = n =>
  `<span class="srow" role="img" aria-label="${tt("{n} of 3 stars", { n })}">${[0, 1, 2].map(i => paperStar(i < n)).join("")}</span>`;

// the card's frame and fixed parts; the stops go in .smstops (smapStops), the picture in the canvas
export function smapHtml(t, mi) {
  const { M, got, all } = mapState(t, mi);
  return `<div class="smcard">
    <canvas class="smart" aria-hidden="true"></canvas>
    <div class="smstops"></div>
    <div class="smstar" role="img" aria-label="${tt("{i} of {n} stars", { i: got, n: all })}">${paperStar(true)}<b>${got}</b><small>/${all}</small></div>
    ${TV() ? "" : `<button class="smgear" type="button" aria-label="${tt("Menu")}">${GEAR}${(t.stats?.daily || {})[dayOf()] ? "" : `<i class="dot" aria-hidden="true"></i>`}</button>`}
    ${!TV() && mi + 1 < MAPS.length && mapOpen(t, mi + 1) ? `<button class="smnext" type="button" aria-label="${tt("Next map: {m}", { m: MAPS[mi + 1].name })}">${ARROW}</button>` : ""}
    ${TV() ? "" : `<button class="smback" id="mapBack" type="button"><svg class="px" viewBox="0 0 10 9" shape-rendering="crispEdges" aria-hidden="true"><path d="M4 0h1v1H4zM3 1h2v1H3zM2 2h3v1H2zM1 3h9v3H1zM2 6h3v1H2zM3 7h2v1H3zM4 8h1v1H4z" fill="currentColor"/></svg>${tt("Back")}</button>`}
  </div>
  <h2 class="smtitle"><b lang="en">${esc(M.name)}</b><small>${tt("Map {i} of {n}", { i: mi + 1, n: MAPS.length })} · ${M.theme ? tt(M.theme + " questions") : tt("Every kind of question")}</small></h2>`;
}

// the stops: a mark and a plaque each, the team's faces at the last one climbed (or the trail's foot)
export function smapStops(t, mi) {
  const { M, P } = mapState(t, mi),
    votes = t.round?.votes || {},
    ids = memberIds(t);
  const stops = M.order
    .map((k, i) => {
      const m = MOUNTAINS[k],
        s = stopState(t, k),
        cls = { done: "dn", next: "nx", open: "op", locked: "lk" }[s],
        sel = votes[S.uid]?.mtn === k || S.mapPop === k,
        picked = ids.filter(id => votes[id]?.mtn === k).length,
        // (every card the same: its name and three stars, grey until won; the next stop glows, one further on is
        // greyed a little; a badge at the top right corner, a tick once climbed, a padlock until open: the owner's
        // reference, 2026-12-18)
        sub = paperStars(starsOf(t, k)),
        aria =
          m.name +
          ", " +
          { done: tt("climbed"), next: tt("next stop"), open: tt("behind you"), locked: tt("further along the road") }[
            s
          ];
      return `<button class="smstop ${cls} ${s === "done" || s === "locked" ? "bdg" : ""} ${sel ? "sel" : ""} ${m.final ? "fin" : ""} ${picked ? "pk" : ""}" data-mtn="${k}" data-i="${i}" ${TV() ? "disabled" : ""} aria-label="${esc(aria)}"><span class="smplate"><b lang="en">${esc(m.name)}</b>${sub}${s === "done" || s === "locked" ? `<i class="smbadge ${s === "done" ? "ok" : "lk"}" aria-hidden="true"></i>` : ""}</span></button>`;
    })
    .join("");
  const faces = ids
    .map(id => `<img src="${portrait(lookOf(t, id))}" alt="" class="${id === S.uid ? "me" : ""}">`)
    .join("");
  return `${stops}<span class="smteam" data-at="${P.pos}" aria-hidden="true">${faces}</span>`;
}

// the card's size from the room the map has: as tall as it fits, a portrait shape; then every stop and plaque placed
// on the picture. Three layouts (the owner, T10 of the redesign, 2026-12-18): a phone held upright, the map fills the
// screen; a phone on its side, the card fills the height and its name, stars, gear and Back stand beside it; a
// computer, the card fills the height under its name, its stop cards larger. On both wide ones the maps either side
// are plank arrows beside the card, and the mountain's card docks beside the map where there is room (smapDock).
export function smapPlace() {
  // (also called once the tools are in, as the card goes under them)
  const W = $("#world"),
    box = S.liveMap,
    card = box?.querySelector(".smcard");
  if (!W || !card) return;
  const R = W.getBoundingClientRect(),
    // (a phone held upright: the map fills the screen, no frame; the owner, 2026-12-18)
    full = R.width < 600 && R.height >= 560,
    short = !full && R.height < 560,
    tools = W.querySelector(".wtools"),
    tb = tools && tools.offsetHeight ? tools.getBoundingClientRect().bottom - R.top : 0,
    top = full ? 0 : short ? 10 : Math.round(Math.max(tb, 52)),
    foot = short ? 10 : 34,
    // (a computer keeps room either side for the plank arrows; a phone on its side for the plates and planks)
    side = short ? 190 : 250,
    h = full ? Math.round(R.height) : Math.round(R.height - top - foot),
    w = full ? Math.round(R.width) : Math.round(Math.min(R.width - 2 * side, h * (short ? 0.74 : 0.66), 620));
  W.classList.toggle("smfull", full);
  W.classList.toggle("smshort", short);
  W.classList.toggle("smwide", !full && !short);
  FRAME = full ? 0 : 12;
  W.style.setProperty("--smw", w + "px");
  W.style.setProperty("--smh", h + "px");
  W.style.setProperty("--smtop", top + "px");
  W.style.setProperty("--smend", top + h + foot + "px");
  smapDock();
  const mi = +box.dataset.map,
    SM = SUMMIT_MAPS[MAPS[mi].id];
  // (the camera frames the painting so every card fits just above its summit: their sizes and the plates round the
  // edges, measured first; js/ui/summit-map-fit.js)
  setNeed(measure(box, SM));
  const F = framing(SM, PAINT, w - 2 * FRAME, h - 2 * FRAME);
  W.style.setProperty("--smps", (F.k / F.dpr).toFixed(4));
  W.style.setProperty("--smbg", `url("${new URL(asset(src(mi)), location.href).href}")`);
  placeStops(box, w, h);
  SMD.resize();
  placeSides();
}

// each stop's card size, and where the plates round the card's edges are, from the picture's top left corner
function measure(box, SM) {
  const card = box.querySelector(".smcard").getBoundingClientRect(),
    cards = {};
  for (const b of box.querySelectorAll(".smstop")) {
    const pl = b.querySelector(".smplate");
    // (a card with a badge needs the badge's room too: above it, and past its right side)
    const bd = b.querySelector(".smbadge") ? 1 : 0;
    cards[b.dataset.mtn] = [pl.offsetWidth, pl.offsetHeight + bd * BADGE_UP, bd * BADGE_OUT];
  }
  const keep = [...box.querySelectorAll(".smtitle,.smstar,.smgear,.smback,.smnext")]
    .map(e => e.getBoundingClientRect())
    .filter(r => r.width)
    .map(r => [r.left - card.left - FRAME - 3, r.top - card.top - FRAME - 3, r.width + 6, r.height + 6]);
  return { SM, cards, keep };
}

function placeStops(box, w, h) {
  const mi = +box.dataset.map,
    SM = SUMMIT_MAPS[MAPS[mi].id],
    F = framing(SM, PAINT, w - 2 * FRAME, h - 2 * FRAME),
    at = p => [((p[0] - F.vx) * F.k) / F.dpr, ((p[1] - F.vy) * F.k) / F.dpr],
    iw = w - 2 * FRAME,
    ih = h - 2 * FRAME,
    card = box.querySelector(".smcard").getBoundingClientRect(),
    // (what a plaque must keep off: the card's own plates, and the plaques placed before it)
    taken = [...box.querySelectorAll(".smtitle,.smstar,.smgear,.smback,.smnext")].map(e => {
      const r = e.getBoundingClientRect();
      return [r.left - card.left - FRAME, r.top - card.top - FRAME, r.width, r.height];
    }),
    stops = [...box.querySelectorAll(".smstop")].map(b => {
      const [x, y] = at(SM.stops[b.dataset.mtn]);
      b.style.left = Math.round(x) + "px";
      b.style.top = Math.round(y) + "px";
      return { b, x, y };
    });
  const over = (a, r) =>
    Math.max(0, Math.min(a[0] + a[2], r[0] + r[2]) - Math.max(a[0], r[0])) *
    Math.max(0, Math.min(a[1] + a[3], r[1] + r[3]) - Math.max(a[1], r[1]));
  // each plaque just above its summit, centred on it, the peak showing under it (the owner, 2026-12-18); where that
  // is taken or off the picture, a little to a side, higher, beside the peak or under it, whichever covers least and
  // never the summit itself; the next stop's first, then from the summit down. (Were the trail turned back on, it is
  // drawn into the middle of each plaque wherever it went.)
  const plates = [],
    mids = {},
    order = [...stops].sort((p, q) => q.b.classList.contains("nx") - p.b.classList.contains("nx") || p.y - q.y);
  for (const { b, x, y } of order) {
    const pl = b.querySelector(".smplate"),
      pw = pl.offsetWidth,
      ph = pl.offsetHeight,
      up = y - GAP - ph,
      tries = [
        [x - pw / 2, up],
        [x - pw * 0.75, up],
        [x - pw * 0.25, up],
        [x - pw * 1.05, up],
        [x + pw * 0.05, up],
        [x - pw / 2, up - ph * 0.7],
        [x - pw - GAP * 3, y - ph / 2],
        [x + GAP * 3, y - ph / 2],
        [x - pw / 2, y + GAP * 3]
      ],
      // (the summit, kept clear)
      peak = [x - 6, y - 2, 12, 12];
    let best = null;
    tries.forEach(([tx, ty], n) => {
      // (kept inside the card)
      const rx = Math.max(4, Math.min(iw - pw - 4 - (b.querySelector(".smbadge") ? BADGE_OUT : 0), tx)),
        ry = Math.max(4, Math.min(ih - ph - 4, ty)),
        r = [rx, ry, pw, ph],
        cost = taken.reduce((c, q) => c + over(r, q), 0) + (over(r, peak) ? 5000 : 0) + n * 40;
      if (!best || cost < best.cost) best = { cost, rx, ry, r };
    });
    taken.push(best.r);
    plates.push(best.r);
    mids[b.dataset.i] = [best.rx + pw / 2, best.ry + ph / 2];
    pl.style.left = Math.round(best.rx - x) + "px";
    pl.style.top = Math.round(best.ry - y) + "px";
    // (the badge sits in the card, pinned to its top right corner by css/summit-map-stops.css, so it is in the same
    // place on every card whatever its size)
  }
  SMD.cover(plates, mids, SM);
  // the team's faces by the stop it climbed last (or the trail's foot), where they cover least
  const team = box.querySelector(".smteam");
  if (team) {
    const i = +team.dataset.at,
      fw = team.offsetWidth,
      fh = team.offsetHeight,
      // (beside that stop's card, or round the trail's foot)
      [x0, y0, w0, h0] = i >= 0 ? plates[order.findIndex(o => +o.b.dataset.i === i)] : [...at(SM.start), 0, 0];
    let best = null;
    [
      [x0 - fw - 4, y0 + h0 / 2 - fh / 2],
      [x0 + w0 + 4, y0 + h0 / 2 - fh / 2],
      [x0 + w0 / 2 - fw / 2, y0 - fh - 4],
      [x0 + w0 / 2 - fw / 2, y0 + h0 + 4]
    ].forEach(([tx, ty], n) => {
      const rx = Math.max(2, Math.min(iw - fw - 2, tx)),
        ry = Math.max(2, Math.min(ih - fh - 2, ty)),
        cost = taken.reduce((c, q) => c + over([rx, ry, fw, fh], q), 0) + n * 30;
      if (!best || cost < best.cost) best = { cost, rx, ry };
    });
    team.style.left = Math.round(best.rx) + "px";
    team.style.top = Math.round(best.ry) + "px";
  }
}
// the corner badge sticks out past the card's top and right edges by this much (css px, css/summit-map-stops.css)
const BADGE_UP = 14,
  BADGE_OUT = 16;
let FRAME = 12; // the wooden frame's width (css/summit-map.css), none when the map fills a phone's screen

// where the map stands across the screen: centred, or, while a mountain's card is open on a wide screen with room for
// both, moved left so the two stand side by side (the card in .mcm, js/ui/map-panel.js; css/map-card-dock.css)
const DOCK_GAP = 24;
export function smapDock() {
  const W = $("#world");
  if (!W || !S.liveMap?.querySelector(".smcard")) return;
  const vw = W.clientWidth,
    vh = W.clientHeight,
    w = parseFloat(W.style.getPropertyValue("--smw")) || 0,
    mc = W.querySelector(".mcm:not([hidden])"),
    short = W.classList.contains("smshort"),
    // (the mountain's card 500 wide at most, or as wide as lets it stand whole in the screen's height: it is about 1.68
    // times as tall as it is wide; and room past its right side for its close button)
    cw = Math.round(Math.min(500, (vh - 24) / 1.68)),
    dock = !!mc && !W.classList.contains("smfull") && !short && vw >= w + DOCK_GAP + cw + 48;
  W.classList.toggle("smdock", dock);
  const x = dock ? Math.round((vw - w - DOCK_GAP - cw) / 2) : Math.round((vw - w) / 2);
  W.style.setProperty("--smx", x + "px");
  W.style.setProperty("--mcx", x + w + DOCK_GAP + "px");
  W.style.setProperty("--mcw", cw + "px");
}

// the maps either side: a plank arrow beside the card with the map's name, greyed with a padlock on one not reached
// (a phone held upright has the gold arrow on the picture instead, css/summit-map.css)
function placeSides() {
  const W = $("#world"),
    mi = +(S.liveMap?.dataset.map ?? -1);
  if (!W || mi < 0) return;
  for (const d of [-1, 1]) {
    const j = mi + d,
      cls = d < 0 ? "l" : "r";
    let el = W.querySelector(`.smside.${cls}`);
    if (j < 0 || j >= MAPS.length || TV()) {
      el?.remove();
      continue;
    }
    if (!el) {
      el = document.createElement("button");
      el.type = "button";
      el.className = `smside mplank ${cls}`;
      W.insertBefore(el, W.firstChild);
    }
    const open = !!S.team && mapOpen(S.team, j),
      key = j + (open ? "o" : "l") + LANG;
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.classList.toggle("lk", !open);
      el.setAttribute(
        "aria-label",
        tt(d < 0 ? "Previous map: {m}" : "Next map: {m}", { m: MAPS[j].name }) + (open ? "" : ", " + tt("Locked"))
      );
      const name = `<span><b lang="en">${esc(MAPS[j].name)}</b><small>${tt("Map {i} of {n}", { i: j + 1, n: MAPS.length })}</small></span>`,
        mark = open ? ARROW : `<i class="smlk">${ICON.lock || ""}</i>`;
      el.innerHTML = d < 0 ? mark + name : name + mark;
    }
    el.onclick = e => {
      e.stopPropagation();
      sfx("pop");
      SMAP.look?.(d);
    };
  }
}

// set up a card just put on the page: the picture, the taps on its stops, the gear, Back and swiping
export const SMAP = {
  look: null, // (js/ui/map-panel.js's lookMap; set there, as this file can't import it back)
  open: null, // (opens a stop's summit card)
  back: null,
  start(box, t, mi) {
    const st = mapState(t, mi),
      seen = (S.smapSeen ||= {}),
      from = seen[mi];
    seen[mi] = st.done;
    smapPlace();
    SMD.start(box.querySelector(".smart"), st.SM, st.M.order, src(mi), {
      done: st.done,
      next: st.next,
      night: st.M.id === "aurora",
      fillFrom: from,
      onFill: i => {
        sfx("shimmer");
        const b = box.querySelector(`.smstop[data-i="${i}"]`);
        b?.classList.remove("pop");
        void b?.offsetWidth;
        b?.classList.add("pop");
      }
    });
    const gear = box.querySelector(".smgear");
    if (gear)
      gear.onclick = e => {
        e.stopPropagation();
        sfx("pop");
        (SMAP.menu || openMenu)();
      };
    const nx = box.querySelector(".smnext");
    if (nx)
      nx.onclick = e => {
        e.stopPropagation();
        sfx("pop");
        SMAP.look?.(1);
      };
    const bk = box.querySelector(".smback");
    if (bk)
      bk.onclick = e => {
        e.stopPropagation();
        sfx("back");
        SMAP.back?.();
      };
    swipe(box.querySelector(".smcard"));
  },
  // the stops' marks and plaques again (a vote, a pick), then their taps
  stops(box, t, mi) {
    box.querySelector(".smstops").innerHTML = smapStops(t, mi);
    const c = box.querySelector(".smcard");
    placeStops(box, c.offsetWidth, c.offsetHeight);
    box.querySelectorAll(".smstop").forEach(b => {
      b.onclick = e => {
        e.stopPropagation();
        if (swiped) return;
        const k = b.dataset.mtn,
          i = +b.dataset.i,
          lk = b.classList.contains("lk");
        b.classList.remove("pop", "no");
        void b.offsetWidth;
        // (a stop further on shakes its padlock; its card still says what opens it)
        b.classList.add(lk ? "no" : "pop");
        // the next stop: the grey beads from the team's place light up to it one by one, ticking, then its card
        if (SMD.trail && b.classList.contains("nx") && S.mapPop !== k) return SMD.light(i, () => SMAP.open?.(k));
        if (!lk) SMD.burst(i);
        sfx(lk ? "lock" : "pin");
        setTimeout(() => SMAP.open?.(k), RM.matches ? 0 : 140);
      };
    });
    // (the trail stays lit to the next stop while its card is open or someone has chosen it; otherwise grey again)
    const nx = box.querySelector(".smstop.nx");
    SMD.setLit(nx && (nx.classList.contains("sel") || nx.classList.contains("pk")) ? +nx.dataset.i : -1);
  }
};

// a swipe across the card turns to the map that way (a tap stays a tap)
let swiped = false;
function swipe(el) {
  if (!el) return;
  let x0 = 0,
    y0 = 0,
    on = false;
  el.onpointerdown = e => {
    on = true;
    swiped = false;
    x0 = e.clientX;
    y0 = e.clientY;
  };
  el.onpointerup = el.onpointercancel = e => {
    if (!on) return;
    on = false;
    const dx = e.clientX - x0,
      dy = e.clientY - y0;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      swiped = true;
      setTimeout(() => (swiped = false), 60);
      SMAP.look?.(dx < 0 ? 1 : -1);
    }
  };
}

addEventListener("resize", () => {
  if (S.liveMap?.isConnected && S.liveMap.querySelector(".smcard")) smapPlace();
});
