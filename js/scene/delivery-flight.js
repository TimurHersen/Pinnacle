// The bird's delivery of the summit prize, as one continuous flight (the owner's storyboard, 2026-12-14: arrival,
// hover, landing, departure), every position a function of the seconds since the prize's start, so both devices
// draw the same moment (js/scene/delivery.js draws it and plays the cues):
//   arrival  0 → ARRIVE    in from high over the valley on the left along a curve, wings beating, slowing as it
//                          comes; the box swings under its talons, leaning back from the way it flies
//   hover    ARRIVE → HOVER   it stops over the spot, beating fast, bobbing; the box sways
//   lower    HOVER → TOUCH    it sinks, still beating, and lowers the box until it touches the snow
//   landing  TOUCH           a puff of snow, the box squashes, hops and settles; gold rays and sparkles
//   depart   LETGO → GONE    it lets go and climbs away to the right along a curve, beating hard
import { RM } from "./state.js";
import { R0, clamp, smooth } from "./pixels.js";

export const ARRIVE = 2.4,
  HOVER = 3.2,
  TOUCH = 4.4,
  LETGO = 4.65,
  GONE = 7.3;
const HOVER_UP = 40; // (how far above the snow the talons hover, over the box's own height)

// a point on a cubic curve
const bez = (a, b, c, d, u) => {
  const v = 1 - u;
  return [0, 1].map(i => v * v * v * a[i] + 3 * v * v * u * b[i] + 3 * v * u * u * c[i] + u * u * u * d[i]);
};
// where the talons are at tb: dx, gy the spot on the snow, bh the box's height
export function talons(tb, dx, gy, bh) {
  const H = [dx, gy - bh - 1 - HOVER_UP],
    T = [dx, gy - bh - 1];
  if (tb < ARRIVE) {
    // (easing out: fast in from afar, slowing to a stop over the spot)
    const u = 1 - Math.pow(1 - clamp(tb / ARRIVE, 0, 1), 2.2);
    return bez([dx - 430, gy - 250], [dx - 260, gy - 268], [dx - 90, H[1] - 34], H, u);
  }
  if (tb < HOVER) return [H[0] + Math.sin(tb * 2.3) * 1.5, H[1] + Math.sin(tb * 6.5) * 2];
  if (tb < TOUCH) {
    const k = smooth((tb - HOVER) / (TOUCH - HOVER));
    return [H[0] + Math.sin(tb * 2.3) * 1.5 * (1 - k), H[1] + (T[1] - H[1]) * k + Math.sin(tb * 6.5) * 2 * (1 - k)];
  }
  if (tb < LETGO) return T;
  // (away: slow off the box, then a strong climb out to the right)
  const u = clamp((tb - LETGO) / (GONE - LETGO), 0, 1);
  return bez(
    T,
    [dx + 50, T[1] - 26],
    [dx + 210, gy - 190],
    [dx + 470, gy - 310],
    u * u * (3 - 2 * u) * 0.55 + u * u * 0.45
  );
}
// how fast and which way it is flying (pixels a second), for the box's lean and the speed lines
export function velocity(tb, dx, gy, bh) {
  const a = talons(tb, dx, gy, bh),
    b = talons(tb + 0.04, dx, gy, bh);
  return [(b[0] - a[0]) / 0.04, (b[1] - a[1]) / 0.04];
}
// the wing beat's frame: steady coming in, fast to hold it up over the spot, hard going away
export function wingFrame(tb, B) {
  if (RM.matches) return B.glide;
  // (frames counted from the start of each stretch at its own speed, so the beat never jumps)
  const segs = [
    [0, ARRIVE, B.fps],
    [ARRIVE, TOUCH, B.fps * 1.5],
    [TOUCH, LETGO, B.fps * 1.6],
    [LETGO, 1e9, B.fps * 1.25]
  ];
  let n = 0;
  for (const [a, b, f] of segs) n += Math.max(0, Math.min(tb, b) - a) * f;
  return Math.floor(n) % B.n;
}
// the box: hanging from the talons (an angle to swing by) until it touches, then on the snow with a squash, a hop
// and a settle; { x, y } is the middle of its top edge
// the box swinging under the talons as a pendulum: pushed by how the bird speeds up, slows and turns (it trails as
// the bird gathers speed, swings forward as it brakes into the hover, and settles as it is lowered), with gravity
// and a little friction in the knot. Stepped at a fixed rate from the prize's start, so both screens agree.
const SW = { key: "", t: 0, a: 0, w: 0 };
function swing(tb, dx, gy, bh) {
  const key = `${dx}|${gy}|${bh}`;
  if (SW.key !== key || tb < SW.t) Object.assign(SW, { key, t: 0, a: 0, w: 0 });
  const STEP = 1 / 120,
    G = 450, // (the scene's gravity, px/s², as a fall has it)
    Lc = Math.max(8, bh * 0.55), // (the box's weight hangs a little over half its height below the knot)
    acc = t => {
      const h = 0.02,
        p0 = talons(t - h, dx, gy, bh),
        p1 = talons(t, dx, gy, bh),
        p2 = talons(t + h, dx, gy, bh);
      return [(p2[0] - 2 * p1[0] + p0[0]) / (h * h), (p2[1] - 2 * p1[1] + p0[1]) / (h * h)];
    };
  while (SW.t + STEP <= Math.min(tb, TOUCH)) {
    const [ax, ay] = acc(SW.t),
      // (held lower and lower, the knot is gripped closer: more friction as it nears the snow)
      fr = SW.t < HOVER ? 2.2 : 2.2 + 6 * smooth((SW.t - HOVER) / (TOUCH - HOVER)),
      al = (-(G + ay) * Math.sin(SW.a) - ax * Math.cos(SW.a)) / Lc - fr * SW.w;
    SW.w += al * STEP;
    SW.a = clamp(SW.a + SW.w * STEP, -0.7, 0.7);
    SW.t += STEP;
  }
  return SW.a;
}
// the bird's body: nose down as it comes down, up as it climbs, held more upright while it hovers (its wings
// working above it), turned about the talons, where the box hangs
export function birdPitch(tb, dx, gy, bh) {
  if (RM.matches) return 0;
  const [vx, vy] = velocity(tb, dx, gy, bh),
    sp = Math.hypot(vx, vy),
    fly = clamp(Math.atan2(vy, Math.max(40, Math.abs(vx))) * 0.55, -0.32, 0.3),
    w = clamp(sp / 160, 0, 1);
  return -0.14 * (1 - w) + fly * w;
}
export function boxPose(tb, dx, gy, bh) {
  if (tb < TOUCH) {
    const p = talons(tb, dx, gy, bh),
      ang = RM.matches ? 0 : swing(tb, dx, gy, bh);
    return { x: p[0], y: p[1] + 1, ang, sx: 1, sy: 1, carried: true };
  }
  const k = tb - TOUCH;
  let y = gy - bh,
    sx = 1,
    sy = 1;
  if (!RM.matches) {
    if (k < 0.12) {
      const s = Math.sin((k / 0.12) * Math.PI);
      sy = 1 - 0.2 * s;
      sx = 1 + 0.14 * s;
    } else if (k < 0.42) y -= 5 * Math.sin(((k - 0.12) / 0.3) * Math.PI);
    else if (k < 0.56) {
      const s = Math.sin(((k - 0.42) / 0.14) * Math.PI);
      sy = 1 - 0.08 * s;
      sx = 1 + 0.06 * s;
    }
  }
  return { x: dx, y, ang: 0, sx, sy, carried: false };
}

