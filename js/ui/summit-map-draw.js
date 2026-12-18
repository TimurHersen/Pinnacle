import { asset } from "../core/base.js";
import { RM } from "../scene/state.js";
/* ---------- the level map's living picture (js/ui/summit-map.js lays out the card round it): the close-up of the map's
   painting in its own big pixels, a whole number of device pixels each; the trail of pebbles from the foot of the
   picture up through every stop to the summit, gold as far as the team has climbed, cream ahead; a glint running
   along the stretch to the next stop; clouds drifting over the peaks (stars twinkling on the night map); a burst of
   four-point sparkles where a stop is tapped; and, back from a climb, the new stretch of trail turning gold pebble by
   pebble before the stop it reaches bursts. With reduced motion it is one still picture. Tempos from
   ANIMATION_BIBLE.md: twinkle 4 fps, the glint 10, the fill 24 pebbles a second; sparkles are the rewards' gold. ---------- */

const GAP = 9; // painting pixels between two pebbles
const GOLD = ["#b5741c", "#ffcf33", "#fff6c8"],
  CREAM = ["#7a6248", "#efe2c0", "#fffaf0"],
  DIM = ["#8a7a64", "#d6cab0", "#efe6d2"],
  INK = "#2a1c14";

const img = src =>
  new Promise(ok => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = asset(src);
  });
const IMG = {};
const load = src => (IMG[src] ||= img(src));

// the trail: a smooth curve (Catmull-Rom) through the start, the bends and the stops, cut into pebbles GAP apart;
// at[i] is the pebble of the i-th stop
export function trailOf(SM, order) {
  const knots = [SM.start],
    isStop = [false];
  order.forEach((k, i) => {
    let b = SM.bends?.[i];
    const a = knots[knots.length - 1],
      p = SM.stops[k];
    // (no bend given: a gentle swing to one side, the other side next time, as a path winds up a slope)
    if (!b) {
      const dx = p[0] - a[0],
        dy = p[1] - a[1],
        s = (i % 2 ? 1 : -1) * 0.16;
      b = [(a[0] + p[0]) / 2 - dy * s, (a[1] + p[1]) / 2 + dx * s];
    }
    knots.push(b, p);
    isStop.push(false, true);
  });
  const dense = [];
  const P = i => knots[Math.max(0, Math.min(knots.length - 1, i))];
  for (let i = 0; i < knots.length - 1; i++) {
    const p0 = P(i - 1),
      p1 = P(i),
      p2 = P(i + 1),
      p3 = P(i + 2);
    for (let s = 0; s < 24; s++) {
      const t = s / 24,
        t2 = t * t,
        t3 = t2 * t,
        f = (a, b, c, d) =>
          0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      dense.push({ x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]), knot: s === 0 ? i : -1 });
    }
  }
  dense.push({ x: knots[knots.length - 1][0], y: knots[knots.length - 1][1], knot: knots.length - 1 });
  // (pebbles every GAP along the curve; each stop gets its own pebble exactly on it)
  const pts = [],
    at = [];
  let run = GAP;
  for (let i = 0; i < dense.length; i++) {
    const d = dense[i];
    if (i) {
      const q = dense[i - 1];
      run += Math.hypot(d.x - q.x, d.y - q.y);
    }
    if (d.knot >= 0 && isStop[d.knot]) {
      at.push(pts.length);
      pts.push([d.x, d.y]);
      run = 0;
    } else if (run >= GAP) {
      pts.push([d.x, d.y]);
      run = 0;
    }
  }
  return { pts, at };
}

// ---------- the running picture ----------
let cv = null,
  g = null,
  raf = 0,
  t0 = 0,
  last = 0,
  M = null; // what is on show: { im, view, k, vx, vy, trail, done, next, clouds, stars, night, fill, bursts }

// the part of the painting the card shows, at k device pixels a painting pixel: as close as the stops allow (all of
// them, with room round them, always in; the view's sides may go on a narrow card), never past the painting's edges
export function framing(SM, im, cw, ch) {
  const dpr = devicePixelRatio || 1,
    W = Math.round(cw * dpr),
    H = Math.round(ch * dpr),
    [x, y, w, h] = SM.view,
    S = Object.values(SM.stops),
    bx0 = Math.min(...S.map(p => p[0])) - 22,
    bx1 = Math.max(...S.map(p => p[0])) + 22,
    by0 = Math.min(...S.map(p => p[1])) - 30,
    by1 = Math.max(...S.map(p => p[1])) + 30;
  let k = Math.max(1, Math.floor(Math.min(W / Math.max(w * 0.78, bx1 - bx0), H / Math.max(h * 0.9, by1 - by0)) + 0.25));
  while (k > 1 && (W / k < bx1 - bx0 - 8 || H / k < by1 - by0 - 8)) k--;
  k = Math.max(k, Math.ceil(W / im.width), Math.ceil(H / im.height));
  const sw = W / k,
    sh = H / k,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    // (room kept round the stops in screen pixels: the title, the stars and the gear across the top, Back at the foot)
    top = Math.min(...S.map(p => p[1])) - (78 * dpr) / k,
    bot = Math.max(...S.map(p => p[1])) + (56 * dpr) / k,
    // (centred on the view, moved as little as needed to keep every stop in, then kept on the painting)
    cx = clamp(x + w / 2 - sw / 2, bx1 - sw, bx0),
    cy = clamp(y + h / 2 - sh / 2, bot - sh, top),
    vx = clamp(cx, 0, im.width - sw),
    // (above the painting the sky goes on: its top row, drawn on up, so a summit near its top edge still has room)
    vy = clamp(cy, -64, im.height - sh);
  return { W, H, k, vx: Math.round(vx), vy: Math.round(vy), dpr };
}

