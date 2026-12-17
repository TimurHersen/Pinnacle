import { R } from "./map-ground.js";
import { drive, roadOf, stopIndex } from "../rules/road.js";
import { progress } from "../rules/progress.js";
import { S, asset } from "../core/base.js";
import { LS } from "../core/store.js";
import { sfx } from "../audio/sfx.js";
/* ---------- the team's jeep on the map (drawn on js/ui/map-fx.js's canvas, at the painting's pixels) ----------
   The road is the one painted in the picture (js/rules/road.js follows it, from js/data/road-paths.js), so nothing
   is drawn over it but the jeep, the dust it throws up and, as on the owner's reference picture (2026-12-17), a line
   of gold dots along it (roadDots): bright as far as the team has come, paler beyond. The jeep (assets/maps/jeep.png, made with PixelLab in
   the paintings' own high three-quarter view: 8 rows, one per facing, south first and on clockwise; 9 frames each,
   the first parked, the rest a drive cycle) is the team's one "you are here". It rests where the team last was: by
   the camp on a map not climbed yet, then at the foot of the last mountain the team cleared (owner, 2026-12-12). A tap
   on the next mountain's card sends it there (roadGo), and the card opens once it has parked; so every map's first
   drive is from its camp to its first mountain, and after that from mountain to mountain. If the team moved on from
   another device, the jeep catches up the next time the map is opened here. It pulls away, holds a steady speed along
   the road whatever its bends, leans into them and bounces over the ground, and slows to a stop in a puff of dust. */
let J = null;
const SPEED = 38; // (painting pixels a second at cruising speed)
const CELL = 40; // (one frame of the sheet: art/tools/jeepsmall.py scales PixelLab's 64px frames down, as the
// jeep at full size was far too big against the paintings' roads and trees)
const FOOT = 24; // (how far down a frame the ground under the jeep's middle is)
const T_IN = 0.8, // (seconds to pull away to cruising speed, and to slow to a stop)
  T_OUT = 1.0;
let SHEET = null;
const sheet = () => {
  if (!SHEET) {
    SHEET = new Image();
    SHEET.src = asset("assets/maps/jeep.png");
  }
  return SHEET;
};
/* where on the road the jeep rests (an index in the map's order, -1 the camp): at the last stop cleared, or one on,
   at the next stop, if it drove there on this device for a climb not cleared yet */
function restAt(P, road, seen) {
  const si = stopIndex(road, seen);
  return seen != null && P.next && si === P.pos + 1 && road.order[si] === P.next ? si : P.pos;
}
/* the road and the jeep for map mi on this shape's painting; called each time the map is drawn afresh. If where the
   jeep rests has moved on since this device last saw this map, it drives there (just the last leg if where it was
   isn't known, or is ahead: a reset), unless motion is turned down */
export function roadSet(t, mi, shape, T, calm) {
  const road = roadOf(mi, shape),
    P = progress(t, mi),
    k = mi + "|" + shape;
  sheet();
  if (!J || J.k !== k) J = { k, dust: [], hx: 0, hy: 1, lean: 0, ang: null, drive: null, settle: -9 };
  const key = "mapseen." + S.code + "." + mi;
  Object.assign(J, { t, mi, shape, road, P, key, calm });
  // (while it drives, a further move waits: the jeep goes on from where it stops, see roadDraw)
  if (!P.open || J.drive) return;
  const seen = LS.get(key, null),
    to = restAt(P, road, seen),
    here = to >= 0 ? road.order[to] : "camp";
  J.at = to;
  if (seen !== here && to >= 0 && !calm) {
    let from = stopIndex(road, seen);
    if (seen == null || (seen !== "camp" && from < 0) || from >= to) from = to - 1;
    const pts = drive(road, from, to),
      cum = [0];
    for (let i = 1; i < pts.length; i++)
      cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = cum[cum.length - 1];
    // (where it is going is only marked as seen when it gets there, so a closed map drives it again next time)
    if (setOff(from, to, here)) return;
  }
  LS.set(key, here);
}
// starts a drive from stop index from to stop index to (-1 the camp); false if they are the same place
function setOff(from, to, here, go = null) {
  const pts = drive(J.road, from, to),
    cum = [0];
  for (let i = 1; i < pts.length; i++)
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1];
  if (len <= 4) return false;
  J.drive = { pts, cum, len, here, t0: null, go, ...profile(len) };
  const [hx, hy] = heading(pts, 0);
  Object.assign(J, { hx, hy, ang: null, keep: false });
  return true;
}
/* a tap on stop k's card: if k is the team's next stop and the jeep isn't there yet, the jeep drives there and then()
   runs once it has parked (the card opens). Gives back true if the tap is taken care of (a drive, or one on its way
   there), false if the card should simply open. */
