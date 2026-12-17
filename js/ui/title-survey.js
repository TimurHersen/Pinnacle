import { H, W, img } from "./title-fx.js";
import { newFlake, newStreak, newWisp, rnd } from "./title-sky.js";
/* the title painting, read once when it opens (for js/ui/title-fx.js): where its flag, summit, clouds, trees, sky
   and climbers are, so the motion drawn over it lands on the right pixels */
// what the painting holds, read once (survey)
export let flag = null,
  peak = null,
  mask = null,
  src = null,
  rims = [],
  wisps = [],
  sky = null,
  streaks = [],
  flakes = [],
  trees = [],
  face = null,
  team = null,
  stars = [];
// read the painting once: the flag's cloth, the summit, which pixels are cloud, and the cloud colours
export function survey() {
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
// the day painting (the owner's reference, assets/title-day.png) already shows its rope team and a clear sky: no little
// climbers drawn over it, no breath, no snow and no light by the hour, only the clouds, pines, flag and birds moving
export function calm() {
  team = null;
  face = null;
  peak = null;
  flakes = [];
  stars = [];
}