export const SMD = {
  // the canvas, the map's data and the team's place on it: done = stops climbed (in order), next = the next stop's
  // index (-1 none), fillFrom = the number of stops that were gold when the team last saw this map (to fill the rest)
  async start(canvas, SM, order, src, o) {
    const im = await load(src);
    const clouds = (await Promise.all([0, 1, 2].map(i => load(`assets/clouds/${i}.png`)))).filter(Boolean);
    if (!im || !canvas.isConnected) return null;
    SMD.stop();
    cv = canvas;
    g = cv.getContext("2d");
    const trail = trailOf(SM, order);
    M = {
      im,
      SM,
      trail,
      done: o.done,
      next: o.next,
      night: !!o.night,
      clouds: clouds,
      drift: [],
      stars: [],
      bursts: [],
      fill: null,
      sky: skyRow(im)
    };
    SMD.resize();
    // (a stretch climbed since the team last looked: it fills pebble by pebble, a moment after the card has come in)
    if (o.fillFrom != null && o.fillFrom < o.done && !RM.matches) {
      const a = o.fillFrom ? trail.at[o.fillFrom - 1] : 0,
        b = trail.at[o.done - 1];
      M.fill = { a, b, t: 0.7, stop: o.done - 1, cb: o.onFill };
    }
    t0 = last = performance.now();
    cv.dataset.ready = "1";
    if (RM.matches) draw(0);
    else raf = requestAnimationFrame(frame);
    return M;
  },
  stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    cv = g = M = null;
  },
  // the card's size changed: the canvas follows it, in device pixels
  resize() {
    if (!cv || !M) return;
    const r = cv.getBoundingClientRect();
    if (!r.width) return;
    Object.assign(M, framing(M.SM, M.im, r.width, r.height));
    cv.width = M.W;
    cv.height = M.H;
    g.imageSmoothingEnabled = false;
    // (clouds across the sky above the stops; on the night map stars in the dark sky instead)
    M.drift = M.night
      ? []
      : M.clouds.length
        ? [0, 1, 2].map(i => ({
            n: i % M.clouds.length,
            x: M.vx + ((i * 97) % 220),
            y: Math.max(M.vy, 0) + 6 + i * 22,
            v: 1.6 + i * 0.7
          }))
        : [];
    if (M.night && !M.stars.length) M.stars = starsIn(M.im, 18);
    if (RM.matches || !raf) draw((performance.now() - t0) / 1000);
  },
  // where a painting point is on the card, in CSS pixels from its top left
  toCss(p) {
    if (!M) return [0, 0];
    return [((p[0] - M.vx) * M.k) / M.dpr, ((p[1] - M.vy) * M.k) / M.dpr];
  },
  // a burst of sparkles at a stop (tapped, or reached)
  burst(i, big) {
    if (!M || RM.matches) return;
    const p = M.trail.pts[M.trail.at[i]];
    M.bursts.push({ x: p[0], y: p[1], t: 0, n: big ? 10 : 6, r: big ? 26 : 16 });
  },
  get on() {
    return M;
  }
};

// the sky above the painting: its top rows, each column the mean of its neighbours (no streaks from a cloud's edge)
function skyRow(im) {
  const c = document.createElement("canvas");
  c.width = im.width;
  c.height = 4;
  const x = c.getContext("2d");
  x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, im.width, 4).data,
    out = x.createImageData(im.width, 1);
  for (let i = 0; i < im.width; i++) {
    const s = [0, 0, 0];
    let n = 0;
    for (let j = Math.max(0, i - 24); j <= Math.min(im.width - 1, i + 24); j++)
      for (let r = 0; r < 4; r++) {
        const o = (r * im.width + j) * 4;
        s[0] += d[o];
        s[1] += d[o + 1];
        s[2] += d[o + 2];
        n++;
      }
    out.data.set([s[0] / n, s[1] / n, s[2] / n, 255], i * 4);
  }
  c.height = 1;
  x.putImageData(out, 0, 0);
  return c;
}
// a few dark sky pixels, for stars to twinkle on
function starsIn(im, n) {
  const c = document.createElement("canvas");
  c.width = im.width;
  c.height = 150;
  const x = c.getContext("2d");
  x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, im.width, 150).data,
    out = [];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let tries = 0; out.length < n && tries < 4000; tries++) {
    const px = Math.floor(rnd() * im.width),
      py = Math.floor(rnd() * 150),
      o = (py * im.width + px) * 4;
    if (d[o] + d[o + 1] + d[o + 2] < 160) out.push([px, py, rnd() * 6]);
  }
  return out;
}