export function roadGo(k, then) {
  if (!J || !J.P.open) return false;
  if (J.drive) return J.drive.here === k;
  const to = stopIndex(J.road, k);
  if (J.calm || k !== J.P.next || to <= J.at) return false;
  if (!setOff(J.at, to, k, then)) return false;
  J.drive.quick = true;
  return true;
}
/* how a drive of len pixels goes: it eases up to its cruising speed, holds it (the same speed on a bend as on a
   straight, as the road is measured along its length), and eases to a stop. A long drive (catching up several stops)
   cruises faster so it never takes much over ten seconds; a short one never reaches full speed. */
function profile(len) {
  let v = Math.max(SPEED, len / 8),
    ti = T_IN,
    to = T_OUT;
  const ramps = (v * (ti + to)) / 2;
  if (ramps > len) {
    const k = Math.sqrt(len / ramps);
    ti *= k;
    to *= k;
    v *= k;
  }
  const tc = Math.max(0, (len - (v * (ti + to)) / 2) / v);
  return { v, ti, to, tc, dur: ti + tc + to };
}
// (the distance covered after s seconds of a drive, and the speed then: a smooth cosine ramp at each end)
function covered(D, s) {
  const { v, ti, tc, to, len } = D;
  if (s <= 0) return [0, 0];
  if (s < ti)
    return [
      v * (s / 2 - (ti / (2 * Math.PI)) * Math.sin((Math.PI * s) / ti)),
      (v * (1 - Math.cos((Math.PI * s) / ti))) / 2
    ];
  if (s < ti + tc) return [(v * ti) / 2 + v * (s - ti), v];
  const r = Math.min(to, s - ti - tc);
  if (r >= to) return [len, 0];
  return [
    Math.min(len, (v * ti) / 2 + v * tc + v * (r / 2 + (to / (2 * Math.PI)) * Math.sin((Math.PI * r) / to))),
    (v * (1 + Math.cos((Math.PI * r) / to))) / 2
  ];
}
export function roadStop() {
  J = null;
}
// (while the jeep catches up with where the team is, the next stop's card waits hidden; it pops up when the jeep stops.
// Driving to the next stop after a tap on its card, the card stays: it is where the jeep is going)
export const roadBusy = () => !!(J && J.drive && !J.drive.go);
// (the point at distance d along a drive, between the traced points, and the index of the one after it)
function along(D, d) {
  let lo = 0,
    hi = D.cum.length - 1;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (D.cum[m] < d) lo = m + 1;
    else hi = m;
  }
  if (!lo) return { x: D.pts[0][0], y: D.pts[0][1], i: 0 };
  const a = D.pts[lo - 1],
    b = D.pts[lo],
    k = (d - D.cum[lo - 1]) / (D.cum[lo] - D.cum[lo - 1] || 1);
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, i: lo };
}
// (which way a line of points heads at point i, from a few pixels behind to a few ahead)
function heading(pts, i) {
  const a = pts[Math.max(0, i - 5)],
    b = pts[Math.min(pts.length - 1, i + 5)],
    l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
}
// (the sheet's row for a heading: 0 south, then clockwise as seen on the map: south-east, east, ... south-west)
const facing = (hx, hy) => ((Math.round(Math.atan2(hx, hy) / (Math.PI / 4)) % 8) + 8) % 8;
// the dust thrown up behind the back wheels, and the puff when it stops
function puff(x, y, n, spread) {
  for (let i = 0; i < n; i++)
    J.dust.push({
      x: x + (Math.random() - 0.5) * spread,
      y: y - Math.random() * 2,
      vx: (Math.random() - 0.5) * 14,
      vy: -4 - Math.random() * 6,
      l: 0.6 + Math.random() * 0.5
    });
}
// (is the map on show? the middle of the screen's map shows the map itself, or something on it, not a screen over it)
function uncovered(cv) {
  if (document.hidden || !cv?.isConnected) return false;
  const W = cv.closest("#world")?.getBoundingClientRect();
  if (!W || !W.width) return false;
  return !!document.elementFromPoint(W.left + W.width / 2, W.top + W.height / 2)?.closest("#world");
}
/* the jeep with its feet at (x, y): a soft shadow on the ground, then the frame of the sheet for its facing, leaned
   by lean (radians, about its wheels) and lifted by lift pixels for a bump. The shadow stays on the ground, so a bump
   reads as the body leaving it. */
