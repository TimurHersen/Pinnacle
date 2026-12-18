import { asset } from "../core/base.js";
import { RM } from "../scene/state.js";
/* ---------- the title's living scene (owner, 2026-12-18: the title was the reference picture copied, with two
   children who aren't in the game, and nothing moved). It is drawn from the game's own art: Greenvale's valley
   painting (assets/themes/green/valley.png: sky, the snowy peak, the waterfall and the forest), its camp ledge in the
   front, and on it the real small Onyx and Ember (with Ash on her pack), looking out at the peak. Everything is in
   the painting's own big pixels, a whole number of device pixels each: the climbers breathe, now and then one looks
   up or takes a drink; the summit flag flutters and the wind blows snow off the peak; the waterfall pours; clouds
   drift across the sky and a small flock of birds crosses it now and then. With reduced motion it is one still
   picture. Tempos from ANIMATION_BIBLE.md: breath 4 fps, work 6, flag 8. ---------- */

// where things are in the valley painting (688 x 384): the main peak's tip, the falling water, the sky's band
// (and, for an upright phone, the middle of the valley view: the waterfall at the left, the lake and bridge)
const PAINT = { src: "assets/themes/green/valley.png", tip: [356, 28], water: [68, 222, 112, 312], vale: 150 };
const CLIPS = { idle: 4, look: 9, drink: 9 };
const WHO = ["modcut", "redcat"];

const img = src =>
  new Promise(ok => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = asset(src);
  });
const pixels = im => {
  const c = document.createElement("canvas");
  c.width = im.width;
  c.height = im.height;
  const g = c.getContext("2d");
  g.drawImage(im, 0, 0);
  return g.getImageData(0, 0, im.width, im.height);
};
// where a frame's figure stands: the middle of its lowest opaque row
function feet(im) {
  const d = pixels(im).data,
    w = im.width;
  for (let y = im.height - 1; y >= 0; y--) {
    let a = -1,
      b = -1;
    for (let x = 0; x < w; x++)
      if (d[(y * w + x) * 4 + 3] > 0) {
        if (a < 0) a = x;
        b = x;
      }
    if (a >= 0) return [(a + b) >> 1, y + 1];
  }
  return [w >> 1, im.height];
}

let A = null; // the loaded art
async function load() {
  if (A) return A;
  const [valley, ledge, ...clouds] = await Promise.all([
    img(PAINT.src),
    img("assets/themes/green/ledge.png"),
    ...[0, 1, 2].map(i => img(`assets/clouds/${i}.png`))
  ]);
  const team = await Promise.all(
    WHO.map(async who => {
      const clips = {};
      for (const [k, n] of Object.entries(CLIPS)) {
        const fr = (
          await Promise.all(Array.from({ length: n }, (_, i) => img(`assets/climbers/${who}/${k}/${i}.png`)))
        ).filter(Boolean);
        if (fr.length) clips[k] = { fr, at: feet(fr[0]) };
      }
      return clips;
    })
  );
  if (!valley) return null;
  const v = pixels(valley),
    sky = [v.data[(344 + 0) * 4], v.data[344 * 4 + 1], v.data[344 * 4 + 2]];
  // (the falling water: the bright pixels in its box, kept column by column so they can be poured downward)
  const [x0, y0, x1, y1] = PAINT.water,
    water = [];
  for (let x = x0; x <= x1; x++) {
    const col = [];
    for (let y = y0; y <= y1; y++) {
      const i = (y * v.width + x) * 4;
      if (Math.min(v.data[i], v.data[i + 1], v.data[i + 2]) > 160)
        col.push([y, v.data[i], v.data[i + 1], v.data[i + 2]]);
    }
    if (col.length > 6) water.push([x, col]);
  }
  // (the top of the ledge's walkable middle: where the climbers' boots go)
  let top = 0;
  if (ledge) {
    const d = pixels(ledge).data,
      mx = ledge.width >> 1;
    while (top < ledge.height && d[(top * ledge.width + mx) * 4 + 3] === 0) top++;
  }
  A = { valley, ledge, ledgeTop: top, clouds: clouds.filter(Boolean), team, sky, water };
  return A;
}

// ---------- the scene's state ----------
let cv = null,
  g = null,
  buf = null,
  bg = null,
  raf = 0,
  t0 = 0,
  L = null; // layout: art size, device pixels per art pixel, where things sit
const rnd = (a, b) => a + Math.random() * (b - a);
const clouds = [],
  snow = [],
  flock = { t: 0, birds: [] },
  acts = [
    { clip: "idle", t: 0, next: rnd(4, 8) },
    { clip: "idle", t: 0, next: rnd(8, 13) }
  ];

