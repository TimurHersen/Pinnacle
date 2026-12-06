import { R } from "./map-ground.js";
import { drive, roadOf, stopIndex } from "../rules/road.js";
import { progress } from "../rules/progress.js";
import { S, asset } from "../core/base.js";
import { LS } from "../core/store.js";
import { sfx } from "../audio/sfx.js";
/* ---------- the team's jeep on the map (drawn on js/ui/map-fx.js's canvas, at the painting's pixels) ----------
   The road is the one painted in the picture (js/rules/road.js follows it, from js/data/road-paths.js), so nothing
   is drawn over it: only the jeep, the dust it throws up, and a ring on the ground where the next stop is. The jeep
   (assets/maps/jeep.png, made with PixelLab in the paintings' own high three-quarter view: 8 rows, one per facing,
   south first and on clockwise; 9 frames each, the first parked, the rest a drive cycle) waits where the team last
   climbed, facing the way on. When a climb has moved the team on, the next time the map is opened on this device it
   drives there along the road: it pulls away, turns with every bend, bounces along, slows to a stop in a puff of
   dust, and only then does the next stop's card appear. */
let J = null;
const SPEED = 40; // (painting pixels a second at full speed)
const CELL = 40; // (one frame of the sheet: art/tools/jeepsmall.py scales PixelLab's 64px frames down, as the
// jeep at full size was far too big against the paintings' roads and trees)
const FOOT = 24; // (how far down a frame the ground under the jeep's middle is)
let SHEET = null;
const sheet = () => {
  if (!SHEET) {
    SHEET = new Image();
    SHEET.src = asset("assets/maps/jeep.png");
  }
  return SHEET;
};
/* the road and the jeep for map mi on this shape's painting; called each time the map is drawn afresh. If the team's
   place has moved since this device last saw this map, the jeep drives from there (just the last leg if that place
   isn't known, or is ahead: a reset), unless motion is turned down */
export function roadSet(t, mi, shape, T, calm) {
  const road = roadOf(mi, shape),
    P = progress(t, mi),
    k = mi + "|" + shape;
  sheet();
  if (!J || J.k !== k) J = { k, dust: [], reveal: 1, hx: 0, hy: 1, drive: null };
  const key = "mapseen." + S.code + "." + mi;
  Object.assign(J, { t, mi, shape, road, P, key });
  // (while it drives, a further move waits: the jeep goes on from where it stops, see roadDraw)
  if (!P.open || J.drive) return;
  const seen = LS.get(key, null),
    here = P.at || "camp";
  if (seen !== here && P.pos >= 0 && !calm) {
    let from = stopIndex(road, seen);
    if (seen == null || (seen !== "camp" && from < 0) || from >= P.pos) from = P.pos - 1;
    const pts = drive(road, from, P.pos),
      cum = [0];
    for (let i = 1; i < pts.length; i++)
      cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = cum[cum.length - 1];
    if (len > 4) {
      J.drive = { pts, cum, len, from, here, t0: T + 0.7, dur: Math.max(1.6, Math.min(9, 1 + len / SPEED)) };
      J.reveal = 0;
      const [hx, hy] = heading(pts, 0);
      Object.assign(J, { hx, hy });
      // (where it is going is only marked as seen when it gets there, so a closed map drives it again next time)
      return;
    }
  }
  LS.set(key, here);
}
export function roadStop() {
  J = null;
}
// (while the jeep is on its way, the next stop's card waits hidden; it pops up when the jeep stops)
export const roadBusy = () => !!(J && J.drive);
// (a smooth start and a gentle stop: the share of the way covered after share u of the time)
const ease = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
// (the point at distance d along a drive, and its index)
function along(D, d) {
  let lo = 0,
    hi = D.cum.length - 1;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (D.cum[m] < d) lo = m + 1;
    else hi = m;
  }
  return { x: D.pts[lo][0], y: D.pts[lo][1], i: lo };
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
// (a flat ring on the ground where the next stop is, opening and fading on a loop)
function ring(g, x, y, T, calm) {
  for (const ph of calm ? [0.4] : [0, 0.5]) {
    const u = calm ? ph : (T * 0.8 + ph) % 1,
      rx = 5 + u * 10,
      a = calm ? 0.8 : 1 - u;
    g.strokeStyle = `rgba(24,16,10,${(0.5 * a).toFixed(2)})`;
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(R(x), R(y) + 0.5, rx, rx * 0.45, 0, 0, 7);
    g.stroke();
    g.strokeStyle = `rgba(255,214,107,${a.toFixed(2)})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.ellipse(R(x), R(y), rx, rx * 0.45, 0, 0, 7);
    g.stroke();
  }
}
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
// the jeep with its feet at (x, y): a soft shadow, then the frame of the sheet for its facing
function jeep(g, x, y, row, frame) {
  g.fillStyle = "rgba(10,12,20,.28)";
  g.beginPath();
  g.ellipse(R(x), R(y) + 4, 11, 4.5, 0, 0, 7);
  g.fill();
  const im = sheet();
  if (!im.complete || !im.naturalWidth) return;
  g.imageSmoothingEnabled = false;
  g.drawImage(im, frame * CELL, row * CELL, CELL, CELL, R(x) - CELL / 2, R(y) - FOOT, CELL, CELL);
}
/* draws the jeep for this frame; gives back where it is ({x, y, walking} for the camera), or null while the map is
   locked */
export function roadDraw(g, dt, T, calm) {
  if (!J || !J.P.open) return null;
  const { road, P } = J,
    D = J.drive;
  let x,
    y,
    moving = false,
    dist = 0;
  if (D) {
    const u = Math.max(0, Math.min(1, (T - D.t0) / D.dur)),
      p = along(D, ease(u) * D.len);
    x = p.x;
    y = p.y;
    dist = ease(u) * D.len;
    moving = u > 0 && u < 1;
    // (it turns with the road, a little behind each bend, so it doesn't flicker between two facings)
    const [hx, hy] = heading(D.pts, p.i),
      k = Math.min(1, dt * 8);
    J.hx += (hx - J.hx) * k;
    J.hy += (hy - J.hy) * k;
    if (u > 0 && !J.started) {
      J.started = true;
      sfx("pebbles");
    }
    if (moving && Math.random() < dt * 22) puff(x - J.hx * 9, y - J.hy * 5, 1, 4);
    if (u >= 1) {
      J.drive = null;
      J.started = false;
      puff(x, y, 8, 12);
      sfx("pin");
      // (it has arrived; if the team moved on again meanwhile, it sets off for there; else the next stop's card shows)
      LS.set(J.key, D.here);
      roadSet(J.t, J.mi, J.shape, T, calm);
      if (!J.drive) document.querySelector("#world .wpin.nx.wait")?.classList.replace("wait", "arrive");
    }
  } else {
    const at = P.at ? road.at[P.at] : road.camp;
    x = at[0];
    y = at[1];
    // (parked, it faces the way on; at the end of the map, the way it came)
    const leg = P.next ? road.legs[P.pos + 1].pts : P.pos >= 0 ? road.legs[P.pos].pts : null;
    if (leg) [J.hx, J.hy] = heading(leg, P.next ? 0 : leg.length - 1);
    J.reveal = Math.min(1, J.reveal + dt / 0.8);
  }
  if (P.next && !D && J.reveal > 0.6) ring(g, road.at[P.next][0], road.at[P.next][1], T, calm);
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
  jeep(g, x, y, facing(J.hx, J.hy), moving && !calm ? 1 + (Math.floor(dist / 2.5) % 8) : 0);
  return { x, y, walking: !!D };
}
