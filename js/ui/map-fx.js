import { MAPS } from "../data/content.js";
import { LS } from "../core/store.js";
import { S, asset, memberIds } from "../core/base.js";
import { climbed, mapDone, mapOpen, nextOn, posOn } from "../rules/route.js";
import { fitWorld } from "./map-fit.js";
import { charOf } from "./climber-select.js";
import { RM } from "../scene/state.js";
/* ---------- the living map: the trail, the team walking it, and the weather over the painting ----------
   One canvas over the painting, at the painting's own pixels. The trail runs from the camp from stop to stop; where it
   forks it parts at a junction and meets again at the next one. It's drawn as dots of packed earth: gold where the
   team has walked, cream and moving toward the next stop(s), faint further on. The team (two small climbers) stands
   where they last climbed; after a climb, back on the map, they walk the trail to it. Over it all, clouds drift by
   with their shadows on the ground, birds cross now and then, water sparkles (lava glows), and the camp's fire smokes. */
export const MAPFX = (() => {
  let cv = null,
    g = null,
    raf = 0,
    st = null,
    last = 0,
    T = 0,
    DT = 0,
    TEAM = null;
  const SURV = {};
  // the trails traced along the footpaths painted in each map (art/tools/trails.py), and each climber at map size
  // (six walking frames and a standing one, art/tools/mapart.py)
  const TRAILS = {};
  let trailsIn = false;
  fetch(asset("assets/maps/trails.json"))
    .then(r => r.json())
    .then(j => {
      Object.assign(TRAILS, j);
      trailsIn = true;
    })
    .catch(() => {});
  const MINI = {};
  const mini = c => {
    if (!MINI[c]) {
      const im = new Image();
      im.src = asset(`assets/maps/mini/${c}.png`);
      MINI[c] = im;
    }
    return MINI[c];
  };
  const trailOf = A =>
    TRAILS[
      (Object.values(MAPS).find(M => M.art.wide === A || M.art.tall === A) || {}).id +
        "|" +
        (A.h > A.w ? "tall" : "wide")
    ] || null;
  // (a polyline, resampled to a point a pixel)
  const dense = pl => {
    const o = [];
    for (let i = 0; i + 1 < pl.length; i++) {
      const [x0, y0] = pl[i],
        [x1, y1] = pl[i + 1],
        n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
      for (let k = 0; k < n; k++) o.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
    }
    o.push(pl[pl.length - 1]);
    return o;
  };
  const R = Math.round,
    hsh = (a, b) => {
      const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
  // the two little climbers: red beanie and plaid, and orange; o outline, s skin, l/L legs
  const FIG = [
    [".oooo.", "orrrro", "ossbso", "oRrrRo", "ooRRoo", ".oLLo.", ".oLLo.", ".o.o.."],
    [".oooo.", "oyyyyo", "osssso", "oyYYyo", "ooYYoo", ".oLLo.", ".oLLo.", ".o.o.."]
  ];
  const FCOL = {
    o: "#151018",
    r: "#d33a2c",
    R: "#8e1c18",
    s: "#f0c49a",
    b: "#6a3a1c",
    y: "#f08a2c",
    Y: "#b65a14",
    L: "#2c3f66"
  };
  function fig(k, step) {
    const rows = FIG[k].slice();
    if (step) rows[7] = ".o..o.";
    return rows;
  }
  // (drawn at twice the painting's pixel size, so the team reads at a glance)
  function drawFig(x, y, k, step, flip) {
    const rows = fig(k, step);
    rows.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch === "." || !FCOL[ch]) return;
        g.fillStyle = FCOL[ch];
        g.fillRect(R(x) + ((flip ? 5 - i : i) - 3) * 2, R(y) + (j - 8) * 2, 2, 2);
      })
    );
  }
  // the trail as a graph: each edge a curve of points one pixel apart
  function curve(a, b, seed) {
    const mx = (a[0] + b[0]) / 2,
      my = (a[1] + b[1]) / 2,
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      L = Math.hypot(dx, dy) || 1,
      k = (hsh(seed, 3) - 0.5) * 0.35 * L;
    const cx = mx - (dy / L) * k,
      cy = my + (dx / L) * k,
      pts = [];
    const n = Math.max(2, Math.ceil(L));
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        v = 1 - u;
      pts.push([v * v * a[0] + 2 * u * v * cx + u * u * b[0], v * v * a[1] + 2 * u * v * cy + u * u * b[1]]);
    }
    return pts;
  }
  // each mountain's stop on the trail: on the ground at its foot, below its peak (the pin)
  function feet(A) {
    const tr = trailOf(A);
    if (tr) return tr.feet;
    const F = {},
      tall = A.h > A.w;
    for (const [k, [x, y]] of Object.entries(A.pins))
      F[k] = [x, Math.min(A.camp[1] - 26, y + A.h * (tall ? 0.2 : 0.3))];
    return F;
  }
  const campOf = A => trailOf(A)?.camp || A.camp;
  function graph(t, M, A) {
    const P = feet(A),
      S2 = M.steps,
      E = [],
      cen = ks => [ks.reduce((a, k) => a + P[k][0], 0) / ks.length, ks.reduce((a, k) => a + P[k][1], 0) / ks.length];
    const pos = posOn(t, M === MAPS[st.mi] ? st.mi : 0),
      done = mapDone(t, st.mi),
      next = done ? [] : nextOn(t, st.mi);
    const tr = trailOf(A),
      add = (a, b, state, from, to) => {
        const pl = tr && tr.e[from + ">" + to];
        E.push({ pts: pl ? dense(pl) : curve(a, b, E.length + 7), state, from, to });
      };
    add(campOf(A), P[S2[0][0]], climbed(t, S2[0][0]) ? "walked" : "open", "camp", S2[0][0]);
    for (let k = 0; k + 1 < S2.length; k++) {
      const a = S2[k],
        b = S2[k + 1];
      if (a.length === 1 && b.length === 1) {
        add(P[a[0]], P[b[0]], climbed(t, b[0]) ? "walked" : next.includes(b[0]) ? "open" : "ahead", a[0], b[0]);
        continue;
      }
      const J =
        tr && tr.J["J" + k] ? tr.J["J" + k].slice() : [(cen(a)[0] + cen(b)[0]) / 2, (cen(a)[1] + cen(b)[1]) / 2];
      const jid = "J" + k,
        past = b.some(x => climbed(t, x));
      for (const x of a)
        add(P[x], J, climbed(t, x) && (past || x === pos) ? (past ? "walked" : "open") : "ahead", x, jid);
      for (const y of b) add(J, P[y], climbed(t, y) ? "walked" : next.includes(y) ? "open" : "ahead", jid, y);
    }
    // (each next stop's way up, from its foot to its banner, so the trail visibly reaches where it leads)
    for (const k of next)
      if (!climbed(t, k) && P[k] && A.pins[k]) {
        const pl = tr && tr.e[k + ">" + k];
        E.push({
          pts: pl ? dense(pl) : curve(P[k], [A.pins[k][0], A.pins[k][1] + 4], k.length * 13),
          state: "open",
          from: k,
          to: k + "^"
        });
      }
    // (and for each mountain climbed, its way up from the foot to the summit)
    for (const k of S2.flat())
      if (climbed(t, k)) {
        const pl = tr && tr.e[k + ">" + k];
        E.push({ pts: pl ? dense(pl) : curve(P[k], A.pins[k], k.length * 13), state: "summit", from: k, to: k });
      }
    return E;
  }
  // the route the team walked to reach a stop: camp, then each stop, through the junctions
  function routeTo(E, to) {
    const out = [];
    let cur = to;
    for (let guard = 0; guard < 12 && cur !== "camp"; guard++) {
      const e = E.find(e => e.to === cur && e.state !== "summit" && (e.state === "walked" || e.to === to));
      if (!e) break;
      out.unshift(e);
      cur = e.from;
    }
    return out;
  }
  // (the painting is read once, in slices of rows over several frames, so it never holds up an animation)
  function survey(img, done) {
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    const W = c.width,
      H = c.height,
      water = [],
      lava = [];
    let y = 0;
    const slice = () => {
      const n = Math.min(24, H - y),
        d = x.getImageData(0, y, W, n).data;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i],
          gg = d[i + 1],
          b = d[i + 2],
          p = y * W + i / 4;
        if (gg > 150 && b > 150 && r < 140 && b - r > 60) water.push(p);
        else if (r > 200 && gg > 60 && gg < 200 && b < 90 && r - b > 140) lava.push(p);
      }
      y += n;
      if (y < H) {
        requestAnimationFrame(slice);
        return;
      }
      let glow = null;
      if (lava.length > 200) {
        glow = document.createElement("canvas");
        glow.width = W;
        glow.height = H;
        const gx = glow.getContext("2d"),
          id = gx.createImageData(W, H);
        for (const p of lava) {
          id.data[p * 4] = 255;
          id.data[p * 4 + 1] = 210;
          id.data[p * 4 + 2] = 90;
          id.data[p * 4 + 3] = 255;
        }
        gx.putImageData(id, 0, 0);
      }
      done({ water, glow, w: W });
    };
    slice();
  }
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
  return { set, stop, team: () => (st ? TEAM : null), dt: () => DT };
})();
