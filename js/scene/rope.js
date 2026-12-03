import { FX, RM } from "./state.js";
import { R0, clamp, dot, hash, rect } from "./pixels.js";
import { hexRGB } from "./climber-pose.js";
import { damp } from "./loop.js";
/* ---------- rope: from the partner's harness through the clipped quickdraws to the leader's harness ----------
   A thin cord in the climbers' own tones: a one-pixel core with a one-pixel shade under it, no outline, so it sits in
   the picture the way the sprites do. Its slack tells the rule it stands for: level with each other it hangs in a
   soft loop, and the further apart the two are the straighter it runs, dead straight at the rope's limit (MAX_GAP
   pitches). It moves only when something happens: the slack eases to each new length (critically damped, so it
   settles without swinging), a fall caught on it pulls it straight for a moment, and a rope jerk straightens it with
   a twang. Spans keep their own slack by what they join (a harness, a hook, a ledge's lip), so a hook coming into
   the rope's path adds a span without disturbing the others. Standing together, it lies along the ground. */
export const ROPE = { l: "#ffc27a", m: "#e8792b", s: "#b3521a" };
// (the cord's three tones from the kit's colour: a little darker and greyer than the kit swatch, as a rope in the
// painted light is, and its shade darker still, so it never matches a jacket)
export function ropeTones() {
  const k = ROPE.m + ROPE.s + ROPE.l;
  if (FX.ropeK === k) return FX.ropeT;
  const mix = (a, b, t) => {
      const A = hexRGB(a),
        B = hexRGB(b);
      return (
        "#" +
        A.map((v, i) =>
          R0(v + (B[i] - v) * t)
            .toString(16)
            .padStart(2, "0")
        ).join("")
      );
    },
    grey = (h, t) => {
      const c = hexRGB(h),
        l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
      return (
        "#" +
        c
          .map(v =>
            R0(v + (l - v) * t)
              .toString(16)
              .padStart(2, "0")
          )
          .join("")
      );
    };
  FX.ropeK = k;
  return (FX.ropeT = {
    l: grey(mix(ROPE.l, ROPE.m, 0.45), 0.2),
    m: grey(mix(ROPE.m, ROPE.s, 0.3), 0.2),
    s: grey(mix(ROPE.s, "#1c120e", 0.4), 0.15),
    k: mix(ROPE.s, "#1c120e", 0.55)
  });
}
export class Rope {
  constructor() {
    this.pins = [];
    this.spans = new Map();
    this.ground = null;
    this.P = [];
  }
  // pins: [{id,x,y}] from the second's harness to the leader's; o.slack 0..1 (how much give the rule leaves),
  // o.ground (the y they both stand on, or null), o.loose (paying out in a fall)
  update(pins, dt = 0, o = {}) {
    this.pins = pins;
    this.ground = o.ground ?? null;
    const n = pins.length - 1,
      seen = new Set();
    const ev = FX.time - (FX.ropeJerk ?? -9),
      taut = ev < (FX.ropeJerkKind === "catch" ? 0.35 : 0.6),
      h = Math.min(dt, 0.05);
    for (let i = 0; i < n; i++) {
      const a = pins[i],
        b = pins[i + 1],
        key = a.id + ">" + b.id,
        L = Math.hypot(b.x - a.x, b.y - a.y);
      seen.add(key);
      // (between two hooks on the wall the rope runs close to the rock; between a harness and the next pin it hangs)
      const free =
          (a.id === "mate" && b.id !== "foot") ||
          b.id === "me" ||
          (b.id === "drop" && a.id !== "foot") ||
          a.id === "drop",
        cap = free ? Math.min(10, 1.5 + L * 0.08) : Math.min(2, 0.5 + L * 0.02);
      let to = this.ground != null ? 0 : (o.slack ?? 0.5) * cap + (o.loose && free ? L * 0.12 : 0);
      if (taut) to = 0;
      let s = this.spans.get(key);
      if (!s) {
        this.spans.set(key, (s = { v: to, dv: 0 }));
        continue;
      }
      // (straightening on a catch or a jerk is quick; giving slack back is slow, as a belayer pays it out)
      [s.v, s.dv] = damp(s.v, s.dv, to, taut ? 22 : to > s.v ? 4.5 : 8, h);
    }
    for (const k of this.spans.keys()) if (!seen.has(k)) this.spans.delete(k);
  }
  // every pixel the rope passes through, in order from the second's harness to the leader's, as [x,y]
  points(ox, oy) {
    const p = this.pins,
      out = [];
    if (!p || p.length < 2) return out;
    const ev = FX.time - (FX.ropeJerk ?? -9),
      jerk = FX.ropeJerkKind !== "catch",
      tw = jerk && ev < 0.6 && !RM.matches ? 3 * (1 - ev / 0.6) ** 2 * Math.cos(ev * 48) : 0,
      gy = this.ground;
    let lx = null,
      ly = null;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i],
        s = this.spans.get(a.id + ">" + b.id),
        dx = b.x - a.x,
        dy = b.y - a.y,
        L = Math.hypot(dx, dy) || 1;
      // (a span on the ground hangs down to it and lies along it; one in the air bellies down, or, when it runs up the
      // wall, out from the rock)
      let nx, ny, sag;
      if (gy != null) {
        nx = 0;
        ny = 1;
        sag = Math.max(L * 0.5 + 14, gy + 4 - (a.y + b.y) / 2);
      } else {
        let px = -dy / L,
          py = dx / L;
        if (py < 0) {
          px = -px;
          py = -py;
        }
        const v = clamp((Math.abs(dy) / L - 0.85) / 0.15, 0, 1);
        nx = px * (1 - v) - v;
        ny = py * (1 - v);
        const m = Math.hypot(nx, ny) || 1;
        nx /= m;
        ny /= m;
        sag = s ? s.v : 0;
      }
      const mx = (a.x + b.x) / 2 + nx * sag * 2,
        my = (a.y + b.y) / 2 + ny * sag * 2,
        qx = -dy / L,
        qy = dx / L,
        n = Math.max(2, Math.ceil(L * 1.5 + sag * 3));
      for (let k = 0; k <= n; k++) {
        const t = k / n,
          w = tw * Math.sin(Math.PI * t);
        let x = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * mx + t * t * b.x + qx * w,
          y = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * my + t * t * b.y + qy * w;
        if (gy != null && y > gy - 1) y = gy - 1 + (hash(R0(x) >> 2, 91) < 0.3 ? -1 : 0); // (lying on the grass, over a tuft here and there)
        x = R0(x) + ox;
        y = R0(y) + oy;
        if (x === lx && y === ly) continue;
        // (a stepped line, never a gap: a diagonal jump fills its corner, so the cord reads as one strand)
        if (lx != null && Math.abs(x - lx) + Math.abs(y - ly) > 1) out.push([x, ly]);
        lx = x;
        ly = y;
        out.push([x, y]);
      }
    }
    return out;
  }
  // the cord: its shade a pixel under it, then the core; a fleck of light every few pixels, counted from the leader's
  // end so the pattern stays put on the cord as it grows or shortens (o.from/o.to keep only part of it, by distance
  // from the second's end, for one pane of the split view: o.fade thins its far end)
  draw(g, ox, oy, o = {}) {
    const P = (this.P = this.points(ox, oy));
    if (!P.length) return;
    const T = ropeTones(),
      flash = FX.ropeJerkKind !== "catch" && FX.time - (FX.ropeJerk ?? -9) < 0.09,
      N = P.length;
    const keep = i => {
      if (o.from == null) return true;
      const d = o.fromEnd ? N - 1 - i : i;
      if (d > o.len) return false;
      return d < o.len - o.fade || (d & 1) === 0;
    };
    g.fillStyle = T.s;
    for (let i = 0; i < N; i++) if (keep(i)) g.fillRect(P[i][0] + 1, P[i][1] + 1, 1, 1);
    for (let i = 0; i < N; i++) {
      if (!keep(i)) continue;
      const [x, y] = P[i];
      g.fillStyle = flash ? "#fff1cf" : (N - 1 - i) % 6 === 2 ? T.l : T.m;
      g.fillRect(x, y, 1, 1);
    }
  }
  // the knots, over the climbers: the cord's last few pixels into each harness and a small knot there, so it reads
  // as tied in, not drawn behind them
  knots(g, ox, oy) {
    const P = this.P,
      p = this.pins;
    if (!P.length || !p || p.length < 2) return;
    const T = ropeTones();
    for (const [a, b] of [
      [0, 1],
      [P.length - 1, -1]
    ])
      for (let k = 0; k < 5; k++) {
        const q = P[a + b * k];
        if (!q) break;
        g.fillStyle = T.s;
        g.fillRect(q[0] + 1, q[1] + 1, 1, 1);
        g.fillStyle = T.m;
        g.fillRect(q[0], q[1], 1, 1);
      }
    for (const e of [p[0], p[p.length - 1]]) {
      const x = R0(e.x) + ox,
        y = R0(e.y) + oy;
      rect(g, x - 1, y - 1, 3, 3, T.s);
      rect(g, x - 1, y - 1, 2, 2, T.m);
      dot(g, x - 1, y - 1, T.l);
    }
  }
}
