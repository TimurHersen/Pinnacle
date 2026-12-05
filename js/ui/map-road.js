import { R, mini } from "./map-ground.js";
import { drive, roadOf, stopIndex } from "../rules/road.js";
import { progress } from "../rules/progress.js";
import { S, memberIds } from "../core/base.js";
import { LS } from "../core/store.js";
import { charOf } from "./climber-select.js";
import { sfx } from "../audio/sfx.js";
/* ---------- the map's road and the team's jeep (drawn on js/ui/map-fx.js's canvas, at the painting's pixels) ----------
   Everything here comes from two places: the road (js/rules/road.js, from js/data/roads.js) and where the team is on
   it (js/rules/progress.js). The road behind the team is a packed-earth track; the leg to the next stop is chalk
   dashes drifting toward it, with a ring pulsing where it ends; the road further on isn't drawn at all, so nothing
   leads anywhere the team can't go yet. The jeep, with the two climbers riding in it, waits where the team last
   climbed. When a climb has moved the team on, the next time the map is opened on this device the jeep drives there
   along the same points that are drawn: it pulls away, bumps along, slows to a stop in a puff of dust, and only then
   does the way on to the next stop appear. */
let J = null;
const SPEED = 46; // (painting pixels a second at full speed)
/* the road and the jeep for map mi on this shape's painting; called each time the map is drawn afresh. If the team's
   place has moved since this device last saw this map, the jeep drives from there (just the last leg if that place
   isn't known, or is ahead: a reset), unless motion is turned down */
