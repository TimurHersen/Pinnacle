import { MAPS } from "../data/content.js";
import { R, SURV, campOf, feet, graph, hsh, mini, routeTo, survey, trailsIn } from "./map-trails.js";
import { mapOpen, posOn } from "../rules/route.js";
import { S, memberIds } from "../core/base.js";
import { LS } from "../core/store.js";
import { RM } from "../scene/state.js";
import { fitWorld } from "./map-fit.js";
import { charOf } from "./climber-select.js";
/* ---------- the living map: the trail, the team walking it, and the weather over the painting ----------
   One canvas over the painting, at the painting's own pixels. The trail runs from the camp from stop to stop; where it
   forks it parts at a junction and meets again at the next one. It's drawn as dots of packed earth: gold where the
   team has walked, cream and moving toward the next stop(s), faint further on. The team (two small climbers) stands
   where they last climbed; after a climb, back on the map, they walk the trail to it. Over it all, clouds drift by
   with their shadows on the ground, birds cross now and then, water sparkles (lava glows), and the camp's fire smokes. */
export let cv = null,
  g = null,
  raf = 0,
  st = null,
  last = 0,
  T = 0,
  DT = 0,
  TEAM = null;
function set(t, mi, shape, canvas, img) {
  const M = MAPS[mi],
    A = M.art[shape];
  const k = mi + "|" + shape,
    same = st && st.k === k && cv === canvas;
  cv = canvas;
  g = cv.getContext("2d");
  g.imageSmoothingEnabled = false;
  if (!same) {
    st = {
      k,
      mi,
      shape,
      A,
      M,
      sv: null,
      clouds: [0, 1, 2, 3].map(i => ({
        x: hsh(i, 1) * A.w,
        y: A.h * (0.04 + hsh(i, 2) * 0.3),
        s: 0.7 + hsh(i, 4) * 0.7,
        v: 3 + hsh(i, 5) * 4
      })),
      birds: [],
      nextBird: 2,
      smoke: [],
      spark: [],
      walk: null
    };
    const go = () => {
      const put = sv => {
        SURV[img.src] = sv;
        if (st && st.k === k) st.sv = sv;
      };
      if (SURV[img.src]) put(SURV[img.src]);
      else survey(img, put);
    };
    if (SURV[img.src]) go();
    else if (img.complete && img.naturalWidth) setTimeout(go, 560);
    else img.addEventListener("load", () => setTimeout(go, 560), { once: true });
  }
  st.t = t;
  st.E = graph(t, M, A);
  // where the team stands, and (if they've moved since this device last saw the map) the walk there
  const pos = posOn(t, mi),
    seenKey = "mapseen." + S.code + "." + mi,
    seen = LS.get(seenKey, null),
    at = pos || "camp";
  if (!st.walk && seen !== at && pos && !RM.matches) {
    const route = routeTo(st.E, pos),
      from = route.findIndex(e => e.from === seen),
      use = from >= 0 ? route.slice(from) : route.slice(-1);
    const pts = use.flatMap(e => e.pts);
    if (pts.length > 1) {
      st.walk = { pts, t0: T + 0.8, dur: Math.min(4.5, 0.8 + pts.length / 50) };
      TEAM = { x: pts[0][0], y: pts[0][1], walking: true };
    }
  }
  LS.set(seenKey, at);
  st.at = pos ? feet(A)[pos] : campOf(A);
  st.trailsIn = trailsIn;
  if (!raf) {
    last = 0;
    raf = requestAnimationFrame(loop);
  }
}
function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
  st = null;
  cv = null;
  TEAM = null;
}
function loop(now) {
  raf = requestAnimationFrame(loop);
  if (!cv || !cv.isConnected) {
    stop();
    return;
  }
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
  if (last && dt < 1 / 31) return;
  last = now;
  T += dt;
  DT = dt;
  if (trailsIn && !st.trailsIn) {
    st.trailsIn = true;
    st.E = graph(st.t, st.M, st.A);
    const pos = posOn(st.t, st.mi);
    st.at = pos ? feet(st.A)[pos] : campOf(st.A);
  }
  draw(dt);
  fitWorld();
}
function dot(x, y, c, o) {
  g.fillStyle = o;
  g.fillRect(R(x) - 1, R(y) - 1, 4, 4);
  g.fillStyle = c;
  g.fillRect(R(x), R(y), 2, 2);
}
function draw(dt) {
  const { A } = st,
    W = A.w,
    H = A.h,
    calm = RM.matches;
  g.clearRect(0, 0, W, H);
  // cloud shadows on the ground
  for (const c of st.clouds) {
    if (!calm) c.x += c.v * dt;
    if (c.x > W + 60) c.x = -60;
    g.fillStyle = "rgba(10,20,30,.10)";
    for (let i = 0; i < 5; i++) {
      const r = R((7 + hsh(i, c.s) * 6) * c.s);
      g.beginPath();
      g.arc(R(c.x + i * 9 * c.s - 18), R(c.y + 60 + hsh(i, 7) * 5), r, 0, 7);
      g.fill();
    }
  }
  // water sparkles, and the lava's glow
  const sv = st.sv;
  if (sv && !calm) {
    if (sv.water.length)
      for (let i = 0; i < 3; i++) {
        const p = sv.water[(Math.random() * sv.water.length) | 0];
        st.spark.push({ x: p % sv.w, y: (p / sv.w) | 0, l: 0.6 });
      }
    st.spark = st.spark.filter(s => (s.l -= dt) > 0);
    for (const s of st.spark) {
      g.fillStyle = s.l > 0.3 ? "#ffffff" : "#d8fbff";
      g.fillRect(s.x, s.y, 1, 1);
      if (s.l > 0.45) {
        g.fillRect(s.x - 1, s.y, 1, 1);
        g.fillRect(s.x + 1, s.y, 1, 1);
      }
    }
    if (sv.glow) {
      g.globalAlpha = 0.18 + 0.14 * Math.sin(T * 2.2) + 0.06 * Math.sin(T * 5.3);
      g.globalCompositeOperation = "lighter";
      g.drawImage(sv.glow, 0, 0);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
    }
  }
  // the trail, along the painted footpaths. Walked: a pair of boot prints every few steps, pressed into the earth.
  // To the next stop: pale chalk dashes, drifting along toward it. Further on: faint pebbles. Up each mountain
  // climbed: a thin line of gold specks to its top.
  for (const e of st.E) {
    const pts = e.pts,
      n = pts.length;
    if (n < 6) continue;
    const dir = i => {
      const a = pts[Math.max(0, i - 2)],
        b = pts[Math.min(n - 1, i + 2)],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy) || 1;
      return [dx / l, dy / l];
    };
    if (e.state === "walked") {
      for (let i = 5, k = 0; i < n - 4; i += 5, k++) {
        const [x, y] = pts[i],
          [ux, uy] = dir(i),
          s2 = k % 2 ? 1.6 : -1.6,
          px = R(x - uy * s2),
          py = R(y + ux * s2);
        g.fillStyle = "rgba(58,34,16,.82)";
        g.fillRect(px, py, 2, 1);
        g.fillRect(px + (ux > 0 ? 1 : 0), py + 1, 1, 1);
        g.fillStyle = "rgba(255,226,170,.35)";
        g.fillRect(px, py - 1, 2, 1);
      }
    } else if (e.state === "open") {
      const off = calm ? 0 : (T * 10) % 9;
      for (let i = 6 + off; i < n - 5; i += 9) {
        const a = pts[R(i)],
          b = pts[Math.min(n - 1, R(i) + 3)],
          tail = Math.min(1, (n - i) / 30);
        g.strokeStyle = `rgba(40,24,12,${(0.55 * tail).toFixed(2)})`;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(a[0], a[1] + 0.5);
        g.lineTo(b[0], b[1] + 0.5);
        g.stroke();
        g.strokeStyle = `rgba(255,246,222,${(0.95 * tail).toFixed(2)})`;
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(a[0], a[1]);
        g.lineTo(b[0], b[1]);
        g.stroke();
      }
    } else if (e.state === "summit") {
      for (let i = 8; i < n - 2; i += 7) {
        const [x, y] = pts[i];
        g.fillStyle = "rgba(40,24,10,.5)";
        g.fillRect(R(x), R(y) + 1, 2, 1);
        g.fillStyle = "#f6c64a";
        g.fillRect(R(x), R(y), 2, 1);
      }
    }
    // (the trail further on: small pale stones with a dark edge, every few steps, clear on grass, rock and snow)
    else {
      for (let i = 6; i < n - 4; i += 6) {
        const [x, y] = pts[i];
        g.fillStyle = "rgba(24,18,14,.6)";
        g.fillRect(R(x) - 1, R(y) - 1, 3, 3);
        g.fillStyle = "rgba(250,240,215,.85)";
        g.fillRect(R(x), R(y), 1, 1);
      }
    }
  }
  // the camp's smoke
  if (!calm) {
    if (Math.random() < dt * 3) st.smoke.push({ x: A.camp[0] + 2, y: A.camp[1] - 6, l: 3 });
    st.smoke = st.smoke.filter(p => (p.l -= dt) > 0);
    for (const p of st.smoke) {
      p.y -= 6 * dt;
      p.x += 2.5 * dt;
      g.fillStyle = `rgba(225,225,232,${((0.5 * p.l) / 3).toFixed(2)})`;
      const z = p.l > 2 ? 2 : 3;
      g.fillRect(R(p.x), R(p.y), z, z);
    }
  }
  // the team: walking the trail to their stop, or standing at it
  let tx = st.at[0],
    ty = st.at[1],
    walking = false,
    flip = false;
  if (st.walk) {
    const w = st.walk,
      k = (T - w.t0) / w.dur;
    if (k >= 1) st.walk = null;
    else {
      const u = Math.max(0, k),
        i = Math.min(w.pts.length - 1, R(u * (w.pts.length - 1))),
        q = w.pts[i],
        q0 = w.pts[Math.max(0, i - 3)];
      tx = q[0];
      ty = q[1];
      walking = u > 0;
      flip = q[0] < q0[0];
    }
  }
  TEAM = { x: tx, y: ty, walking: !!st.walk };
  if (!mapOpen(st.t, st.mi)) {
    TEAM = null;
    return finishDraw(dt);
  }
  // (one behind the other on the path while they walk, side by side when they stop; a soft shadow under each)
  const ids = memberIds(st.t),
    c0 = typeof charOf === "function" ? charOf(st.t, ids[0]) : "lumberjack",
    c1 = ids[1] ? charOf(st.t, ids[1]) : c0 === "woman" ? "lumberjack" : "woman";
  const who = [
    [c0, walking ? (flip ? 6 : -6) : -7],
    [c1, walking ? (flip ? -6 : 6) : 7]
  ];
  for (const [c, dx] of flip ? who.slice().reverse() : who) {
    const im = mini(c);
    if (!im.complete || !im.naturalWidth) continue;
    const fw = im.naturalWidth / 7,
      fh = im.naturalHeight,
      x = R(tx + dx),
      y = R(ty);
    g.fillStyle = "rgba(10,12,20,.35)";
    g.fillRect(x - 5, y - 1, 10, 2);
    g.fillRect(x - 4, y + 1, 8, 1);
    const f = walking ? Math.floor(T * 9 + (dx > 0 ? 3 : 0)) % 6 : 6;
    g.save();
    g.translate(x, 0);
    if (walking ? flip : dx > 0) g.scale(-1, 1);
    g.drawImage(im, f * fw, 0, fw, fh, -R(fw / 2), y - fh + 1, fw, fh);
    g.restore();
  }
  // (a gold marker bobbing over them while they wait)
  if (!walking) {
    const my = R(ty) - 34 - (Math.floor(T * 2.5) % 2) * 2;
    g.fillStyle = "#141018";
    g.fillRect(R(tx) - 5, my - 1, 11, 7);
    g.fillStyle = "#f2b233";
    for (let j = 0; j < 5; j++) g.fillRect(R(tx) - 4 + j, my + j, 9 - 2 * j, 1);
  }
  finishDraw(dt);
}
function finishDraw(dt) {
  const { A } = st,
    W = A.w,
    H = A.h,
    calm = RM.matches;
  // clouds
  for (const c of st.clouds) {
    for (let i = 0; i < 5; i++) {
      const r = R((7 + hsh(i, c.s) * 6) * c.s),
        x = R(c.x + i * 9 * c.s - 18),
        y = R(c.y + hsh(i, 7) * 5);
      g.fillStyle = "rgba(255,255,255,.78)";
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      g.fillStyle = "rgba(200,212,230,.6)";
      g.fillRect(x - r, y + R(r * 0.5), r * 2, R(r * 0.4));
    }
  }
  // birds
  if (!calm) {
    if ((st.nextBird -= dt) <= 0) {
      st.nextBird = 7 + Math.random() * 8;
      const y = H * (0.1 + Math.random() * 0.3);
      for (let i = 0; i < 3; i++) st.birds.push({ x: -10 - i * 9, y: y + (i % 2) * 5, v: 22 });
    }
    st.birds = st.birds.filter(b => (b.x += b.v * dt) < W + 12);
    g.fillStyle = "#1a1a26";
    for (const b of st.birds) {
      const up = Math.floor(T * 6 + b.y) % 2,
        x = R(b.x),
        y = R(b.y);
      for (const [dx, dy] of up
        ? [
            [0, 1],
            [1, 0],
            [2, 1],
            [3, 0],
            [4, 1]
          ]
        : [
            [0, 0],
            [1, 1],
            [2, 1],
            [3, 1],
            [4, 0]
          ])
        g.fillRect(x + dx, y + dy, 1, 1);
    }
  }
}
export const MAPFX = { set, stop, team: () => (st ? TEAM : null), dt: () => DT };
