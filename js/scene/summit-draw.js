// The summit on the scene: the mountain's own summit painting (js/scene/summit.js) with its monuments and the team's
// flag planted on its landmark, or, on a mountain without one, the drawn peak's cairn in the middle of the crown with
// the flag in its top. A SUMMIT signpost stands at the left end of the top (its board reaching out over the drop),
// unless the summit's own monuments already mark it.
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
    if (SUM.deco) g.drawImage(SUM.deco, ax + ox, ay + oy);
    for (const [x, y] of SUM.def.fires) drawFlame(g, ax + x + ox, ay + y + oy, t, x);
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
  if (hasSummit() && SUM.def.sign == null) return;
  const sx = hasSummit() ? summitAt()[0] + SUM.def.sign : Math.max(SX - 62, rockEdge(TOPY) + 6),
    sy = R0(peakTop(sx));
  drawSign(g, signpost(tt("SUMMIT"), 18, { snow: !FX.noSnow, post: 6 }), sx + ox, sy + oy);
}
// a fire bowl's flame: a few pixels of fire over the painted one, flickering (a new shape about eight times a second,
// each bowl out of step with the other); held still for anyone who asks for less motion
const FLAME = ["#fff4b0", "#ffc94a", "#f58a1f", "#d2461c"];
function drawFlame(g, x, y, t, seed) {
  const k = RM.matches ? 0 : Math.floor(t * 8 + seed * 0.37),
    h = 7 + (k % 3),
    lean = RM.matches ? 0 : ((k * 7 + seed) % 3) - 1;
  for (let r = 0; r < h; r++) {
    const u = r / h,
      half = Math.max(0, Math.round((1 - u) * 3.2 - (r === 0 ? 0.6 : 0))),
      cx = x + Math.round(lean * u * 1.6);
    for (let c = -half; c <= half; c++) {
      const edge = Math.abs(c) === half,
        tone = u > 0.7 ? 2 + (edge ? 1 : 0) : edge ? 2 : u < 0.35 && Math.abs(c) <= half - 2 ? 0 : 1;
      g.fillStyle = FLAME[Math.min(3, tone)];
      g.fillRect(cx + c, y - r, 1, 1);
    }
  }
}