// ---------- the effects round it ----------
// white speed lines trailing the bird while it flies in and away
export function speedLines(g, tb, p, v, ox, oy) {
  if (RM.matches) return;
  const sp = Math.hypot(v[0], v[1]);
  if (sp < 60) return;
  const a = clamp((sp - 60) / 140, 0, 1) * 0.55,
    ux = -v[0] / sp,
    uy = -v[1] / sp;
  g.save();
  g.fillStyle = "#ffffff";
  [
    [-7, 16, 0.0],
    [0, 24, 0.33],
    [7, 14, 0.66]
  ].forEach(([off, len, ph]) => {
    const w = 0.6 + 0.4 * Math.sin(tb * 9 + ph * 6);
    g.globalAlpha = a * w;
    const sx = p[0] - uy * off + ux * 18,
      sy = p[1] - 14 + ux * off + uy * 18;
    for (let i = 0; i < len; i += 1) g.fillRect(R0(sx + ux * i) + ox, R0(sy + uy * i) + oy, 1, 1);
  });
  g.restore();
}
// the landing: short gold rays bursting up off the box, then sparkles twinkling round it for a while
export function landingFx(g, tb, x, top, bw, bh, ox, oy) {
  const k = tb - TOUCH;
  if (k < 0 || RM.matches) return;
  g.save();
  if (k < 0.6) {
    const r = 6 + k * 26,
      L = 5;
    g.globalAlpha = 1 - k / 0.6;
    g.fillStyle = "#ffd23f";
    for (const a of [-2.35, -1.95, -1.57, -1.19, -0.79]) {
      const cx = x + Math.cos(a) * (bw / 2 + r - 4),
        cy = top + bh / 2 + Math.sin(a) * (bh / 2 + r);
      for (let i = 0; i < L; i++) g.fillRect(R0(cx + Math.cos(a) * i) + ox, R0(cy + Math.sin(a) * i) + oy, 2, 2);
    }
  }
  // (sparkles: four-point stars at set places round the box, each blinking in its own time)
  if (k < 3.6) {
    const fade = 1 - clamp((k - 2.8) / 0.8, 0, 1);
    for (const [sx, sy, ph, big] of [
      [-bw / 2 - 8, bh * 0.2, 0, 1],
      [bw / 2 + 7, bh * 0.05, 0.5, 1],
      [-bw / 2 - 3, -10, 0.9, 1],
      [bw / 2 + 3, -12, 1.3, 0],
      [-2, -18, 1.7, 1],
      [bw / 2 + 10, bh * 0.6, 2.2, 0],
      [-bw / 2 - 12, bh * 0.75, 2.6, 0]
    ]) {
      const tw = Math.sin((k + ph) * 5.5);
      if (tw <= 0) continue;
      g.globalAlpha = tw * fade;
      star(g, R0(x + sx) + ox, R0(top + sy) + oy, big ? 4 : 3);
    }
  }
  g.restore();
}
function star(g, x, y, r) {
  g.fillStyle = "#ffcf33";
  g.fillRect(x - r, y, r * 2 + 1, 1);
  g.fillRect(x, y - r, 1, r * 2 + 1);
  g.fillStyle = "#fff6c8";
  g.fillRect(x, y, 1, 1);
  if (r > 2) {
    g.fillStyle = "#ffcf33";
    g.fillRect(x - 1, y - 1, 3, 3);
    g.fillStyle = "#fff6c8";
    g.fillRect(x - 1, y, 3, 1);
    g.fillRect(x, y - 1, 1, 3);
  }
}