function layout() {
  const W = cv.clientWidth || innerWidth,
    H = cv.clientHeight || innerHeight,
    dpr = devicePixelRatio || 1,
    // (a phone shows about 195 art pixels across, a desktop about 480: two and three CSS pixels to one art pixel)
    s = Math.max(2, Math.floor(Math.min(W / 190, H / 300))),
    k = Math.max(1, Math.round(s * dpr)),
    w = Math.ceil((W * dpr) / k),
    h = Math.ceil((H * dpr) / k),
    tall = H > W * 1.1,
    V = A.valley,
    // (on a short screen the painting's foot sinks under the ledge, enough that the summit and its flag stay in view)
    // (an upright phone: the sign and the menu cover the summit, so the view is the valley under them instead, the
    // waterfall and the lake beside the ledge)
    vy = tall ? h - V.height : Math.max(h - V.height, Math.min(0, 18 - PAINT.tip[1])),
    vx = Math.min(0, Math.max(w - V.width, Math.round(tall ? w * 0.5 - PAINT.vale : w * 0.6 - PAINT.tip[0]))),
    lw = A.ledge ? A.ledge.width : 0,
    lx = tall ? w - lw + 40 : w - lw + 10,
    ly = h - (tall ? 62 : 74) - A.ledgeTop;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  buf.width = w;
  buf.height = h;
  // (the two stand on the ledge's open middle, a little apart, Onyx nearer the edge)
  // (their boots a few pixels into the ledge's mossy top, which is seen a little from above)
  const foot = ly + A.ledgeTop + 6,
    span = [lx + 80, Math.min(w - 20, lx + lw - 40)],
    xs = [Math.round(span[0] + (span[1] - span[0]) * 0.3), Math.round(span[0] + (span[1] - span[0]) * 0.72)];
  L = { w, h, k, vx, vy, lx, ly, foot, xs, tall };
  if (!clouds.length)
    for (let i = 0; i < 4; i++)
      clouds.push({ x: rnd(-40, w), y: rnd(4, Math.max(20, vy + PAINT.tip[1] + 20)), v: rnd(1.2, 3.2), n: i % 3 });
}

