import { asset } from "../core/base.js";
/* the living map's ground (for js/ui/map-fx.js and js/ui/map-road.js): the little climbers' frames, loaded once, and
   the painting read for where its water and lava are */
export const SURV = {};
// each climber at map size (six walking frames and a standing one, art/tools/mapart.py): the jeep's passengers
const MINI = {};
export const mini = c => {
  if (!MINI[c]) {
    const im = new Image();
    im.src = asset(`assets/maps/mini/${c}.png`);
    MINI[c] = im;
  }
  return MINI[c];
};
export const R = Math.round,
  hsh = (a, b) => {
    const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
// (the painting is read once, in slices of rows over several frames, so it never holds up an animation)
export function survey(img, done) {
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
