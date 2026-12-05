import { MAPS } from "../data/content.js";
import { ROADS } from "../data/roads.js";
/* ============================== THE ROAD ==============================
   Each map's road on a painting, worked out once from js/data/roads.js: one smooth line from the camp through every
   stop in the map's order (MAPS[].order), cut into legs, one per stop, each ending exactly where the jeep parks.
   The map draws these legs and the jeep drives along the very same points, so what is drawn is what is driven.
   No DOM here: test/rules.test.js checks every road with checkRoad. */
const ROAD_CACHE = {};
// a centripetal Catmull-Rom curve from b to c (a and d the knots either side), as points about a pixel apart; it
// passes through every knot, and the centripetal form never loops or overshoots into a knot's neighbour
function roadSpan(a, b, c, d) {
  const tj = (p, q) => Math.max(1e-3, Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1]))),
    t1 = tj(a, b),
    t2 = t1 + tj(b, c),
    t3 = t2 + tj(c, d),
    n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]))),
    out = [];
  const lerp = (p, q, ta, tb, u) => {
    const k = tb === ta ? 0 : (u - ta) / (tb - ta);
    return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  };
  for (let i = 0; i < n; i++) {
    const u = t1 + ((t2 - t1) * i) / n,
      A1 = lerp(a, b, 0, t1, u),
      A2 = lerp(b, c, t1, t2, u),
      A3 = lerp(c, d, t2, t3, u),
      B1 = lerp(A1, A2, 0, t2, u),
      B2 = lerp(A2, A3, t1, t3, u);
    out.push(lerp(B1, B2, t1, t2, u));
  }
  return out;
}
// (the knot before the first and after the last: the end knots mirrored, so the road leaves and arrives straight)
const roadMirror = (p, q) => [2 * p[0] - q[0], 2 * p[1] - q[1]];
/* the road on map mi's painting of this shape ("wide" or "tall"):
   { camp (where the road starts), fire (the painted camp), order, at: {id: [x,y]}, pin: {id: [x,y]},
   legs: [{ from, to, pts }] }, legs[i] ending at order[i] */
export function roadOf(mi, shape) {
  const key = mi + "|" + shape;
  if (ROAD_CACHE[key]) return ROAD_CACHE[key];
  const M = MAPS[mi],
    R = ROADS[M.id][shape],
    knots = [{ p: R.start || R.camp, stop: "camp" }];
  for (const id of M.order) {
    for (const v of R.stops[id].via || []) knots.push({ p: v });
    knots.push({ p: R.stops[id].at, stop: id });
  }
  const P = knots.map(k => k.p),
    legs = [];
  let cur = { from: "camp", pts: [] };
  for (let i = 0; i + 1 < P.length; i++) {
    const a = i ? P[i - 1] : roadMirror(P[0], P[1]),
      d = i + 2 < P.length ? P[i + 2] : roadMirror(P[i + 1], P[i]);
    cur.pts.push(...roadSpan(a, P[i], P[i + 1], d));
    if (knots[i + 1].stop) {
      cur.pts.push(P[i + 1].slice());
      cur.to = knots[i + 1].stop;
      legs.push(cur);
      cur = { from: cur.to, pts: [] };
    }
  }
  const at = {},
    pin = {};
  for (const id of M.order) {
    at[id] = R.stops[id].at;
    pin[id] = R.stops[id].pin;
  }
  return (ROAD_CACHE[key] = { camp: R.start || R.camp, fire: R.camp, order: M.order, at, pin, legs });
}
// (forget the roads worked out so far: for the rules tests, which change the data to check the check)
export function roadCacheClear() {
  for (const k in ROAD_CACHE) delete ROAD_CACHE[k];
}
// where on the road a stop is: -1 for the camp, else its place in the order
export const stopIndex = (road, id) => (id === "camp" || id == null ? -1 : road.order.indexOf(id));
// the road driven from one stop to a later one (by index, -1 the camp), as one line of points
export function drive(road, from, to) {
  const out = [];
  for (let i = Math.max(0, from + 1); i <= to; i++)
    out.push(...(out.length ? road.legs[i].pts.slice(1) : road.legs[i].pts));
  if (!out.length) out.push(from < 0 ? road.camp.slice() : road.at[road.order[from]].slice());
  return out;
}
// (two segments cross where each one's ends lie on opposite sides of the other)
function roadCross(p, q, r, s) {
  const o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  return o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0;
}
/* everything that would make the road wrong, as sentences (none: it's sound). A road is sound when it has one leg per
   stop in the map's order, each leg starts where the one before ends (the first at the camp) and ends exactly where
   its stop's jeep parks, no step along it jumps, it stays inside the painting, the stops are apart, and no leg
   crosses or touches another except a neighbour where they meet. */