// ---------- drawing ----------
const px = (c, x, y, col) => {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), 1, 1);
};
function drawSky(c) {
  const { w, vy } = L,
    [r, gg, b] = A.sky;
  c.fillStyle = `rgb(${r},${gg},${b})`;
  c.fillRect(0, 0, w, Math.max(0, vy) + 1);
  // (above the painting the sky deepens upward in a few stepped bands, as the climb's backdrop does)
  for (let i = 1; i <= 5; i++) {
    const hh = vy - i * 18;
    if (hh <= 0) break;
    c.fillStyle = `rgb(${Math.round(r * (1 - i * 0.06))},${Math.round(gg * (1 - i * 0.06))},${Math.round(b * (1 - i * 0.03))})`;
    c.fillRect(0, 0, w, hh);
  }
}
function drawValley(c, t) {
  const V = A.valley,
    { vx, vy, w } = L;
  for (let x = vx; x < w; x += V.width) c.drawImage(V, x, vy);
  if (vx > 0) {
    c.save();
    c.translate(vx, vy);
    c.scale(-1, 1);
    c.drawImage(V, 0, 0);
    c.restore();
  }
  // the waterfall pours: each column's bright pixels shift down a pixel at a time, wrapping round
  const step = Math.floor(t * 14);
  for (const [x, col] of A.water) {
    const n = col.length;
    for (let i = 0; i < n; i++) {
      const [, r, gg, b] = col[(((i - step) % n) + n) % n];
      px(c, vx + x, vy + col[i][0], `rgb(${r},${gg},${b})`);
    }
  }
}
function drawFlag(c, t) {
  const x = L.vx + PAINT.tip[0],
    y = L.vy + PAINT.tip[1];
  c.fillStyle = "#3a2a24";
  c.fillRect(x, y - 8, 1, 8);
  // (the cloth: six pixels out, its tail rising and falling as it flutters, 8 frames a second)
  const f = Math.floor(t * 8) % 4,
    wave = [0, 1, 0, -1];
  for (let i = 0; i < 6; i++) {
    const dy = i > 2 ? wave[(f + i) % 4] : 0;
    c.fillStyle = "#7a1418";
    c.fillRect(x + 1 + i, y - 8 + dy, 1, 4);
    c.fillStyle = i < 5 ? "#d8323a" : "#a81c24";
    c.fillRect(x + 1 + i, y - 8 + dy, 1, 3);
  }
}
function drawSnow(c, dt) {
  // (the wind blows a plume of snow off the summit, to the right, the flakes thinning as they go)
  if (Math.random() < dt * 9)
    snow.push({
      x: L.vx + PAINT.tip[0] + rnd(-2, 2),
      y: L.vy + PAINT.tip[1] + rnd(0, 4),
      vx: rnd(6, 12),
      vy: rnd(-1.5, 1.5),
      life: rnd(2, 4.5)
    });
  for (let i = snow.length - 1; i >= 0; i--) {
    const s = snow[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    if (s.life <= 0) snow.splice(i, 1);
    else px(c, s.x, s.y, s.life > 1.2 ? "#ffffff" : "#d8ecff");
  }
}
function drawClouds(c, dt) {
  for (const k of clouds) {
    const im = A.clouds[k.n];
    if (!im) continue;
    k.x += k.v * dt;
    if (k.x > L.w + 4) {
      k.x = -im.width - rnd(0, 60);
      k.y = rnd(4, Math.max(20, L.vy + PAINT.tip[1] + 20));
    }
    c.drawImage(im, Math.round(k.x), Math.round(k.y));
  }
}
// a few small birds cross the sky now and then, beating their wings in their own time
function drawBirds(c, dt) {
  flock.t -= dt;
  if (flock.t <= 0 && !flock.birds.length) {
    const y = rnd(14, Math.max(30, L.vy + 60)),
      n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++)
      flock.birds.push({ x: -6 - i * rnd(5, 9), y: y + rnd(-5, 5), v: rnd(13, 17), ph: Math.random() * 4 });
    flock.t = rnd(14, 24);
  }
  for (let i = flock.birds.length - 1; i >= 0; i--) {
    const b = flock.birds[i];
    b.x += b.v * dt;
    b.ph += dt * 7;
    if (b.x > L.w + 6) {
      flock.birds.splice(i, 1);
      continue;
    }
    const up = Math.floor(b.ph) % 2 === 0,
      x = Math.round(b.x),
      y = Math.round(b.y);
    c.fillStyle = "#2a3150";
    c.fillRect(x, y, 1, 1);
    c.fillRect(x - 1, y + (up ? -1 : 0), 1, 1);
    c.fillRect(x + 1, y + (up ? -1 : 0), 1, 1);
    if (!up) {
      c.fillRect(x - 2, y + 1, 1, 1);
      c.fillRect(x + 2, y + 1, 1, 1);
    }
  }
}
function drawTeam(c, t, dt) {
  if (A.ledge) c.drawImage(A.ledge, L.lx, L.ly);
  A.team.forEach((clips, i) => {
    const a = acts[i];
    a.t += dt;
    let C = clips[a.clip] || clips.idle,
      f;
    if (a.clip === "idle") {
      // (breathing, 4 frames a second; the two out of step)
      f = Math.floor(t * 4 + i * 2) % C.fr.length;
      a.next -= dt;
      if (a.next <= 0) {
        const k = Math.random() < 0.6 ? "look" : "drink";
        if (clips[k] && !acts.some(o => o !== a && o.clip !== "idle")) {
          a.clip = k;
          a.t = 0;
          C = clips[k];
          f = 0;
        } else a.next = rnd(2, 4);
      }
    } else {
      f = Math.floor(a.t * 6);
      if (f >= C.fr.length) {
        a.clip = "idle";
        a.next = rnd(7, 13);
        C = clips.idle;
        f = 0;
      }
    }
    if (!C) return;
    // (both look out at the peak: drawn mirrored, placed by their boots)
    const im = C.fr[f],
      [fx, fy] = C.at,
      x = L.xs[i],
      y = L.foot;
    c.save();
    c.translate(x, y);
    c.scale(-1, 1);
    c.drawImage(im, -fx, -fy);
    c.restore();
  });
}

let last = 0;
function frame(now) {
  raf = 0;
  if (!cv || !L) return;
  // (30 pictures a second are plenty for motion this slow, and spare a phone's battery)
  if (last && now - last < 30) {
    if (!RM.matches) raf = requestAnimationFrame(frame);
    return;
  }
  // (an animation frame's time can be a little before the moment the scene started)
  const t = Math.max(0, (now - t0) / 1000),
    dt = Math.max(0, Math.min(0.1, last ? (now - last) / 1000 : 0));
  last = now;
  const c = buf.getContext("2d");
  c.imageSmoothingEnabled = false;
  drawSky(c);
  drawValley(c, t);
  drawClouds(c, dt);
  drawFlag(c, t);
  drawSnow(c, dt);
  drawBirds(c, dt);
  drawTeam(c, t, dt);
  g.imageSmoothingEnabled = false;
  g.drawImage(buf, 0, 0, L.w * L.k, L.h * L.k);
  if (!RM.matches) raf = requestAnimationFrame(frame);
}

// the scene into a canvas (the title's #menubg); calls ready() once its first picture is drawn
async function start(canvas, ready) {
  stop();
  cv = canvas;
  g = cv.getContext("2d");
  buf = buf || document.createElement("canvas");
  if (!(await load()) || cv !== canvas) return;
  layout();
  t0 = performance.now();
  last = 0;
  frame(t0);
  canvas.dataset.ready = "1";
  ready?.();
}
function stop() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  cv = null;
}
function resize() {
  if (cv && A) {
    layout();
    if (!raf) frame(performance.now());
  }
}
RM.addEventListener?.("change", () => cv && !raf && !RM.matches && (raf = requestAnimationFrame(frame)));
export const TSC = { start, stop, resize };
