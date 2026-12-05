// A map's own summit: one painting of the mountain's top (assets/themes/<map>/summit.png), drawn over the top of the
// wall, so the peak is a natural rock top with its own landmark instead of the wall cut off flat. It is painted by
// PixelLab over the game's own wall (art/tools/summit-cut.py and the pinnacle-summit skill), so it joins the rock
// below it, and its bottom and right edges are dithered into that rock.
// The ground everyone stands on is the painting's own top: its first solid pixel in each column (summitTop), which the
// cliff's peakTop (js/scene/cliff.js) uses, so the climbers, the prize and the wall below all follow the painting.
// A map without one keeps the drawn peak.
import { asset } from "../core/base.js";
import { FX } from "./state.js";

/* Where each painting sits and what's on it, in the painting's own pixels:
     at    its top-left corner, from the summit's anchor (SX, TOPY) in js/scene/cliff.js
     rest  where the two climbers stand (the first is the one who tops out first, nearer the edge)
     flag  the foot of the summit flag's pole (on the map's landmark)
     sign  where the SUMMIT signpost stands (left end of the top)
     drop  where the bird drops the prize, between the climbers */
export const SUMMITS = {
  green: { at: [-74, -160], rest: [70, 148], flag: [204, 95], sign: 48, drop: 110 }
};
export const SUM = { id: null, im: null, def: null, top: null, w: 0, h: 0 };
let tok = 0;
// load the summit of a map (or none): until it is in, the drawn peak shows. done() runs once the ground has changed
export function loadSummit(id, done) {
  const t = ++tok,
    def = SUMMITS[id] || null;
  Object.assign(SUM, { id, im: null, def: null, top: null });
  if (!def) return done && done();
  const im = new Image();
  im.onload = () => {
    if (t !== tok) return;
    const c = document.createElement("canvas");
    c.width = im.width;
    c.height = im.height;
    const g = c.getContext("2d");
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, im.width, im.height).data,
      top = new Int16Array(im.width).fill(-1);
    for (let x = 0; x < im.width; x++)
      for (let y = 0; y < im.height; y++)
        if (d[(y * im.width + x) * 4 + 3] > 128) {
          top[x] = y;
          break;
        }
    Object.assign(SUM, { im, def, top, w: im.width, h: im.height });
    if (done) done();
  };
  im.src = asset(`assets/themes/${id}/summit.png`);
}
// the painting's ground at x (its own pixels from its left edge), or null outside it or where a column is empty
export const summitTop = lx => {
  if (!SUM.top || lx < 0 || lx >= SUM.w) return null;
  const y = SUM.top[lx | 0];
  return y < 0 ? null : y;
};
// the right end of the painting's ground, where the peak's far slope carries on down the wall
export function summitRightEnd() {
  if (!SUM.top) return null;
  for (let x = SUM.w - 1; x >= 0; x--) if (SUM.top[x] >= 0) return [x, SUM.top[x]];
  return null;
}
// (the scene's state says whether a summit painting is in, for the pieces that place things on it)
export const hasSummit = () => !!(SUM.im && SUM.def && FX.theme === SUM.id);
