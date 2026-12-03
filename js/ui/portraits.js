import { boxOf } from "../scene/climber-art.js";
import { SPR, pixelSprite } from "../scene/climber-pose.js";
// a head-and-shoulders portrait cut from the climber's front view (or, until that loads, its painted standing sprite)
export const PORT = new Map();
export function portrait(L) {
  if (PORT.has(L)) return PORT.get(L);
  const art = L.art && L.art.ready,
    c = document.createElement("canvas");
  c.width = c.height = 24;
  const g = c.getContext("2d");
  g.fillStyle = "#4479c6";
  g.fillRect(0, 0, 24, 24);
  g.fillStyle = "#7cafe0";
  g.fillRect(0, 16, 24, 8);
  if (art) {
    const im = L.art.front,
      b = boxOf(im);
    g.drawImage(im, ((b.x0 + b.x1) >> 1) - 12, b.y0 - 2, 24, 24, 0, 0, 24, 24);
  } else g.drawImage(pixelSprite(L, "stand", {}), SPR.hx - 9, SPR.hy - 45, 24, 24, 0, 0, 24, 24);
  const u = c.toDataURL();
  if (art) PORT.set(L, u);
  return u;
}
