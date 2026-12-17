import {
  calm,
  face,
  flag,
  flakes,
  mask,
  peak,
  rims,
  sky,
  src,
  stars,
  streaks,
  survey,
  team,
  trees,
  wisps
} from "./title-survey.js";
import { drawMini, light, miniAt, newFlake, newStreak, newWisp, rnd } from "./title-sky.js";
import { myChar } from "./profile-panel.js";
import { LS } from "../core/store.js";
import { RM } from "../scene/state.js";
/* ---------- the painting comes alive: one transparent canvas at the painting's own pixels, laid exactly over it
   (as object-fit:cover places it), so everything drawn is in the same big pixels. The summit flag flutters, snow
   blows off the peak in the wind, the sea of clouds slowly drifts (soft puffs that move only where the painting has
   cloud, so they pass behind the cliff and the climber) and small flocks of birds cross the sky, one already on its
   way when the screen opens, near ones larger and quicker than far ones, each bird beating its wings in its own time
   and gliding now and then. Light snow drifts down across the whole scene on the summit's wind, near flakes quicker
   than far ones; thin high clouds slide across the sky behind the peak; the pines' tops sway a pixel in the gusts;
   and the climber on the cliff breathes out little clouds in the cold. With reduced motion nothing runs. ---------- */
export let cv = null,
  g = null,
  img = null,
  raf = 0,
  last = 0,
  t = 0,
  W = 0,
  H = 0,
  snow = [],
  birds = [],
  nextBird = 0,
  breath = [],
  nextBreath = 2,
  day = false;
