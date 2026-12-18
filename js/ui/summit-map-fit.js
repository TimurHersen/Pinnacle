/* Where the level map's camera stands (js/ui/summit-map.js lays out the card, js/ui/summit-map-draw.js paints it):
   the scale, in whole device pixels a painting pixel, and the part of the painting shown. Chosen so that every stop's
   card fits just above its summit, centred on it, the summit showing under it (the owner, 2026-12-18; a card whose
   summit is near the screen's side slides in as far as it must, still above it): inside the screen, clear of the
   plates round the card's edges (the title, the stars, the gear, Back, the next map's arrow) and of each other. The scale nearest the map's chosen view where that works, the part shown as near that
   view as it can be; above the painting the sky is drawn on (its top row) where a high summit needs the room. */

export const GAP = 4; // css px between a summit's tip and the foot of its card
const SKY = 120; // painting px of sky that may be drawn on above the painting
const EDGE = 16; // css px a summit keeps from the screen's sides (a card there slides in, still above it)

// the cards' sizes and the plates to keep clear of, measured by js/ui/summit-map.js before it frames the card:
// { SM, cards: {id: [w, h, room past its right side]}, keep: [[x, y, w, h], ...] } in css px from the picture's top left corner
let need = null,
  memo = null;
export const setNeed = n => {
  need = n;
  memo = null;
};

const over = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

export function framing(SM, im, cw, ch) {
  const key = [SM.view, cw, ch, devicePixelRatio].join("|");
  if (memo && memo.SM === SM && memo.key === key && memo.need === need) return memo.F;
  const F = (need && need.SM === SM && fit(SM, im, cw, ch)) || plain(SM, im, cw, ch);
  memo = { SM, key, need, F };
  return F;
}

// the map's chosen view, scaled to the card with every stop and some room round them in, kept on the painting (the
// sky may go on above it): the start for fit(), and what is shown before the cards are measured
function plain(SM, im, cw, ch) {
  const dpr = devicePixelRatio || 1,
    W = Math.round(cw * dpr),
    H = Math.round(ch * dpr),
    [x, y, w, h] = SM.view,
    S = Object.values(SM.stops),
    bx0 = Math.min(...S.map(p => p[0])) - 22,
    bx1 = Math.max(...S.map(p => p[0])) + 22,
    by0 = Math.min(...S.map(p => p[1])) - 30,
    by1 = Math.max(...S.map(p => p[1])) + 30;
  let k = Math.max(1, Math.floor(Math.min(W / Math.max(w * 0.78, bx1 - bx0), H / Math.max(h * 0.9, by1 - by0)) + 0.25));
  while (k > 1 && (W / k < bx1 - bx0 - 8 || H / k < by1 - by0 - 8)) k--;
  k = Math.max(k, Math.ceil(W / im.width), Math.ceil(H / im.height));
  const sw = W / k,
    sh = H / k,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    // (room kept round the stops in screen pixels: the title, the stars and the gear across the top, Back at the foot)
    top = Math.min(...S.map(p => p[1])) - (78 * dpr) / k,
    bot = Math.max(...S.map(p => p[1])) + (56 * dpr) / k,
    // (centred on the view, moved as little as needed to keep every stop in, then kept on the painting)
    cx = clamp(x + w / 2 - sw / 2, bx1 - sw, bx0),
    cy = clamp(y + h / 2 - sh / 2, bot - sh, top),
    vx = clamp(cx, 0, im.width - sw),
    vy = clamp(cy, -64, im.height - sh);
  return { W, H, k, vx: Math.round(vx), vy: Math.round(vy), dpr };
}

// every card centred just above its summit: the scales tried from the plain one outwards (nearer first, the closer
// one first on a tie), and at each the part shown nearest the plain one where every card fits; null if none does
function fit(SM, im, cw, ch) {
  const base = plain(SM, im, cw, ch),
    { W, H, dpr } = base,
    ids = Object.keys(SM.stops).filter(id => need.cards[id]),
    kmin = Math.max(1, Math.ceil(W / im.width), Math.ceil(H / (im.height + SKY))),
    ks = [];
  for (let d = 0; d <= 6; d++) for (const k of d ? [base.k + d, base.k - d] : [base.k]) if (k >= kmin) ks.push(k);
  for (const k of ks) {
    const c = k / dpr,
      sw = W / k,
      sh = H / k;
    if (sw > im.width) continue;
    const cards = ids.map(id => {
      const [x, y] = SM.stops[id],
        [w, h, right = 0] = need.cards[id];
      return { x, y, w, h, right };
    });
    // (the view's corners where every summit is on the screen, away from its sides, with room above it for its card)
    let x0 = 0,
      x1 = im.width - sw,
      y0 = -SKY,
      y1 = im.height - sh;
    for (const p of cards) {
      x0 = Math.max(x0, p.x - (cw - EDGE) / c);
      x1 = Math.min(x1, p.x - EDGE / c);
      y0 = Math.max(y0, p.y - (ch - 2) / c);
      y1 = Math.min(y1, p.y - (GAP + p.h + 2) / c);
    }
    if (x0 > x1 || y0 > y1) continue;
    // (then each card above its summit, slid in only as far as the screen's side makes it, clear of the plates round
    // the edges and of the other cards, the summit clear too; the nearest such view to the plain one, the cards as
    // little slid as can be, the sky above the painting only where it must)
    let best = null;
    for (let vy = Math.ceil(y0); vy <= Math.floor(y1); vy++)
      for (let vx = Math.ceil(x0); vx <= Math.floor(x1); vx++) {
        let cost = (vx - base.vx) ** 2 + (vy - base.vy) ** 2 + (vy < 0 ? 4 * vy * vy : 0);
        if (best && cost >= best.cost) continue;
        const ox = vx * c,
          oy = vy * c,
          rs = [],
          tips = [];
        let ok = true;
        for (const p of cards) {
          const sx = p.x * c - ox,
            sy = p.y * c - oy,
            rx = Math.max(4, Math.min(cw - p.w - p.right - 4, sx - p.w / 2)),
            r = [rx, sy - GAP - p.h, p.w + p.right, p.h],
            tip = [sx - 5, sy - 2, 10, 10];
          cost += 6 * ((rx - (sx - p.w / 2)) / c) ** 2;
          if (
            need.keep.some(q => over(r, q) || over(tip, q)) ||
            rs.some(q => over(r, q) || over(tip, q)) ||
            tips.some(q => over(r, q))
          ) {
            ok = false;
            break;
          }
          rs.push(r);
          tips.push(tip);
        }
        if (ok && (!best || cost < best.cost)) best = { cost, vx, vy };
      }
    if (best) return { W, H, k, vx: best.vx, vy: best.vy, dpr };
  }
  return null;
}

// where the clouds drift: across the top of the view, each on a band of sky that crosses no summit (with room for
// the mountain's head under its tip), so a cloud never hides one; [] when no band is free. hs: the clouds' heights
export function cloudLanes(SM, vy, sh, hs) {
  const tips = Object.values(SM.stops).map(p => p[1]),
    free = (y, h) => tips.every(t => y + h < t - 4 || y > t + 22),
    lanes = [];
  let y = Math.max(vy, 0) + 4;
  for (const h of hs) {
    while (y < vy + sh * 0.5 && !free(y, h)) y += 2;
    if (y >= vy + sh * 0.5) break;
    lanes.push(y);
    y += h + 6;
  }
  return lanes;
}
