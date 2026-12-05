// The summit on the scene: the map's own summit painting (js/scene/summit.js) with the team's flag planted on its
// landmark, or, on a map without one, the drawn peak's cairn in the middle of the crown with the flag in its top.
// Either way a SUMMIT signpost stands at the left end of the top, its board reaching out over the drop.
import { tt } from "../core/i18n.js";
import { asset } from "../core/base.js";
import { FX, INK, RM, TOPY } from "./state.js";
import { C, R0, dot, rect } from "./pixels.js";
import { SX, peakTop, rockEdge, summitAt } from "./cliff.js";
import { SUM, hasSummit } from "./summit.js";
import { drawSign, pennant, signpost } from "./camp-art.js";

export const CAIRN_X = SX + 32;
const CAIRN = new Image();
CAIRN.src = asset("assets/cache/cairn.png");
// how far below the top the painting reaches (the wall under it is drawn from there down)
export const summitBottom = () => (hasSummit() ? summitAt()[1] + SUM.h : TOPY + 60);
export function drawSummit(g, t, ox, oy) {
  const fc = FX.flagC || C.red,
    F = pennant(15, 9, fc, "summit" + fc);
  let fx, fy;
  if (hasSummit()) {
    const [ax, ay] = summitAt();
    g.drawImage(SUM.im, ax + ox, ay + oy);
    fx = ax + SUM.def.flag[0];
    fy = ay + SUM.def.flag[1] + 1;
  } else {
    const ch = CAIRN.complete && CAIRN.naturalWidth ? CAIRN.height : 0,
      gy = R0(peakTop(CAIRN_X)) + 1;
    fx = CAIRN_X;
    fy = gy - Math.max(0, ch - 3);
    if (ch) g.drawImage(CAIRN, R0(fx - CAIRN.width / 2) + ox, gy - ch + oy);
  }
  // the pole (on the drawn peak the cairn's top stones hold it: it goes in before them)
  rect(g, fx + ox - 1, fy - 36 + oy, 3, 37, INK);
  rect(g, fx + ox, fy - 35 + oy, 1, 35, C.metal);
  dot(g, fx + ox, fy - 37 + oy, INK);
  g.drawImage(F[RM.matches ? 0 : Math.floor(t * 6) % 4], fx + 2 + ox, fy - 37 + oy);
  // the sign's post stands on the top just in from the cliff edge, and its board reaches out left over the drop so it
  // never hides the flag
  const sx = hasSummit() ? summitAt()[0] + SUM.def.sign : Math.max(SX - 62, rockEdge(TOPY) + 6),
    sy = R0(peakTop(sx));
  drawSign(g, signpost(tt("SUMMIT"), 18, { snow: !FX.noSnow, post: 6 }), sx + ox, sy + oy);
}
