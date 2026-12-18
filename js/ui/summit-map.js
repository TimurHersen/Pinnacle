import { tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { $, S, asset, esc, memberIds } from "../core/base.js";
import { SUMMIT_MAPS } from "../data/summit-maps.js";
import { starsOf } from "../rules/route.js";
import { mapOpen, progress, stopState } from "../rules/progress.js";
import { ICON, pix } from "./icons.js";
import { portrait } from "./portraits.js";
import { lookOf } from "./render.js";
import { openMenu } from "./menu.js";
import { TV } from "./lobby.js";
import { SMD, beadsOf, framing } from "./summit-map-draw.js";
import { sfx } from "../audio/sfx.js";
import { RM } from "../scene/state.js";
/* ---------- the level map as a card (the owner's "Summit Map" reference, 2026-12-18: "zoom in on the map, forget the
   jeep, forget most of the stuff"): a close-up of the map's painting in a wooden frame, its name on a plaque over it,
   the stars won on this map top left and the menu's gear top right, Back at its foot. The stops sit on the mountain
   tops along one trail of pebbles (drawn by js/ui/summit-map-draw.js), each a round mark (a gold star climbed, the
   next one glowing with its flag, a padlock further on) and a plaque with its name and three stars. The team's faces
   stand where it has got to. The maps either side peek in at the edges: tap one, or swipe the card, to go there.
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
    ${TV() ? "" : `<button class="smgear" type="button" aria-label="${tt("Menu")}">${GEAR}</button>`}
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
        mark = s === "done" ? "" : s === "locked" ? ICON.lock || "" : ICON.flag,
        sub =
          s === "next"
            ? `<small>${m.final ? tt("Summit") : tt("Next stop")}</small>`
            : s === "locked"
              ? ""
              : paperStars(starsOf(t, k)),
        aria =
          m.name +
          ", " +
          { done: tt("climbed"), next: tt("next stop"), open: tt("behind you"), locked: tt("further along the road") }[
            s
          ];
      return `<button class="smstop ${cls} ${sel ? "sel" : ""} ${m.final ? "fin" : ""} ${picked ? "pk" : ""}" data-mtn="${k}" data-i="${i}" ${TV() ? "disabled" : ""} aria-label="${esc(aria)}"><span class="smnode" aria-hidden="true">${mark}</span><span class="smplate"><b lang="en">${esc(m.name)}</b>${sub}</span></button>`;
    })
    .join("");
  const faces = ids
    .map(id => `<img src="${portrait(lookOf(t, id))}" alt="" class="${id === S.uid ? "me" : ""}">`)
    .join("");
  return `${stops}<span class="smteam" data-at="${P.pos}" aria-hidden="true">${faces}</span>`;
}

// the card's size from the room the map has: as tall as it fits under the tools, a portrait shape, the maps either
// side peeking in at the edges; then every stop and plaque placed on the picture
export function smapPlace() {
  // (also called once the tools are in, as the card goes under them)
  const W = $("#world"),
    box = S.liveMap,
    card = box?.querySelector(".smcard");
  if (!W || !card) return;
  const R = W.getBoundingClientRect(),
    tools = W.querySelector(".wtools"),
    tb = tools && tools.offsetHeight ? tools.getBoundingClientRect().bottom - R.top : 0,
    short = R.height < 560,
    top = Math.round(Math.max(tb + (R.width < 600 ? 40 : 0), short ? 44 : 52)),
    foot = 34,
    peek = R.width < 600 ? 14 : 70,
    // (on a short screen, a phone on its side, the card keeps its upright shape and the map scrolls down it)
    h = Math.round(Math.max(R.height - top - foot, 560)),
    w = Math.round(Math.min(R.width - 2 * peek - 16, h * 0.66, 620));
  W.style.setProperty("--smw", w + "px");
  W.style.setProperty("--smh", h + "px");
  W.style.setProperty("--smtop", top + "px");
  const mi = +box.dataset.map,
    F = framing(SUMMIT_MAPS[MAPS[mi].id], PAINT, w - 2 * FRAME, h - 2 * FRAME);
  W.style.setProperty("--smps", (F.k / F.dpr).toFixed(4));
  W.style.setProperty("--smbg", `url("${new URL(asset(src(mi)), location.href).href}")`);
  placeStops(box, w, h);
  SMD.resize();
  placePeeks();
}

function placeStops(box, w, h) {
  const mi = +box.dataset.map,
    SM = SUMMIT_MAPS[MAPS[mi].id],
    F = framing(SM, PAINT, w - 2 * FRAME, h - 2 * FRAME),
    at = p => [((p[0] - F.vx) * F.k) / F.dpr, ((p[1] - F.vy) * F.k) / F.dpr],
    iw = w - 2 * FRAME,
    ih = h - 2 * FRAME,
    card = box.querySelector(".smcard").getBoundingClientRect(),
    // (what a plaque must keep off: the card's own plates, and every stop's mark)
    taken = [...box.querySelectorAll(".smtitle,.smstar,.smgear,.smback")].map(e => {
      const r = e.getBoundingClientRect();
      return [r.left - card.left - FRAME, r.top - card.top - FRAME, r.width, r.height];
    }),
    stops = [...box.querySelectorAll(".smstop")].map(b => {
      const [x, y] = at(SM.stops[b.dataset.mtn]);
      b.style.left = Math.round(x) + "px";
      b.style.top = Math.round(y) + "px";
      // (a climbed stop has no mark: its plaque sits on the trail's end, so only the other marks are kept clear)
      if (!b.classList.contains("dn")) taken.push([x - 21, y - 21, 42, 42]);
      return { b, x, y };
    });
  // (and the beads from the team's place to the next stop: they light up when it is tapped, so they stay in view)
  const nx = box.querySelector(".smstop.nx"),
    from = +(box.querySelector(".smteam")?.dataset.at ?? -1);
  if (nx) {
    const { pts, at: of } = beadsOf(SM, MAPS[mi].order, F);
    for (let i = from >= 0 ? of[from] + 1 : 0; i < of[+nx.dataset.i]; i++) {
      const [x, y] = at(pts[i]);
      taken.push([x - 8, y - 8, 16, 16]);
    }
  }
  const over = (a, r) =>
    Math.max(0, Math.min(a[0] + a[2], r[0] + r[2]) - Math.max(a[0], r[0])) *
    Math.max(0, Math.min(a[1] + a[3], r[1] + r[3]) - Math.max(a[1], r[1]));
  // each plaque where it covers least: beside its mark on the side with more room, else the other side, below or
  // above; the next stop's first, then from the summit down (the trail runs up, so a plaque hangs off its own stop)
  const plates = [],
    order = [...stops].sort((p, q) => q.b.classList.contains("nx") - p.b.classList.contains("nx") || p.y - q.y);
  for (const { b, x, y } of order) {
    const pl = b.querySelector(".smplate"),
      pw = pl.offsetWidth,
      ph = pl.offsetHeight,
      nr = b.classList.contains("nx") ? 21 : 16, // (the next stop's ring is larger)
      side = x < iw * 0.55 ? 1 : -1,
      tries = [
        // (a climbed stop: its plaque right over the stop, the trail running into it)
        ...(b.classList.contains("dn") ? [[-pw / 2, -ph / 2]] : []),
        [side > 0 ? nr - 4 : -pw - nr + 4, -ph / 2],
        [side > 0 ? -pw - nr + 4 : nr - 4, -ph / 2],
        [-pw / 2, nr + 2],
        [-pw / 2, -ph - nr - 2]
      ];
    let best = null;
    tries.forEach(([dx, dy], n) => {
      // (kept inside the card)
      const rx = Math.max(4, Math.min(iw - pw - 4, x + dx)),
        ry = Math.max(4, Math.min(ih - ph - 4, y + dy)),
        r = [rx, ry, pw, ph],
        cost = taken.reduce((c, q) => c + over(r, q), 0) + n * 40 + Math.abs(rx - x - dx) * 20;
      if (!best || cost < best.cost) best = { cost, rx, ry, r, n };
    });
    taken.push(best.r);
    plates.push(best.r);
    pl.style.left = Math.round(best.rx - x) + "px";
    pl.style.top = Math.round(best.ry - y) + "px";
    b.classList.toggle("pr", best.rx > x);
  }
  SMD.cover(plates);
  // the team's faces by the stop it climbed last (or the trail's foot), where they cover least
  const team = box.querySelector(".smteam");
  if (team) {
    const i = +team.dataset.at,
      [x, y] = at(i >= 0 ? SM.stops[MAPS[mi].order[i]] : SM.start),
      fw = team.offsetWidth,
      fh = team.offsetHeight;
    let best = null;
    [
      [-fw - 18, -fh / 2],
      [18, -fh / 2],
      [-fw / 2, -fh - 20],
      [-fw / 2, 20]
    ].forEach(([dx, dy], n) => {
      const rx = Math.max(2, Math.min(iw - fw - 2, x + dx)),
        ry = Math.max(2, Math.min(ih - fh - 2, y + dy)),
        cost = taken.reduce((c, q) => c + over([rx, ry, fw, fh], q), 0) + n * 30;
      if (!best || cost < best.cost) best = { cost, rx, ry };
    });
    team.style.left = Math.round(best.rx) + "px";
    team.style.top = Math.round(best.ry) + "px";
  }
}
const FRAME = 12; // the wooden frame's width (css/summit-map.css)

// the maps either side: their pictures peeking in at the edges, darker, a padlock on one not reached
function placePeeks() {
  const W = $("#world"),
    mi = +(S.liveMap?.dataset.map ?? -1);
  if (!W || mi < 0) return;
  for (const d of [-1, 1]) {
    const j = mi + d,
      cls = d < 0 ? "l" : "r";
    let el = W.querySelector(`.smpeek.${cls}`);
    if (j < 0 || j >= MAPS.length) {
      el?.remove();
      continue;
    }
    if (!el) {
      el = document.createElement("button");
      el.type = "button";
      el.className = `smpeek ${cls}`;
      W.insertBefore(el, W.firstChild);
    }
    if (el.dataset.map !== String(j)) {
      el.dataset.map = j;
      const SM = SUMMIT_MAPS[MAPS[j].id],
        open = S.team && mapOpen(S.team, j);
      el.classList.toggle("lk", !open);
      el.setAttribute("aria-label", MAPS[j].name);
      el.innerHTML = `<span class="smpic" style="background-image:url('${asset(src(j))}');--vx:${SM.view[0] + SM.view[2] / 2}px;--vy:${SM.view[1] + SM.view[3] / 2}px"></span><b lang="en">${esc(MAPS[j].name)}</b>${open ? "" : `<i>${ICON.lock || ""}</i>`}`;
    }
    el.onclick = e => {
      e.stopPropagation();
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
        openMenu();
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
        if (b.classList.contains("nx") && S.mapPop !== k) return SMD.light(i, () => SMAP.open?.(k));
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