export function roadSet(t, mi, shape, T, calm) {
  const road = roadOf(mi, shape),
    P = progress(t, mi),
    k = mi + "|" + shape;
  if (!J || J.k !== k) J = { k, dust: [], reveal: 1, dir: 1, drive: null };
  Object.assign(J, { t, mi, road, P });
  if (!P.open) return;
  const key = "mapseen." + S.code + "." + mi,
    seen = LS.get(key, null),
    here = P.at || "camp";
  if (!J.drive && seen !== here && P.pos >= 0 && !calm) {
    let from = stopIndex(road, seen);
    if (seen == null || (seen !== "camp" && from < 0) || from >= P.pos) from = P.pos - 1;
    const pts = drive(road, from, P.pos),
      cum = [0];
    for (let i = 1; i < pts.length; i++)
      cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = cum[cum.length - 1];
    if (len > 4) {
      J.drive = { pts, cum, len, from, t0: T + 0.7, dur: Math.max(1.4, Math.min(7, 0.9 + len / SPEED)) };
      J.reveal = 0;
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
// (the point at distance d along a drive, and which way it's heading there)
function along(D, d) {
  let lo = 0,
    hi = D.cum.length - 1;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (D.cum[m] < d) lo = m + 1;
    else hi = m;
  }
  const i = Math.max(1, lo),
    a = D.pts[Math.max(0, i - 4)],
    b = D.pts[Math.min(D.pts.length - 1, i + 4)];
  return { x: D.pts[lo][0], y: D.pts[lo][1], i: lo, dx: b[0] - a[0] };
}
// the track behind the team: a dark edge with a pale, worn middle, pixel by pixel
function track(g, pts, n = pts.length) {
  g.fillStyle = "rgba(46,30,18,.6)";
  for (let i = 0; i < n; i += 1) g.fillRect(R(pts[i][0]) - 2, R(pts[i][1]) - 2, 5, 5);
  g.fillStyle = "rgba(214,184,132,.95)";
  for (let i = 0; i < n; i += 1) g.fillRect(R(pts[i][0]) - 1, R(pts[i][1]) - 1, 3, 3);
  g.fillStyle = "rgba(246,230,196,.9)";
  for (let i = 0; i < n; i += 3) g.fillRect(R(pts[i][0]), R(pts[i][1]), 1, 1);
}
// the way to the next stop: short chalk dashes drifting along it, fading in from the jeep's end as it's revealed
function dashes(g, pts, T, calm, upto) {
  const n = Math.min(pts.length, upto),
    off = calm ? 0 : (T * 12) % 8;
  for (let i = 2 + off; i < n - 3; i += 8) {
    const a = pts[R(i)],
      b = pts[Math.min(pts.length - 1, R(i) + 4)];
    g.strokeStyle = "rgba(36,22,12,.7)";
    g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(a[0], a[1] + 0.5);
    g.lineTo(b[0], b[1] + 0.5);
    g.stroke();
    g.strokeStyle = "rgba(255,247,226,1)";
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
  }
}
// (a flat ring on the ground where the next stop is, opening and fading on a loop)
function ring(g, x, y, T, calm) {
  for (const ph of calm ? [0.4] : [0, 0.5]) {
    const u = calm ? ph : (T * 0.8 + ph) % 1,
      rx = 4 + u * 9,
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
/* the jeep, facing right, its parts as rows of pixels: o outline, h the red body's top edge, r red, d its shadow,
   w the windscreen, s the seats' backs, y a headlamp, t a tail lamp, b the bumpers. Its wheels are drawn on their own,
   turning. (0,0) is the top left; the ground is row 14. */
const BODY = [
  "......................oo.......",
  ".....................owo.......",
  "....................owwo.......",
  "...................owwo........",
  "..oo..............owwo.........",
  "..oso............owwo..........",
  "oooooooooooooooooooooooooooo...",
  "ohhhhhhhhhhhhhhhhhhhhhhhhhhhoo.",
  "orrrrrrrrrrrrrrrrrrrrrrrrrrrryo",
  "trrrrrrrrrrrrrrrrrrrrrrrrrrrrro",
  "odddddddddddddddddddddddddddddo",
  "bbo.........ooooooooo.......obb"
];
const COL = {
  o: "#151018",
  h: "#f2875a",
  r: "#d4472f",
  d: "#8c2a1c",
  w: "#a9dcf2",
  s: "#5b3a22",
  y: "#ffe08a",
  t: "#ff6a4a",
  b: "#626776"
};
// (the wheel arches: columns 3-10 and 21-28 of rows 9-11 left open for the wheels)
const ARCH = (x, y) => y >= 9 && ((x >= 3 && x <= 10) || (x >= 21 && x <= 28));
let SPRITE = null;
function sprite() {
  if (SPRITE) return SPRITE;
  const c = document.createElement("canvas");
  c.width = BODY[0].length;
  c.height = BODY.length;
  const x = c.getContext("2d");
  BODY.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (!COL[ch]) return;
      x.fillStyle = ARCH(i, j) && ch !== "o" && ch !== "b" ? "#151018" : COL[ch];
      x.fillRect(i, j, 1, 1);
    })
  );
  return (SPRITE = c);
}
// a wheel: a dark tyre, a grey hub, and a light spoke that turns with the distance driven
function wheel(g, cx, cy, turn) {
  g.fillStyle = "#151018";
  g.fillRect(cx - 2, cy - 4, 5, 9);
  g.fillRect(cx - 4, cy - 2, 9, 5);
  g.fillRect(cx - 3, cy - 3, 7, 7);
  g.fillStyle = "#2b2a33";
  g.fillRect(cx - 2, cy - 2, 5, 5);
  g.fillStyle = "#9aa1ad";
  g.fillRect(cx - 1, cy - 1, 3, 3);
  const k = Math.floor(turn) % 4,
    sp = [
      [0, -2],
      [2, 0],
      [0, 2],
      [-2, 0]
    ][k];
  g.fillStyle = "#d8dde6";
  g.fillRect(cx + sp[0], cy + sp[1], 1, 1);
}
/* the jeep at (x,y) (the middle of where its wheels meet the ground), facing dir (1 right, -1 left); bump lifts the
   body a pixel on rough ground; turn is how far the wheels have turned; the two climbers ride in the back and front; sc is its size in painting pixels (2
   where the painting is shown small, so it reads at a glance on a phone) */
function jeep(g, x, y, dir, bump, turn, riders, sc) {
  const W = BODY[0].length,
    x0 = -R(W / 2),
    by = -15 - bump;
  g.save();
  g.translate(R(x), R(y));
  g.scale(dir < 0 ? -sc : sc, sc);
  g.fillStyle = "rgba(10,12,20,.35)";
  g.fillRect(x0 + 1, 0, W - 2, 2);
  g.fillRect(x0 + 3, 2, W - 6, 1);
  // (the riders first, so the body hides them below the shoulders: heads and shoulders of each climber's map sprite)
  riders.forEach((im, k) => {
    if (!im || !im.complete || !im.naturalWidth) return;
    const fw = im.naturalWidth / 7;
    g.drawImage(im, 6 * fw, 0, fw, 15, x0 + (k ? 12 : 3), by - 8 + (k ? 0 : 1), fw, 15);
  });
  g.drawImage(sprite(), x0, by);
  wheel(g, x0 + 7, -4, turn);
  wheel(g, x0 + 25, -4, turn + 1);
  g.restore();
}
// the dust thrown up behind the back wheel, and the puff when it stops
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
/* draws the road and the jeep for this frame; gives back where the jeep is ({x, y, walking} for the camera), or null
   while the map is locked */
export function roadDraw(g, dt, T, calm) {
  if (!J || !J.P.open) return null;
  const { road, P } = J,
    D = J.drive;
  // (the leg being driven counts as the road ahead until the jeep is on it; the track is laid behind it as it goes)
  const behind = D ? D.from : P.pos;
  for (let i = 0; i <= behind; i++) track(g, road.legs[i].pts);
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
    if (Math.abs(p.dx) > 0.5) J.dir = p.dx > 0 ? 1 : -1;
    // (the road behind the jeep on this drive, and the rest of the drive still ahead as dashes)
    track(g, D.pts, p.i + 1);
    dashes(g, D.pts.slice(p.i), T, calm, Infinity);
    if (u > 0 && !J.started) {
      J.started = true;
      sfx("pebbles");
    }
    if (moving && Math.random() < dt * 22) puff(x - J.dir * 18, y, 1, 4);
    if (u >= 1) {
      J.drive = null;
      J.started = false;
      J.turn = (J.turn || 0) + D.len / 9;
      puff(x, y, 10, 16);
      sfx("pin");
      document.querySelector("#world .wpin.nx.wait")?.classList.replace("wait", "arrive");
    }
  } else {
    const at = P.at ? road.at[P.at] : road.camp;
    x = at[0];
    y = at[1];
    if (P.next) J.dir = road.at[P.next][0] >= x ? 1 : -1;
    J.reveal = Math.min(1, J.reveal + dt / 0.8);
  }
  // the way on: the leg to the next stop, revealed from the jeep's end once it has stopped, and the ring where it ends
  if (P.next && !D) {
    const leg = road.legs[P.pos + 1].pts;
    dashes(g, leg, T, calm, J.reveal >= 1 ? Infinity : Math.max(0, J.reveal * leg.length));
    if (J.reveal > 0.6) ring(g, road.at[P.next][0], road.at[P.next][1], T, calm);
  }
  // dust, under the jeep
  J.dust = J.dust.filter(d => (d.l -= dt) > 0);
  for (const d of J.dust) {
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 6 * dt;
    g.fillStyle = `rgba(226,208,172,${Math.min(0.75, d.l).toFixed(2)})`;
    g.fillRect(R(d.x), R(d.y), d.l > 0.5 ? 2 : 1, d.l > 0.5 ? 2 : 1);
  }
  const ids = memberIds(J.t),
    c0 = charOf(J.t, ids[0]),
    c1 = ids[1] ? charOf(J.t, ids[1]) : c0 === "woman" ? "lumberjack" : "woman",
    bump = moving && !calm ? (Math.floor(dist / 6) % 3 === 0 ? 1 : 0) : 0;
  // (the painting on show at less than 1.6 screen pixels to its own: the jeep at twice its size)
  const sc = g.canvas.clientWidth && g.canvas.clientWidth / g.canvas.width < 1.6 ? 2 : 1;
  jeep(g, x, y, J.dir, bump, (J.turn || 0) + dist / 9, [mini(c1), mini(c0)], sc);
  return { x, y, walking: !!D };
}
