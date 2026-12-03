import { LS } from "../core/store.js";
import { asset } from "../core/base.js";
import { myChar } from "./profile-panel.js";
import { RM } from "../scene/state.js";
/* ---------- the painting comes alive: one transparent canvas at the painting's own pixels, laid exactly over it
   (as object-fit:cover places it), so everything drawn is in the same big pixels. The summit flag flutters, snow
   blows off the peak in the wind, the sea of clouds slowly drifts (soft puffs that move only where the painting has
   cloud, so they pass behind the cliff and the climber) and small flocks of birds cross the sky, one already on its
   way when the screen opens, near ones larger and quicker than far ones, each bird beating its wings in its own time
   and gliding now and then. Light snow drifts down across the whole scene on the summit's wind, near flakes quicker
   than far ones; thin high clouds slide across the sky behind the peak; the pines' tops sway a pixel in the gusts;
   and the climber on the cliff breathes out little clouds in the cold. With reduced motion nothing runs. ---------- */
export const TFX = (() => {
  let cv = null,
    g = null,
    img = null,
    raf = 0,
    last = 0,
    t = 0,
    W = 0,
    H = 0,
    flag = null,
    peak = null,
    mask = null,
    src = null,
    rims = [],
    wisps = [],
    snow = [],
    birds = [],
    nextBird = 0,
    sky = null,
    streaks = [],
    flakes = [],
    trees = [],
    face = null,
    breath = [],
    nextBreath = 2,
    team = null,
    stars = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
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
  // read the painting once: the flag's cloth, the summit, which pixels are cloud, and the cloud colours
  function survey() {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const sg = c.getContext("2d");
    sg.drawImage(img, 0, 0);
    const d = sg.getImageData(0, 0, W, H).data,
      at = (x, y) => {
        const i = (y * W + x) * 4;
        return [d[i], d[i + 1], d[i + 2], d[i + 3]];
      };
    // the flag: the red pixels high up; the pole is the dark column at its left
    let fx0 = W,
      fx1 = -1,
      fy0 = H,
      fy1 = -1;
    for (let y = 0; y < H * 0.45; y++)
      for (let x = 0; x < W; x++) {
        const [r, gg, b] = at(x, y);
        if (r > 150 && gg < 120 && b < 120 && r - gg > 60) {
          fx0 = Math.min(fx0, x);
          fx1 = Math.max(fx1, x);
          fy0 = Math.min(fy0, y);
          fy1 = Math.max(fy1, y);
        }
      }
    flag = null;
    if (fx1 >= 0 && fx1 - fx0 < 12 && fy1 - fy0 < 10) {
      const cloth = [];
      for (let y = fy0; y <= fy1; y++)
        for (let x = fx0; x <= fx1; x++) {
          const p = at(x, y);
          if (p[0] > 110 && p[0] - p[2] > 30) cloth.push([x, y, p]);
        }
      const sky = at(Math.min(W - 1, fx1 + 3), fy0);
      flag = { x0: fx0, x1: fx1, y0: fy0, y1: fy1, cloth, sky };
    }
    // the summit: the first bright, snowy pixel from the top under the flag
    peak = null;
    const cx = flag ? flag.x0 - 1 : W >> 1;
    for (let y = flag ? flag.y1 : 0; y < H * 0.6 && !peak; y++)
      for (let x = cx - 3; x <= cx + 3; x++) {
        const [r, gg, b] = at(x, y);
        if (r > 215 && gg > 215 && b > 215) {
          peak = { x, y };
          break;
        }
      }
    // cloud: light lavender-to-cream pixels below the mountain's foot; the warm, brightest of them are the sunlit rims
    src = d;
    mask = new Uint8Array(W * H);
    rims = [];
    const top = Math.floor(H * (H > W ? 0.36 : 0.52));
    for (let y = top; y < H; y++)
      for (let x = 0; x < W; x++) {
        const [r, gg, b] = at(x, y),
          l = (r + gg + b) / 3;
        if (l > 165 && b >= gg - 6 && r >= gg - 40 && !(b > 235 && gg < 215)) mask[y * W + x] = 1;
        if (r > 238 && gg > 228 && b < 230 && r >= b + 12) rims.push(x, y);
      }
    wisps = [];
    const n = H > W ? 7 : 8;
    for (let k = 0; k < n; k++) wisps.push(newWisp(rnd(0, W)));
    // the rope team on the cliff: where each climber's boots stand in this painting (the leader at the edge, looking
    // up at the peak, the second a few steps behind); the breath leaves the leader's face
    team = W > H ? { lead: [72, 123], second: [57, 123] } : { lead: [46, 272], second: [30, 272] };
    face = { x: team.lead[0] + 4, y: team.lead[1] - 19 };
    // the sky: per column, the run of pixels from the top in the sky's own band colours (sampled down both edges
    // above the clouds), so streaks of high cloud are drawn only there and pass behind the peak
    {
      const S = new Set(),
        key = (x, y) => {
          const c = at(x, y);
          return (c[0] << 16) | (c[1] << 8) | c[2];
        },
        top = Math.floor(H * (H > W ? 0.36 : 0.52));
      for (let y = 0; y < top; y++) {
        S.add(key(W - 1, y));
        S.add(key(W - 3, y));
        if (y < top * 0.4) S.add(key(Math.floor(W / 2), y));
      }
      sky = new Uint8Array(W * H);
      for (let x = 0; x < W; x++)
        for (let y = 0; y < top; y++) {
          if (!S.has(key(x, y))) break;
          sky[y * W + x] = 1;
        }
    }
    streaks = [];
    for (let k = 0; k < 3; k++) streaks.push(newStreak(rnd(0, W)));
    // the pines: the dark runs of their crowns, row by row, left of the climber and above the cliff (the top half of
    // each tree, which is what sways)
    trees = [];
    {
      const dark = (x, y) => {
          const [r, gg, b] = at(x, y);
          return (r + gg + b) / 3 < 100 && b >= r;
        },
        xr = team ? team.second[0] - 7 : Math.floor(W * 0.2);
      let cliff = H,
        top = -1;
      for (let y = Math.floor(H * 0.2); y < H; y++) {
        let n = 0;
        for (let x = 0; x < xr; x++) if (dark(x, y)) n++;
        if (n >= xr * 0.98) {
          cliff = y;
          break;
        }
        if (n && top < 0) top = y;
      }
      if (top >= 0) {
        const bot = top + Math.floor((cliff - top) * 0.55);
        for (let y = top; y < bot; y++) {
          let x = 0;
          while (x < xr) {
            if (!dark(x, y)) {
              x++;
              continue;
            }
            let e = x;
            while (e + 1 < xr && dark(e + 1, y)) e++;
            if (x > 0 && e < xr - 1)
              trees.push({
                y,
                a: x,
                b: e,
                f: 1 - (y - top) / (bot - top),
                px: Array.from({ length: e - x + 1 }, (_, i) => at(x + i, y)),
                l: at(x - 1, y),
                r: at(e + 1, y)
              });
            x = e + 1;
          }
        }
      }
    }
    // stars: scattered over the open sky, each with its own brightness and twinkle
    stars = [];
    if (sky)
      for (let k = 0; k < (W * H) / 260; k++) {
        const x = Math.floor(Math.random() * W),
          y = Math.floor(Math.random() * H * 0.5);
        if (sky[y * W + x])
          stars.push({ x, y, b: 0.4 + Math.random() * 0.6, v: 1 + Math.random() * 2.5, p: Math.random() * 6 });
      }
    flakes = [];
    const nf = Math.round((W * H) / 1500);
    for (let k = 0; k < nf; k++) flakes.push(newFlake(true));
  }
  function newStreak(x) {
    return {
      x,
      y: Math.floor(rnd(H * (H > W ? 0.06 : 0.08), H * (H > W ? 0.3 : 0.42))),
      len: Math.floor(rnd(22, 46)),
      v: rnd(1.2, 2.6)
    };
  }
  // a snowflake: far ones small, pale and slow; near ones bright and quicker; all carried right by the wind
  // the light at an hour of the day (hours 0–24, blended between these marks; ?tod=night|dawn|day|dusk to try one)
  const TOD = [
    [0, "8,12,48", 0.62, "20,26,70", 0.5, 1, 1],
    [4.6, "8,12,48", 0.6, "20,26,70", 0.48, 1, 0.9],
    [6.2, "90,90,170", 0.18, "255,150,110", 0.28, 0.1, 0],
    [8.5, "0,0,0", 0, "0,0,0", 0, 0, 0],
    [17, "0,0,0", 0, "0,0,0", 0, 0, 0],
    [19, "80,60,140", 0.25, "255,120,70", 0.32, 0, 0],
    [20.6, "20,20,70", 0.5, "90,50,110", 0.4, 0.6, 0.3],
    [22, "8,12,48", 0.62, "20,26,70", 0.5, 1, 1],
    [24, "8,12,48", 0.62, "20,26,70", 0.5, 1, 1]
  ];
  const FORCE = { night: 1, dawn: 6.4, day: 12, dusk: 19.2 }[(/[?&]tod=(\w+)/.exec(location.search) || [])[1]];
  function light() {
    const d = new Date(),
      h = FORCE ?? d.getHours() + d.getMinutes() / 60;
    let i = 0;
    while (i < TOD.length - 2 && h >= TOD[i + 1][0]) i++;
    const A = TOD[i],
      B = TOD[i + 1],
      k = Math.max(0, Math.min(1, (h - A[0]) / (B[0] - A[0]))),
      mix = (a, b) =>
        a
          .split(",")
          .map((v, j) => Math.round(+v + (+b.split(",")[j] - v) * k))
          .join(","),
      l = (a, b) => a + (b - a) * k;
    // (a clear colour fades by its alpha alone, so day never tints toward black)
    const c1 = A[2] === 0 ? B[1] : B[2] === 0 ? A[1] : mix(A[1], B[1]),
      c2 = A[4] === 0 ? B[3] : B[4] === 0 ? A[3] : mix(A[3], B[3]);
    return { c1, a1: l(A[2], B[2]), c2, a2: l(A[4], B[4]), stars: l(A[5], B[5]), aurora: l(A[6], B[6]) };
  }
  // the small climbers of the map (seven frames each: six walking, the seventh standing), drawn with their boots on spot
  const MINI = {};
  function miniAt(c) {
    if (!MINI[c]) {
      const im = new Image();
      im.src = typeof asset === "function" ? asset(`assets/maps/mini/${c}.png`) : `assets/maps/mini/${c}.png`;
      MINI[c] = im;
    }
    return MINI[c];
  }
  function drawMini(im, [x, y], f) {
    if (!im.complete || !im.naturalWidth) return;
    const fw = im.naturalWidth / 7,
      fh = im.naturalHeight;
    g.drawImage(im, f * fw, 0, fw, fh, Math.round(x - fw / 2), y - fh + 1, fw, fh);
  }
  function newFlake(any) {
    const far = Math.random() < 0.6;
    return {
      x: rnd(-20, W),
      y: any ? rnd(0, H) : -2,
      far,
      vy: far ? rnd(4, 7) : rnd(9, 15),
      vx: far ? rnd(2, 4) : rnd(5, 9),
      ph: rnd(0, 6)
    };
  }
  function newWisp(x) {
    return {
      x,
      y: Math.floor(rnd(H * (H > W ? 0.42 : 0.58), H * 0.97)),
      len: rnd(16, 34) * (H > W ? 0.75 : 1),
      v: rnd(1.5, 3) * (Math.random() < 0.5 ? 1 : -1),
      th: Math.random() < 0.5 ? 2 : 1
    };
  }
  const nz = (i, s) => {
    const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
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
    {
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
  return { start, stop, place };
})();
