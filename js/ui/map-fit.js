import { MAPS } from "../data/content.js";
import { $, S } from "../core/base.js";
import { currentMap, mapOpen, progress } from "../rules/progress.js";
import { roadOf } from "../rules/road.js";
import { lookMap, mapImg, placePop, popAway, renderWorld } from "./map-panel.js";
import { MAPFX } from "./map-fx.js";
// where the map goes: the whole window, or (a phone on its side, where the question box is a column down the left)
// the part beside the box; `vis` is how much of its height the question box leaves uncovered
function mapRect() {
  const W = innerWidth,
    H = innerHeight,
    m = $("#main").getBoundingClientRect(),
    side = m.width > 0 && m.width < W * 0.7 && m.height > H * 0.7;
  // (a column down the left on a phone on its side; down the right on a wide screen)
  // (the map still fills the whole window behind the column, so nothing else shows above it; it's framed in the
  // part to the left of it: cw)
  if (side && m.left > W * 0.4) return { x: 0, y: 0, w: W, h: H, vis: H, cw: m.left };
  return side
    ? { x: m.right, y: 0, w: W - m.right, h: H, vis: H }
    : { x: 0, y: 0, w: W, h: H, vis: m.height > 0 ? Math.max(120, m.top) : H };
}
export function mapShape() {
  const R = mapRect();
  return (R.cw || R.w) / R.h < 1 ? "tall" : "wide";
}
// the painting covers its space, at a whole number of device pixels per painted pixel where that still keeps all
// three mountains in view; it is slid so the mountains sit clear of the top bar and, if it can, the camp stays
// above the question box
export function fitWorld() {
  const el = $("#world"),
    map = el && S.liveMap && S.liveMap.isConnected ? S.liveMap : null;
  if (!map || el.hidden) return;
  if (map.dataset.shape !== mapShape()) {
    S.worldKey = null;
    if (S.team) renderWorld(S.team);
    return;
  }
  const R = mapRect(),
    mi = +map.dataset.map,
    M = MAPS[mi].art[map.dataset.shape],
    dpr = Math.max(1, window.devicePixelRatio || 1),
    bar = $("#bar").getBoundingClientRect().bottom;
  // the painting covers its space at a whole number of device pixels per painted pixel (or just enough to cover)
  const cover = Math.max((R.cw || R.w) / M.w, R.h / M.h),
    whole = Math.ceil(cover * dpr - 1e-6) / dpr,
    s = whole <= cover * 1.35 ? whole : cover,
    w = M.w * s,
    h = M.h * s,
    snap = v => Math.round(v * dpr) / dpr;
  // it's centred on what matters now: the next step to climb (else the picked mountain, else the camp), in the part
  // of the screen between the bar and the question box; dragging it moves it from there, within the painting
  // (what it looks at: the team while they walk the trail; then the team and their next stop(s) together if they
  // fit, else the next stop(s); it glides from one to the other)
  const t = S.team,
    road = roadOf(mi, map.dataset.shape),
    P = road.pin,
    nx = t && progress(t, mi).next,
    next = nx ? [nx] : [],
    pick = t && t.round.votes?.[S.uid]?.mtn,
    tm = MAPFX.team();
  // (the open part is between the top bar and the controls at the foot of the map: the map's card and its buttons)
  // (the mountain's card, as a sheet along the foot, ends the open part where it starts)
  const sheet = $('#world .wpop.summit[data-mode="sheet"]:not([hidden])'),
    foot = [...document.querySelectorAll("#world .wnav, #world .wtools")]
      .map(x => x.getBoundingClientRect())
      .filter(r => r.height && r.top > R.h * 0.5)
      .concat(sheet ? [{ top: R.y + parseFloat(sheet.style.top) }] : [])
      .reduce((a, r) => Math.min(a, r.top), R.y + R.vis);
  const top = Math.max(0, bar - R.y),
    vis = Math.min(R.vis, foot - 8) - R.y;
  let pts = next.length
    ? next.map(k => P[k])
    : pick && P[pick]
      ? [P[pick]]
      : t && !mapOpen(t, mi)
        ? [[M.w / 2, M.h / 2]]
        : t && progress(t, mi).done
          ? [P[road.order[road.order.length - 1]]] // (a finished map looks at its summit, where the jeep is)
          : [road.camp];
  // (a mountain's card open: the map looks at that mountain)
  const popK = S.mapPop && P[S.mapPop] && $("#world .wpop.summit:not([hidden])") ? S.mapPop : null;
  if (popK) pts = [P[popK]];
  else if (tm && tm.walking) pts = [[tm.x, tm.y - 20]];
  else if (tm) {
    const all = [...pts, [tm.x, tm.y - 10]],
      ys = all.map(q => q[1]),
      xs = all.map(q => q[0]);
    if (
      (Math.max(...ys) - Math.min(...ys)) * s + 90 <= vis - top &&
      (Math.max(...xs) - Math.min(...xs)) * s + 60 <= (R.cw || R.w)
    )
      pts = all;
  }
  const tx = pts.reduce((a, q) => a + q[0], 0) / pts.length,
    ty = pts.reduce((a, q) => a + q[1], 0) / pts.length,
    F = S.mapFocus;
  // (eased toward its target, unless the map or its shape just changed)
  // (looking along to another map keeps the height the view is at, so paging through the maps only ever slides
  // sideways; only on the team's own map does the view settle up or down onto its next stop, or on any map onto the
  // mountain whose card is open)
  const own = !t || mi === currentMap(t) || !!popK;
  if (!F || F.k !== mi + "|" + map.dataset.shape) {
    S.mapFocus = {
      k: mi + "|" + map.dataset.shape,
      x: tx,
      y: F && F.shape === map.dataset.shape ? F.y : ty,
      shape: map.dataset.shape
    };
  } else {
    const k = 1 - Math.exp(-(MAPFX.dt() || 0.05) * 3.2);
    F.x += (tx - F.x) * k;
    if (own) F.y += (ty - F.y) * k;
  }
  const fx = S.mapFocus.x,
    fy = S.mapFocus.y;
  const pan =
    S.mapPan && S.mapPan.k === mi + "|" + map.dataset.shape
      ? S.mapPan
      : (S.mapPan = { k: mi + "|" + map.dataset.shape, x: 0, y: 0 });
  // (it may slide up until its foot meets the question box, which hides what's below)
  pan.x = pan.y = 0;
  // (the mountain's card docked down the right: the view is centred in the part left of it; the painting's size and
  // shape stay as they were, so opening the card never rescales the map)
  const dock = $('#world .wpop.summit[data-mode="dock"]:not([hidden])'),
    cw = dock && !R.cw && R.x === 0 ? Math.max(200, dock.getBoundingClientRect().left - 12) : R.cw || R.w;
  let x = cw / 2 - fx * s,
    y = (top + vis) / 2 + 20 - fy * s;
  x = Math.min(0, Math.max(R.w - w, x));
  // (the painting still covers the screen down to its foot; with the card as a sheet along the foot, down to the
  // sheet, so a mountain low on the painting can still rise into view above it)
  const floor = sheet ? parseFloat(sheet.style.top) : Math.min(R.h, R.vis - R.y);
  y = Math.min(0, Math.max(floor - h, y));
  // (the pan is kept within the painting, so dragging past an edge doesn't build up)
  pan.x = x - (cw / 2 - fx * s);
  pan.y = y - ((top + vis) / 2 + 20 - fy * s);
  Object.assign(el.style, { left: R.x + "px", top: R.y + "px", width: R.w + "px", height: R.h + "px" });
  Object.assign(map.style, { width: w + "px", height: h + "px", left: snap(x) + "px", top: snap(y) + "px" });
  map.classList.toggle("tight", R.w < 430);
  placePins();
  placePop();
  hideUnderDock();
}
// (the mountains the docked card covers hide while it is open: their flags would peek out from behind its edges)
function hideUnderDock() {
  const dock = $('#world .wpop.summit[data-mode="dock"]:not([hidden])'),
    c = dock?.getBoundingClientRect();
  for (const p of document.querySelectorAll("#world .wpin")) {
    const r = c && p.dataset.mtn !== S.mapPop && p.getBoundingClientRect();
    p.classList.toggle("undock", !!r && r.right > c.left && r.left < c.right && r.bottom > c.top && r.top < c.bottom);
  }
}
// the mountains' banners kept clear of everything over the map: inside the screen's edges, off the top bar's
// buttons and the map's controls, and off each other. Each banner is nudged (its own translate, on top of its
// anchoring) the least it takes; the flag stays over its peak, and the banner sits beside it at most.
function placePins() {
  const w = $("#world"),
    m = S.liveMap;
  if (!w || !m) return;
  const W = innerWidth,
    H = innerHeight,
    pad = 6;
  const ui = [
    ...document.querySelectorAll(
      "#bar .brand, #bar .team, #bar button:not([hidden]), #bar .acctwrap, #world .wnav, #world .wtools .wtool"
    )
  ]
    .map(x => x.getBoundingClientRect())
    .filter(r => r.width && r.height);
  // (a banner is its flag and the name plate hanging below it, which lies outside the button's own box)
  const box = el => {
    const a = el.getBoundingClientRect(),
      pl = el.querySelector(".wplate"),
      b = pl ? pl.getBoundingClientRect() : a;
    return {
      left: Math.min(a.left, b.left),
      right: Math.max(a.right, b.right),
      top: Math.min(a.top, b.top),
      bottom: Math.max(a.bottom, b.bottom),
      width: a.width || b.width
    };
  };
  const pins = [...m.querySelectorAll(".wpin")]
    .map(el => {
      el.style.translate = "";
      return { el, r: box(el) };
    })
    .filter(p => p.r.width)
    .sort((a, b) => a.r.top - b.r.top);
  const hit = (a, b) => a.left < b.right + 2 && a.right > b.left - 2 && a.top < b.bottom + 2 && a.bottom > b.top - 2;
  const placed = [];
  for (const p of pins) {
    let dx = 0,
      dy = 0;
    const r = p.r,
      mv = () => ({ left: r.left + dx, right: r.right + dx, top: r.top + dy, bottom: r.bottom + dy });
    if (r.left < pad) dx = pad - r.left;
    else if (r.right > W - pad) dx = W - pad - r.right;
    // (the nearest clear spot up or down: just above or just below each thing in the way, closest first)
    const obs = [...ui, ...placed],
      q0 = mv();
    if (obs.some(u => hit(q0, u))) {
      const cand = obs
        .flatMap(o => [o.top - 3 - q0.bottom, o.bottom + 3 - q0.top])
        .sort((a, b) => Math.abs(a) - Math.abs(b));
      for (const c of cand) {
        const q = { ...q0, top: q0.top + c, bottom: q0.bottom + c };
        if (q.top < pad || q.bottom > H - pad) continue;
        if (!obs.some(u => hit(q, u))) {
          dy = c;
          break;
        }
      }
    }
    p.el.style.translate = dx || dy ? `${Math.round(dx)}px ${Math.round(dy)}px` : "";
    placed.push(mv());
  }
}
// dragging the map (a finger or the mouse) looks around it; a drag never counts as a tap on a pin
{
  let drag = null;
  const W = () => $("#world");
  addEventListener("pointerdown", e => {
    const el = W();
    if (!el || el.hidden || !el.contains(e.target) || e.target.closest(".wpop,.wnav,.wtools")) return;
    drag = {
      x: e.clientX,
      y: e.clientY,
      x0: e.clientX,
      y0: e.clientY,
      t0: performance.now(),
      moved: false,
      id: e.pointerId
    };
  });
  addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.id || !S.mapPan) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    // (sideways, whatever the map can't pan any further carries the whole painting with the finger, toward the next map)
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (Math.abs(e.clientX - drag.x0) < Math.abs(e.clientY - drag.y0) && !S.mapDragX) return;
    const rest = dx,
      mi = +((S.liveMap || null)?.dataset.map || 0);
    if (Math.abs(rest) > 0 || S.mapDragX) {
      let d = (S.mapDragX || 0) + rest;
      if ((d < 0 && mi >= MAPS.length - 1) || (d > 0 && mi <= 0)) d *= 0.35;
      S.mapDragX = d;
      dragShow();
    }
  });
  // (and the map on that side peeks in beside it, darkened if it's still locked)
  const dragShow = () => {
    const m = S.liveMap || null,
      w = W();
    if (!m || !w) return;
    const d = S.mapDragX || 0;
    m.style.transition = "none";
    m.style.transform = d ? `translate3d(${d}px,0,0)` : "";
    const mi = +m.dataset.map,
      nb = d < 0 ? mi + 1 : mi - 1;
    let pk = w.querySelector(".wpeek");
    if (!d || nb < 0 || nb >= MAPS.length || !S.team) {
      pk?.remove();
      return;
    }
    const A = MAPS[nb].art[m.dataset.shape],
      src = mapImg(A.src).src;
    if (!pk || pk.dataset.map !== String(nb)) {
      pk?.remove();
      pk = document.createElement("img");
      pk.className = "wpeek";
      pk.alt = "";
      pk.dataset.map = nb;
      pk.src = src;
      w.insertBefore(pk, w.firstChild);
    }
    pk.classList.toggle("locked", !mapOpen(S.team, nb));
    const mw = m.offsetWidth,
      mh = (mw * A.h) / A.w,
      x0 = parseFloat(m.style.left) || 0,
      y0 = parseFloat(m.style.top) || 0;
    Object.assign(pk.style, {
      width: mw + "px",
      height: mh + "px",
      top: y0 + "px",
      left: x0 + (d < 0 ? mw : -mw) + "px",
      transform: `translate3d(${d}px,0,0)`
    });
  };
  S.dragShow = dragShow;
  addEventListener("pointerup", e => {
    // (a quick sideways flick looks at the next or previous map)
    if (drag && drag.moved) {
      const dx = e.clientX - drag.x0,
        dy = e.clientY - drag.y0,
        dd = S.mapDragX || 0,
        W = innerWidth,
        mi = +((S.liveMap || null)?.dataset.map || 0);
      const fl = Math.abs(dx) > 90 && Math.abs(dx) > 2 * Math.abs(dy) && performance.now() - drag.t0 < 450,
        dir = dd < -W * 0.18 || (fl && dx < 0) ? 1 : dd > W * 0.18 || (fl && dx > 0) ? -1 : 0;
      if (dir && mi + dir >= 0 && mi + dir < MAPS.length) setTimeout(() => lookMap(dir), 0);
      else if (dd) {
        const m = S.liveMap || null,
          pk = $("#world .wpeek");
        S.mapDragX = 0;
        if (pk) {
          pk.style.transition = "transform .35s cubic-bezier(.22,.8,.25,1)";
          pk.style.transform = "translate3d(0,0,0)";
          setTimeout(() => pk.remove(), 360);
        }
        if (m) {
          m.style.transition = "transform .35s cubic-bezier(.22,.8,.25,1)";
          m.style.transform = "translate3d(0,0,0)";
          setTimeout(() => {
            m.style.transition = "";
            m.style.transform = "";
          }, 360);
        }
      }
    } else if (drag && S.mapPop && !e.target.closest(".wpin,.wtool")) {
      popAway();
    }
    if (drag && drag.moved) {
      const el = W();
      if (el) {
        const stop = ev => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        el.addEventListener("click", stop, { capture: true, once: true });
        setTimeout(() => el.removeEventListener("click", stop, { capture: true }), 50);
      }
    }
    drag = null;
  });
  addEventListener("pointercancel", () => {
    drag = null;
  });
  addEventListener("keydown", e => {
    const el = W();
    if (!el || el.hidden || (e.target.closest && e.target.closest("input,textarea"))) return;
    if (e.key === "ArrowRight") lookMap(1);
    else if (e.key === "ArrowLeft") lookMap(-1);
  });
}
addEventListener("resize", () => fitWorld());
