// A mountain's own summit: one painting of its top (assets/summits/<name>.png), drawn over the top of the wall, so the
// peak is a natural rock top with its own landmark instead of the wall cut off flat. Each is painted by PixelLab into
// a frame of the game's own wall and backdrop (art/summit/README.md, art/tools/summit-layers.py), so it joins the rock
// below it; its left side is the climbing face (the climbers' line, rockEdge in js/scene/cliff.js) and its bottom ends
// along the rock's own cracks. Its monuments (an arch, pillars, fire bowls) are a second picture (<name>-deco.png),
// drawn over the rock and behind the climbers, so they never count as ground.
// The ground everyone stands on is the rock painting's own top: its first solid pixel in each column (summitTop), which
// the cliff's peakTop (js/scene/cliff.js) uses, so the climbers, the prize and the wall below all follow the painting.
// A mountain without one keeps the drawn peak.
import { asset } from "../core/base.js";
import { FX } from "./state.js";

/* Where each painting sits and what's on it, in the painting's own pixels:
     at     its top-left corner, from the summit's anchor (SX, TOPY) in js/scene/cliff.js
     rest   where the two climbers stand (the first is the one who tops out first, nearer the edge)
     flag   the foot of the summit flag's pole (on the landmark)
     sign   where the SUMMIT signpost stands (left end of the top), or null where a monument marks the top
     drop   where the bird drops the prize, between the climbers
     fires  the fire bowls' flames [x, y of the flame's foot], which flicker */
export const SUMMITS = {
  // an old stone gate: a wide platform with a weathered arch at the back and two pillars hung with banners
  gate: { at: [-50, -170], rest: [80, 124], flag: [196, 37], sign: null, drop: 102, fires: [] },
  // a beacon crag: the platform runs out into an overhanging prow with icicles under it; two fire bowls on pillars,
  // the flag in a cairn between them
  crag: {
    at: [-50, -170],
    rest: [92, 182],
    flag: [137, 152],
    sign: null,
    drop: 160,
    fires: [
      [64, 123],
      [212, 119]
    ]
  }
};
// which summit each mountain has (the painting matches the granite of the wall it was painted onto: Greenvale's)
const SUMMIT_OF = {
  moss: "crag",
  fernhill: "gate",
  pineknoll: "crag",
  stonehorn: "gate",
  bramble: "crag",
  greycrown: "gate"
};
export const summitOf = mountain => SUMMIT_OF[mountain] || null;
export const SUM = { id: null, im: null, deco: null, def: null, top: null, bot: null, solid: null, w: 0, h: 0 };
let tok = 0;
// load a summit (or none): until it is in, the drawn peak shows. done() runs once the ground has changed
export function loadSummit(id, done) {
  const t = ++tok,
    def = SUMMITS[id] || null;
  Object.assign(SUM, { id, im: null, deco: null, def: null, top: null, bot: null, solid: null });
  if (!def) return done && done();
  const im = new Image(),
    deco = new Image();
  deco.onload = () => t === tok && (SUM.deco = deco);
  deco.src = asset(`assets/summits/${id}-deco.png`);
  im.onload = () => {
    if (t !== tok) return;
    const c = document.createElement("canvas");
    c.width = im.width;
    c.height = im.height;
    const g = c.getContext("2d");
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, im.width, im.height).data,
      top = new Int16Array(im.width).fill(-1),
      bot = new Int16Array(im.width).fill(-1),
      solid = new Uint8Array(im.width * im.height);
    for (let x = 0; x < im.width; x++)
      for (let y = 0; y < im.height; y++)
        if (d[(y * im.width + x) * 4 + 3] > 128) {
          solid[y * im.width + x] = 1;
          if (top[x] < 0) top[x] = y;
          bot[x] = y;
        }
    Object.assign(SUM, { im, def, top, bot, solid, w: im.width, h: im.height });
    if (done) done();
  };
  im.src = asset(`assets/summits/${id}.png`);
}
// the painting's ground at x (its own pixels from its left edge), or null outside it or where a column is empty
export const summitTop = lx => {
  if (!SUM.top || lx < 0 || lx >= SUM.w) return null;
  const y = SUM.top[lx | 0];
  return y < 0 ? null : y;
};
// whether the painting leaves open sky at its own pixel (lx, ly): a gap between its top and its lowest rock in that
// column, like the hollow under an overhang, where the wall behind it must not be painted either
export const summitGap = (lx, ly) =>
  !!SUM.top && lx >= 0 && lx < SUM.w && ly > SUM.top[lx] && ly < SUM.bot[lx] && !SUM.solid[ly * SUM.w + lx];
// the right end of the painting's ground, where the peak's far slope carries on down the wall
export function summitRightEnd() {
  if (!SUM.top) return null;
  for (let x = SUM.w - 1; x >= 0; x--) if (SUM.top[x] >= 0) return [x, SUM.top[x]];
  return null;
}
// (the scene's state says whether a summit painting is in, for the pieces that place things on it)
export const hasSummit = () => !!(SUM.im && SUM.def && FX.summit === SUM.id);
