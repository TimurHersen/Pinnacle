import { MAPS } from "../data/content.js";
import { R, SURV, hsh, survey } from "./map-ground.js";
import { roadDraw, roadSet, roadStop } from "./map-road.js";
import { roadOf } from "../rules/road.js";
import { RM } from "../scene/state.js";
import { fitWorld } from "./map-fit.js";
/* ---------- the living map: the road, the team's jeep, and the weather over the painting ----------
   One canvas over the painting, at the painting's own pixels. The road and the jeep are js/ui/map-road.js; around
   them clouds drift by with their shadows on the ground, birds cross now and then, water sparkles (lava glows), and
   the camp's fire smokes. */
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
      camp: null,
      clouds: [0, 1, 2, 3].map(i => ({
        x: hsh(i, 1) * A.w,
        y: A.h * (0.04 + hsh(i, 2) * 0.3),
        s: 0.7 + hsh(i, 4) * 0.7,
        v: 3 + hsh(i, 5) * 4
      })),
      birds: [],
      nextBird: 2,
      smoke: [],
      spark: []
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
  st.camp = roadOf(mi, shape).fire;
  roadSet(t, mi, shape, T, RM.matches);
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
  roadStop();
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
  draw(dt);
  fitWorld();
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
  // the camp's smoke
  if (!calm) {
    if (Math.random() < dt * 3) st.smoke.push({ x: st.camp[0] + 2, y: st.camp[1] - 6, l: 3 });
    st.smoke = st.smoke.filter(p => (p.l -= dt) > 0);
    for (const p of st.smoke) {
      p.y -= 6 * dt;
      p.x += 2.5 * dt;
      g.fillStyle = `rgba(225,225,232,${((0.5 * p.l) / 3).toFixed(2)})`;
      const z = p.l > 2 ? 2 : 3;
      g.fillRect(R(p.x), R(p.y), z, z);
    }
  }
  // the road and the jeep (where the camera looks while it drives)
  TEAM = roadDraw(g, dt, T, calm);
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
