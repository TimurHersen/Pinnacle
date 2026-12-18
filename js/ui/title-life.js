// ---------- the small life in the title's valley (owner, 2026-12-18: the waterfall was taken out of view, since water
// that falls must move or it looks dead; the view needs a little motion of its own instead). Three things, each slow and
// far off, all in the painting's own big pixels and away from the climbers on the ledge: low mist drifting through the
// forest, a hawk circling on the warm air, and now and then a small flock crossing. Drawn on the scene's art-pixel
// buffer; `L` is title-scene.js's layout (w, h; `band` the open rows between the menu and the climbers' heads,
// `mist` the rows the haze drifts along, `lane` the columns the hawk circles over). ----------

const rnd = (a, b) => a + Math.random() * (b - a);
const INK = "#2a3150"; // (the painting's darkest far blue: a bird far off is a silhouette)

// ---------- mist: a few long, thin streaks of haze sliding along the forest ----------
// Drawn as the painting draws its own wisps of cloud: solid, hard-edged streaks, white on top, a pale blue
// underside, a small rise in the middle; no see-through pixels.
const MIST = ["#ffffff", "#e6f1f9", "#c3d9ec"];
const banks = [];
function newBank(L, x) {
  const [y0, y1] = L.mist;
  return {
    x: x ?? -rnd(30, 60),
    y: Math.round(rnd(y0, Math.max(y0 + 2, y1))),
    len: Math.round(rnd(18, 34)),
    v: rnd(1.4, 2.6)
  };
}
function drawMist(c, dt, L) {
  if (!banks.length) for (let i = 0; i < 3; i++) banks.push(newBank(L, rnd(-20, L.w)));
  for (let i = 0; i < banks.length; i++) {
    const b = banks[i];
    b.x += b.v * dt;
    if (b.x > L.w + 4) banks[i] = newBank(L);
    const x = Math.round(b.x),
      y = b.y,
      n = b.len,
      r = Math.round(n * 0.3);
    c.fillStyle = MIST[0];
    c.fillRect(x + r, y, Math.round(n * 0.3), 1);
    c.fillRect(x + 2, y + 1, n - 5, 1);
    c.fillStyle = MIST[1];
    c.fillRect(x, y + 2, n, 1);
    c.fillStyle = MIST[2];
    c.fillRect(x + 3, y + 3, n - 8, 1);
  }
}

// ---------- a hawk circling: a slow, flattened loop, gliding, two beats of the wings now and then ----------
// (two shapes, nine pixels across: wings held out in a shallow V while it glides, and raised for the beat)
const GLIDE = ["#.......#", ".##...##.", "...###...", "....#...."],
  BEAT = ["##.....##", "..#...#..", "...###...", "....#...."],
  DOWN = [".........", "##.....##", "..#####..", "....#...."];
const hawk = { t: rnd(0, 6), cx: 0, cy: 0, beat: rnd(3, 6) };
function shape(c, rows, x, y) {
  c.fillStyle = INK;
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) if (r[i] === "#") c.fillRect(x + i - 4, y + j - 2, 1, 1);
  });
}
function drawHawk(c, dt, L) {
  const [y0, y1] = L.band;
  if (!hawk.cx) {
    hawk.cx = Math.round(rnd(L.lane[0], L.lane[1]));
    hawk.cy = Math.round(y0 + Math.min(14, (y1 - y0) * 0.3));
  }
  hawk.t += dt;
  hawk.beat -= dt;
  // (one turn in about 22 s; the loop's centre wanders slowly across the view and back)
  const a = hawk.t * 0.29,
    cx = hawk.cx + Math.sin(hawk.t * 0.031) * (L.lane[1] - L.lane[0]) * 0.5,
    x = Math.round(cx + Math.cos(a) * 26),
    y = Math.round(hawk.cy + Math.sin(a) * 5);
  // (a beat: up, down, up, down at 6 frames a second, then a long glide)
  let rows = GLIDE;
  if (hawk.beat < 0) {
    const f = Math.floor(-hawk.beat * 6);
    if (f >= 4) hawk.beat = rnd(5, 9);
    else rows = f % 2 ? DOWN : BEAT;
  }
  shape(c, rows, x, y);
}

// ---------- a small flock crosses the view every so often, each bird beating its wings in its own time ----------
const flock = { t: rnd(3, 6), birds: [] };
function drawFlock(c, dt, L) {
  flock.t -= dt;
  if (flock.t <= 0 && !flock.birds.length) {
    const [y0, y1] = L.band,
      y = rnd(y0 + 4, Math.max(y0 + 6, y0 + (y1 - y0) * 0.5)),
      n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++)
      flock.birds.push({ x: -6 - i * rnd(5, 9), y: y + rnd(-5, 5), v: rnd(13, 17), ph: Math.random() * 4 });
    flock.t = rnd(10, 18);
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
    c.fillStyle = INK;
    c.fillRect(x, y, 1, 1);
    c.fillRect(x - 1, y + (up ? -1 : 0), 1, 1);
    c.fillRect(x + 1, y + (up ? -1 : 0), 1, 1);
    if (!up) {
      c.fillRect(x - 2, y + 1, 1, 1);
      c.fillRect(x + 2, y + 1, 1, 1);
    }
  }
}

// a new layout (the screen turned or was resized): start the mist and the hawk again where the new view has room
function relayout() {
  banks.length = 0;
  hawk.cx = 0;
}
export const LIFE = { mist: drawMist, hawk: drawHawk, flock: drawFlock, relayout };