function place() {
  if (!cv || !img || !img.naturalWidth) return;
  const r = img.getBoundingClientRect(),
    s = Math.max(r.width / W, r.height / H),
    cs = getComputedStyle(img)
      .objectPosition.split(" ")
      .map(v => parseFloat(v) / 100),
    px = isNaN(cs[0]) ? 0.5 : cs[0],
    py = isNaN(cs[1]) ? 0.7 : cs[1];
  Object.assign(cv.style, {
    left: r.left + (r.width - W * s) * px + "px",
    top: r.top + (r.height - H * s) * py + "px",
    width: W * s + "px",
    height: H * s + "px"
  });
}
function draw(dt) {
  t += dt;
  g.clearRect(0, 0, W, H);
  // thin streaks of high cloud sliding across the sky, behind the peak: the sky lifted toward white, tapered
  if (sky)
    for (const s of streaks) {
      s.x += s.v * dt;
      if (s.x > W + 4) Object.assign(s, newStreak(-s.len - 4));
      for (let k = 0; k < s.len; k++) {
        const x = Math.round(s.x + k),
          f = k / s.len,
          rows = f > 0.18 && f < 0.82 ? 2 : 1;
        for (let j = 0; j < rows; j++) {
          const y = s.y + j;
          if (x < 0 || x >= W || !sky[y * W + x]) continue;
          const i = (y * W + x) * 4,
            m = f > 0.3 && f < 0.7 ? 0.34 : 0.2;
          g.fillStyle = `rgb(${(src[i] + (255 - src[i]) * m) | 0},${(src[i + 1] + (255 - src[i + 1]) * m) | 0},${(src[i + 2] + (255 - src[i + 2]) * m) | 0})`;
          g.fillRect(x, y, 1, 1);
        }
      }
    }
  // the pines' crowns lean a pixel downwind in the gusts and back, the very tops most
  {
    const gust = Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3 + 1) * 0.25 + Math.sin(t * 0.37) * 0.35;
    for (const r of trees) {
      const o = Math.round(gust * 1.4 * r.f);
      if (!o) continue;
      for (let i = 0; i < r.px.length; i++) {
        const c = r.px[i];
        g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
        g.fillRect(r.a + i + o, r.y, 1, 1);
      }
      const bg = o > 0 ? r.l : r.r;
      g.fillStyle = `rgb(${bg[0]},${bg[1]},${bg[2]})`;
      for (let k = 0; k < Math.abs(o); k++) g.fillRect(o > 0 ? r.a + k : r.b - k, r.y, 1, 1);
    }
  }
  // sunlight slowly sweeping along the cloud tops: rim pixels brighten as a broad, slanted band passes over them
  g.fillStyle = "#fffdf1";
  for (let i = 0; i < rims.length; i += 2) {
    const x = rims[i],
      y = rims[i + 1],
      v = Math.sin(x * 0.045 + y * 0.03 - t * 0.5);
    if (v > 0.82) g.fillRect(x, y, 1, 1);
  }
  // thin streaks of mist drifting through the cloud sea, in the clouds' own colours lifted a little, only over cloud
  for (const w of wisps) {
    w.x += w.v * dt;
    if (w.x < -w.len - 4 || w.x > W + w.len + 4)
      Object.assign(w, newWisp(w.v > 0 ? -w.len - 2 : W + w.len + 2), { v: w.v });
    for (let k = 0; k < w.len; k++) {
      const x = Math.round(w.x + k),
        f = k / w.len,
        rows = f > 0.2 && f < 0.8 ? w.th : 1;
      for (let j = 0; j < rows; j++) {
        const y = w.y + j;
        if (x < 0 || x >= W || !mask[y * W + x]) continue;
        const i = (y * W + x) * 4,
          m = 0.42;
        g.fillStyle = `rgb(${(src[i] + (255 - src[i]) * m) | 0},${(src[i + 1] + (253 - src[i + 1]) * m) | 0},${(src[i + 2] + (246 - src[i + 2]) * m) | 0})`;
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  // the summit flag, rippling in the wind: the cloth redrawn with each column lifted or dropped a pixel in a wave
  if (flag) {
    const f = flag;
    g.fillStyle = `rgb(${f.sky[0]},${f.sky[1]},${f.sky[2]})`;
    g.fillRect(f.x0 + 1, f.y0 - 1, f.x1 - f.x0 + 2, f.y1 - f.y0 + 3);
    for (const [x, y, c] of f.cloth) {
      if (x === f.x0) continue;
      const k = x - f.x0,
        dy = Math.round(Math.sin(t * 7 - k * 1.1) * (k / (f.x1 - f.x0 + 1)) * 1.2);
      g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
      g.fillRect(x, y + dy, 1, 1);
    }
    for (const [x, y, c] of f.cloth)
      if (x === f.x0) {
        g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
        g.fillRect(x, y, 1, 1);
      }
  }
  // snow blown off the summit, streaming away downwind and thinning out
  if (peak) {
    if (Math.random() < dt * 14)
      snow.push({
        x: peak.x + rnd(-1, 2),
        y: peak.y + rnd(0, 4),
        vx: rnd(8, 16),
        vy: rnd(-1.5, 1.5),
        life: 0,
        max: rnd(1.4, 2.8)
      });
    snow = snow.filter(s => (s.life += dt) < s.max);
    for (const s of snow) {
      s.x += s.vx * dt;
      s.y += (s.vy + Math.sin(t * 3 + s.max * 9) * 1.2) * dt;
      const a = s.life / s.max;
      g.fillStyle = a < 0.45 ? "#ffffff" : a < 0.8 ? "#e3ecfb" : "#c7d4f0";
      g.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
    }
  }
  // the rope team: the player's own climber in front at the edge and a partner behind (the last partner's climber if
  // there is one, else the one that goes with it), both at the map's own small size, tied together by a rope that
  // dips between them
  if (team) {
    const mine = typeof myChar === "function" ? myChar() : "lumberjack",
      pair = { lumberjack: "woman", woman: "lumberjack", modcut: "redcat", redcat: "modcut" },
      other = LS.get("partnerChar", null) || pair[mine] || "woman",
      L = miniAt(mine),
      Sd = miniAt(other === mine ? pair[mine] : other);
    const tie = (im, [x, y]) => [x + 1, y - 10],
      a = tie(Sd, team.second),
      z = tie(L, team.lead);
    // (the rope: a dip between the two harnesses, in the rope's own orange, a shade under it)
    for (let k = 0; k <= 24; k++) {
      const u = k / 24,
        x = Math.round(a[0] + (z[0] - a[0]) * u),
        y = Math.round(a[1] + (z[1] - a[1]) * u + Math.sin(Math.PI * u) * 4);
      g.fillStyle = "#7a3e1e";
      g.fillRect(x, y + 1, 1, 1);
      g.fillStyle = k % 5 === 2 ? "#e0a066" : "#b8642e";
      g.fillRect(x, y, 1, 1);
    }
    drawMini(Sd, team.second, 6);
    drawMini(L, team.lead, 6);
  }
  // the time of day, from the player's own clock: a wash of light over the painting (cool before dawn, warm at sunrise
  // and sunset, nothing by day, deep blue at night), and in the dark, stars and the northern lights in the open sky
  if (!day) {
    const L = light();
    if (L.a1 > 0.002 || L.a2 > 0.002) {
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, `rgba(${L.c1},${L.a1.toFixed(3)})`);
      gr.addColorStop(1, `rgba(${L.c2},${L.a2.toFixed(3)})`);
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
    }
    if (L.stars > 0.02 && sky) {
      for (const s of stars) {
        const tw = 0.55 + 0.45 * Math.sin(t * s.v + s.p);
        g.fillStyle = `rgba(255,255,255,${(L.stars * tw * s.b).toFixed(3)})`;
        g.fillRect(s.x, s.y, 1, 1);
      }
    }
    if (L.aurora > 0.02 && sky) {
      const top = Math.floor(H * (H > W ? 0.04 : 0.05)),
        band = H > W ? 28 : 20;
      for (let x = 0; x < W; x++) {
        const y0 = Math.round(
            top + band * 0.6 + Math.sin(x * 0.035 + t * 0.18) * 5 + Math.sin(x * 0.011 - t * 0.07) * 8
          ),
          len = band * (0.6 + 0.4 * Math.sin(x * 0.05 + t * 0.3)),
          glow = 0.55 + 0.45 * Math.sin(x * 0.02 - t * 0.25);
        for (let j = 0; j < len; j++) {
          const y = y0 - j;
          if (y < 0 || y >= H || !sky[y * W + x]) continue;
          const k = j / len,
            a = L.aurora * glow * (1 - k) * 0.42;
          if (a < 0.01) continue;
          g.fillStyle = k < 0.55 ? `rgba(110,255,170,${a.toFixed(3)})` : `rgba(170,130,255,${(a * 0.8).toFixed(3)})`;
          g.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  // the climber's breath: every few seconds a little cloud leaves their face and drifts off on the wind
  if (face) {
    if ((nextBreath -= dt) <= 0) {
      nextBreath = rnd(3, 4.6);
      for (let k = 0; k < 3; k++)
        breath.push({
          x: face.x + k * 0.6,
          y: face.y + rnd(-0.5, 0.5),
          vx: rnd(3, 6),
          vy: rnd(-3, -1.5),
          l: 0,
          m: rnd(1, 1.5)
        });
    }
    breath = breath.filter(b => (b.l += dt) < b.m);
    for (const b of breath) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= 0.98;
      const a = b.l / b.m;
      g.fillStyle = a < 0.35 ? "#ffffff" : a < 0.7 ? "#e6eefc" : "#c9d6f1";
      g.fillRect(Math.round(b.x), Math.round(b.y), a < 0.5 ? 2 : 1, 1);
    }
  }
  // light snow over the whole scene
  for (const f of flakes) {
    f.y += f.vy * dt;
    f.x += (f.vx + Math.sin(t * 1.7 + f.ph) * (f.far ? 1 : 2)) * dt;
    if (f.y > H + 2 || f.x > W + 2) Object.assign(f, newFlake(false));
    g.fillStyle = f.far ? "#dfe6f8" : "#ffffff";
    g.fillRect(Math.round(f.x), Math.round(f.y), 1, 1);
  }
  // small flocks crossing the sky: two or three birds in a loose line, the first already partway across when the
  // screen opens; a near flock (larger, darker, quicker) or a far one (a small dot of a bird, paler, slower)
  if ((nextBird -= dt) <= 0) {
    const first = !birds.length && nextBird > -1 && t < 1;
    nextBird = rnd(6, 11);
    const dir = Math.random() < 0.5 ? 1 : -1,
      far = Math.random() < 0.4,
      y = rnd(H * 0.07, H * (H > W ? 0.22 : 0.32)),
      v = (far ? rnd(5, 7) : rnd(9, 13)) * dir,
      n = Math.random() < 0.5 ? 3 : 2;
    let x = dir > 0 ? -8 : W + 8;
    if (first) x = dir > 0 ? rnd(W * 0.15, W * 0.45) : rnd(W * 0.55, W * 0.85);
    for (let i = 0; i < n; i++)
      birds.push({
        x: x - dir * i * rnd(7, 10) * (far ? 0.6 : 1),
        y: y + i * rnd(1.5, 4) * (far ? 0.6 : 1),
        v: v * rnd(0.96, 1.04),
        far,
        ph: rnd(0, 6),
        glide: 0
      });
  }
  birds = birds.filter(b => (b.x += b.v * dt) > -14 && b.x < W + 14);
  for (const b of birds) {
    // (a few beats, then a moment's glide with the wings held level)
    if (b.glide > 0) b.glide -= dt;
    else if (Math.random() < dt * 0.25) b.glide = rnd(0.6, 1.4);
    const up = b.glide > 0 ? 2 : Math.floor(t * (b.far ? 6 : 5) + b.ph) % 2,
      x = Math.round(b.x),
      y = Math.round(b.y + Math.sin(t * 1.3 + b.ph) * 1.2);
    g.fillStyle = b.far ? "#7d84b8" : "#4b4f86";
    const shape = b.far
      ? up === 1
        ? [
            [0, 1],
            [1, 0],
            [2, 1]
          ]
        : [
            [0, 0],
            [1, 1],
            [2, 0]
          ]
      : up === 2
        ? [
            [0, 1],
            [1, 1],
            [2, 1],
            [3, 1],
            [4, 1]
          ]
        : up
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
            ];
    for (const [dx, dy] of shape) g.fillRect(x + dx, y + dy, 1, 1);
  }
}
function loop(now) {
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - (last || now)) / 1000);
  if (dt < 1 / 30 && last) return;
  last = now;
  draw(dt || 1 / 30);
}
async function start(el) {
  if (RM.matches) return;
  img = el;
  if (!img.complete)
    await new Promise(r => {
      img.addEventListener("load", r, { once: true });
      img.addEventListener("error", r, { once: true });
    });
  if (!img.naturalWidth) return;
  if (!cv) {
    cv = document.createElement("canvas");
    cv.className = "tfx";
    document.querySelector(".scene").appendChild(cv);
    g = cv.getContext("2d");
  }
  if (cv.dataset.src !== img.currentSrc) {
    cv.dataset.src = img.currentSrc;
    W = cv.width = img.naturalWidth;
    H = cv.height = img.naturalHeight;
    survey();
    day = /title-day/.test(img.currentSrc);
    if (day) calm();
    snow = [];
    birds = [];
    breath = [];
  }
  place();
  cancelAnimationFrame(raf);
  last = 0;
  raf = requestAnimationFrame(loop);
}
function stop() {
  cancelAnimationFrame(raf);
  raf = 0;
  snow = [];
  birds = [];
  if (g) g.clearRect(0, 0, W, H);
}
addEventListener("resize", () => {
  place();
  setTimeout(place, 250);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) cancelAnimationFrame(raf);
  else if (document.body.classList.contains("home") && cv && img) {
    last = 0;
    raf = requestAnimationFrame(loop);
  }
});
export const TFX = { start, stop, place };