function jeep(g, x, y, row, frame, lean, lift) {
  g.fillStyle = "rgba(10,12,20,.28)";
  g.beginPath();
  g.ellipse(R(x), R(y) + 4, 11, 4.5, 0, 0, 7);
  g.fill();
  const im = sheet();
  if (!im.complete || !im.naturalWidth) return;
  g.imageSmoothingEnabled = false;
  g.save();
  g.translate(R(x), R(y) + 4);
  if (Math.abs(lean) > 0.01) g.rotate(lean);
  g.drawImage(im, frame * CELL, row * CELL, CELL, CELL, -CELL / 2, -FOOT - 4 - R(lift), CELL, CELL);
  g.restore();
}
/* draws the jeep for this frame; gives back where it is ({x, y, walking} for the camera), or null while the map is
   locked */
// the road as gold dots, one every few painting pixels, drawn once a map onto a canvas of its own (each a round dot of
// five pixels across in a dark rim, with a light pixel on top); the legs the team has driven bright, the rest pale
const GAP = 12;
const DOT = [".###.", "#####", "#####", "#####", ".###."];
function roadDots(road, w, h, upto) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  let carry = GAP / 2;
  road.legs.forEach((L, li) => {
    const lit = li <= upto,
      [rim, fill, glint] = lit ? ["#5a3510", "#f2b632", "#ffe9a0"] : ["rgba(70,48,20,.55)", "#d9c08a", "#f4e8c8"];
    for (let i = 1; i < L.pts.length; i++) {
      const [ax, ay] = L.pts[i - 1],
        [bx, by] = L.pts[i],
        d = Math.hypot(bx - ax, by - ay);
      let s = carry;
      while (s <= d) {
        const x = R(ax + ((bx - ax) * s) / d) - 2,
          y = R(ay + ((by - ay) * s) / d) - 2;
        g.fillStyle = rim;
        DOT.forEach((r, j) => [...r].forEach((ch, k) => ch === "#" && g.fillRect(x + k - 1, y + j, 1, 1)));
        DOT.forEach((r, j) => [...r].forEach((ch, k) => ch === "#" && g.fillRect(x + k + 1, y + j, 1, 1)));
        DOT.forEach((r, j) => [...r].forEach((ch, k) => ch === "#" && g.fillRect(x + k, y + j - 1, 1, 1)));
        DOT.forEach((r, j) => [...r].forEach((ch, k) => ch === "#" && g.fillRect(x + k, y + j + 1, 1, 1)));
        g.fillStyle = fill;
        DOT.forEach((r, j) => [...r].forEach((ch, k) => ch === "#" && g.fillRect(x + k, y + j, 1, 1)));
        g.fillStyle = glint;
        g.fillRect(x + 1, y + 1, 2, 1);
        s += GAP;
      }
      carry = s - d;
    }
  });
  return c;
}
export function roadDraw(g, dt, T, calm) {
  if (!J || !J.P.open) return null;
  const { road } = J,
    D = J.drive;
  {
    const upto = J.P.next ? stopIndex(road, J.P.next) : road.order.length - 1,
      k = J.k + "|" + upto;
    if (!J.dots || J.dotsK !== k) {
      J.dots = roadDots(road, g.canvas.width, g.canvas.height, upto);
      J.dotsK = k;
    }
    g.drawImage(J.dots, 0, 0);
  }
  let x,
    y,
    speed = 0,
    dist = 0;
  if (D) {
    // (it sets off a moment after the map is in view: not while the climber choice or the climb still covers it)
    // (after a tap on a card, at once)
    if (D.t0 == null && (D.quick || uncovered(g.canvas))) D.t0 = T + (D.quick ? 0.05 : 0.7);
    const s = D.t0 == null ? -1 : T - D.t0;
    [dist, speed] = covered(D, s);
    const p = along(D, dist);
    x = p.x;
    y = p.y;
    // (it turns with the road, a little behind each bend, so it doesn't flicker between two facings)
    const [hx, hy] = heading(D.pts, p.i),
      k = Math.min(1, dt * 8);
    J.hx += (hx - J.hx) * k;
    J.hy += (hy - J.hy) * k;
    // (it leans out of a bend, the harder the faster it takes it, and rocks a little on its springs as it goes)
    const ang = Math.atan2(J.hy, J.hx);
    let turn = J.ang == null ? 0 : ang - J.ang;
    if (turn > Math.PI) turn -= 2 * Math.PI;
    if (turn < -Math.PI) turn += 2 * Math.PI;
    J.ang = ang;
    const want = Math.max(-0.12, Math.min(0.12, (-turn / Math.max(dt, 1e-3)) * 0.05 * (speed / SPEED)));
    J.lean += (want - J.lean) * Math.min(1, dt * 6);
    if (s > 0 && !J.started) {
      J.started = true;
      sfx("pebbles");
      puff(x - J.hx * 9, y - J.hy * 5, 5, 6);
    }
    if (speed > 2 && Math.random() < dt * 26 * (speed / SPEED)) puff(x - J.hx * 9, y - J.hy * 5, 1, 4);
    if (s >= D.dur) {
      J.drive = null;
      J.started = false;
      J.settle = T;
      J.keep = true;
      x = D.pts[D.pts.length - 1][0];
      y = D.pts[D.pts.length - 1][1];
      puff(x, y, 10, 14);
      sfx("pin");
      // (it has arrived; if the team moved on again meanwhile, it sets off for there; else the next stop's card shows,
      // or, after a tap on it, opens)
      LS.set(J.key, D.here);
      roadSet(J.t, J.mi, J.shape, T, calm);
      if (!J.drive) document.querySelector("#world .wpin.nx.wait")?.classList.replace("wait", "arrive");
      if (D.go) D.go();
    }
  } else {
    const to = J.at,
      at = to >= 0 ? road.at[road.order[to]] : road.camp;
    x = at[0];
    y = at[1];
    // (parked, it faces the way the road came in)
    // (after a drive this visit, it stays facing the way it drove in, rather than turning on the spot)
    if (to >= 0 && !J.keep) [J.hx, J.hy] = heading(road.legs[to].pts, road.legs[to].pts.length - 1);
    J.lean *= Math.max(0, 1 - dt * 8);
  }
  // (a bump in the road every few pixels, more often the faster it goes; and when it stops, it sinks on its springs
  // and settles)
  const lift = calm
      ? 0
      : (speed > 4 && Math.sin(dist * 0.9) > 0.55 ? 1 : 0) +
        (speed > 4 && Math.sin(dist * 0.23 + 1.3) > 0.93 ? 1 : 0) -
        (T - J.settle < 0.45 ? Math.round(Math.sin((T - J.settle) * 14) * 1.2) : 0),
    sway = calm || speed < 4 ? 0 : Math.sin(dist * 0.31) * 0.02;
  // dust, under the jeep
  J.dust = J.dust.filter(d => (d.l -= dt) > 0);
  for (const d of J.dust) {
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 6 * dt;
    g.fillStyle = `rgba(226,208,172,${Math.min(0.75, d.l).toFixed(2)})`;
    g.fillRect(R(d.x), R(d.y), d.l > 0.5 ? 2 : 1, d.l > 0.5 ? 2 : 1);
  }
  // (driving, the wheels turn with the ground covered: a frame every two and a half pixels)
  const moving = speed > 0.5 && !calm;
  jeep(g, x, y, facing(J.hx, J.hy), moving ? 1 + (Math.floor(dist / 2.5) % 8) : 0, calm ? 0 : J.lean + sway, lift);
  return { x, y, walking: !!D };
}