export function checkRoad(mi, shape, w, h) {
  const M = MAPS[mi],
    R = ROADS[M.id]?.[shape],
    bad = [];
  if (!R) return [`${M.id} ${shape}: no road`];
  const ids = Object.keys(R.stops);
  if (ids.length !== M.order.length || M.order.some(k => !R.stops[k]))
    return [`${M.id} ${shape}: the stops (${ids}) are not the map's order (${M.order})`];
  const road = roadOf(mi, shape),
    same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01;
  if (road.legs.length !== M.order.length) bad.push(`${M.id} ${shape}: ${road.legs.length} legs`);
  road.legs.forEach((L, i) => {
    const want = i ? road.at[M.order[i - 1]] : road.camp,
      name = `${M.id} ${shape} leg ${L.from}>${L.to}`;
    if (L.to !== M.order[i] || L.from !== (i ? M.order[i - 1] : "camp")) bad.push(`${name}: out of order`);
    if (!same(L.pts[0], want)) bad.push(`${name}: doesn't start at ${L.from}`);
    if (!same(L.pts[L.pts.length - 1], road.at[L.to])) bad.push(`${name}: doesn't end at ${L.to}`);
    for (let k = 1; k < L.pts.length; k++)
      if (Math.hypot(L.pts[k][0] - L.pts[k - 1][0], L.pts[k][1] - L.pts[k - 1][1]) > 3) {
        bad.push(`${name}: a gap at ${L.pts[k].map(Math.round)}`);
        break;
      }
    if (L.pts.some(([x, y]) => x < 4 || y < 4 || x > w - 4 || y > h - 4)) bad.push(`${name}: leaves the painting`);
  });
  const stops = [road.camp, ...M.order.map(k => road.at[k])];
  for (let i = 0; i < stops.length; i++)
    for (let j = i + 1; j < stops.length; j++)
      if (Math.hypot(stops[i][0] - stops[j][0], stops[i][1] - stops[j][1]) < 24)
        bad.push(`${M.id} ${shape}: stops ${i} and ${j} are too close`);
  // (each leg against every other but its neighbours, a few pixels' steps at a time, and neighbours past their joint)
  const coarse = L => L.pts.filter((p, k) => k % 3 === 0 || k === L.pts.length - 1);
  const C = road.legs.map(coarse);
  for (let i = 0; i < C.length; i++)
    for (let j = i + 1; j < C.length; j++) {
      const A = j === i + 1 ? C[i].slice(0, -3) : C[i],
        B = j === i + 1 ? C[j].slice(3) : C[j];
      let hit = false;
      for (let a = 0; a + 1 < A.length && !hit; a++)
        for (let b = 0; b + 1 < B.length && !hit; b++) hit = roadCross(A[a], A[a + 1], B[b], B[b + 1]);
      if (hit) bad.push(`${M.id} ${shape}: legs to ${road.legs[i].to} and ${road.legs[j].to} cross`);
    }
  // (and within a leg, no loop)
  C.forEach((L, i) => {
    for (let a = 0; a + 1 < L.length; a++)
      for (let b = a + 2; b + 1 < L.length; b++)
        if (roadCross(L[a], L[a + 1], L[b], L[b + 1])) {
          bad.push(`${M.id} ${shape}: the leg to ${road.legs[i].to} loops`);
          return;
        }
  });
  return bad;
}