function frame(now) {
  raf = 0;
  if (!cv || !cv.isConnected) return SMD.stop();
  // (30 frames a second is plenty for pixels that move a pixel at a time)
  if (now - last < 30) {
    raf = requestAnimationFrame(frame);
    return;
  }
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  step(dt);
  draw(Math.max(0, (now - t0) / 1000));
  raf = requestAnimationFrame(frame);
}

function step(dt) {
  for (const c of M.drift) {
    c.x += c.v * dt;
    const w = M.clouds[c.n].width;
    if (c.x > M.vx + M.W / M.k + 4) c.x = M.vx - w - 4;
  }
  for (const b of M.bursts) b.t += dt;
  M.bursts = M.bursts.filter(b => b.t < 0.7);
  const F = M.fill;
  if (F) {
    F.t -= dt;
    if (F.t < 0) {
      F.i = Math.min(F.b, F.a + Math.floor(-F.t * 24));
      if (F.i >= F.b) {
        M.fill = null;
        SMD.burst(F.stop, true);
        F.cb?.(F.stop);
      }
    }
  }
}

// one block of painting pixels, at the card's scale
function px(x, y, w, h, c) {
  g.fillStyle = c;
  g.fillRect(Math.round((x - M.vx) * M.k), Math.round((y - M.vy) * M.k), w * M.k, h * M.k);
}
// a pebble of the trail: a dark rim, its colour, a light pixel at its top left (light from the upper left)
function pebble(x, y, C, big) {
  x = Math.round(x) - 3;
  y = Math.round(y) - 2;
  const w = big ? 7 : 6,
    h = big ? 5 : 4;
  px(x + 1, y - 1, w - 2, 1, INK);
  px(x, y, w, h - 1, INK);
  px(x + 1, y + h - 1, w - 2, 1, INK);
  px(x + 1, y, w - 2, h - 1, C[1]);
  px(x + 1, y + h - 2, w - 2, 1, C[0]);
  px(x + 1, y, 1, 1, C[2]);
}
// a four-point star of the rewards' gold
function spark(x, y, s) {
  x = Math.round(x);
  y = Math.round(y);
  px(x - s, y, 2 * s + 1, 1, GOLD[1]);
  px(x, y - s, 1, 2 * s + 1, GOLD[1]);
  px(x, y, 1, 1, GOLD[2]);
}

function draw(t) {
  const { im, k, vx, vy, W, H } = M;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, W, H);
  const sw = Math.ceil(W / k) + 1,
    sh = Math.ceil(H / k) + 1;
  if (vy < 0) g.drawImage(M.sky, vx, 0, sw, 1, 0, 0, sw * k, -vy * k);
  g.drawImage(im, vx, Math.max(0, vy), sw, sh, 0, Math.max(0, -vy) * k, sw * k, sh * k);
  // the sky's life
  for (const c of M.drift) {
    const ci = M.clouds[c.n];
    g.drawImage(ci, Math.round((Math.round(c.x) - vx) * k), Math.round((c.y - vy) * k), ci.width * k, ci.height * k);
  }
  for (const [x, y, ph] of M.stars) {
    const f = Math.floor(t * 4 + ph * 3) % 8;
    if (f === 0) spark(x, y, 1);
    else if (f === 1 || f === 7) px(x, y, 1, 1, "#fffaf0");
  }
  // the trail: gold where climbed (or filling now), cream ahead to the next stop, dimmer beyond
  const { pts, at } = M.trail,
    gold = M.fill ? (M.fill.i ?? M.fill.a) : M.done ? at[M.done - 1] : -1,
    toNext = M.next >= 0 ? at[M.next] : -1,
    glint = toNext > 0 ? Math.floor(t * 10) % (toNext - Math.max(0, gold) + 8) : -1;
  pts.forEach((p, i) => {
    if (at.includes(i)) return; // (the stops have their own marks on the card)
    const ahead = i > gold,
      C = !ahead ? GOLD : toNext >= 0 && i <= toNext ? CREAM : DIM,
      lit = ahead && i <= toNext && i - Math.max(0, gold) === glint;
    pebble(p[0], p[1], lit ? GOLD : C, lit);
  });
  // sparkles flying out of a stop: four-point stars on a ring that grows and fades by shrinking
  for (const b of M.bursts) {
    const e = 1 - Math.pow(1 - b.t / 0.7, 3);
    for (let j = 0; j < b.n; j++) {
      const a = (j / b.n) * Math.PI * 2 + 0.4,
        r = 4 + e * b.r,
        s = b.t < 0.35 ? 2 : b.t < 0.55 ? 1 : 0;
      spark(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r * 0.8, s);
    }
  }
}

RM.addEventListener?.("change", () => cv && M && !raf && !RM.matches && (raf = requestAnimationFrame(frame)));
