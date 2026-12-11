// Clothing on the climbers: the prizes each player wears (js/data/wardrobe.js), drawn over every frame of their
// climber. The layers are made by art/tools/clothes.py: for each climber and piece, one packed sheet
// (assets/clothes/<climber>/<piece>.png) and, in assets/clothes/index.json, where each frame's layer sits on it and
// on the frame. A frame is known by its own file name (assets/climbers/<climber>/<clip>/<n>.png), so a clip made of
// several (the climb with its rests after it) needs nothing special. The dressed frame is a new canvas that keeps the
// bare frame's measurements, so clothes never move the climber (a cape is not part of where the body stands).
import { asset } from "../core/base.js";
import { SLOTS, itemById } from "../data/wardrobe.js";
import { boxOf, figOf, loaded } from "./climber-art.js";
import { mk } from "./pixels.js";
import { ashHat } from "./ash.js";

let INDEX = null,
  asked = false;
const SHEETS = new Map(),
  DONE = new Map(),
  WEAR = new WeakMap(),
  KEY = /assets\/climbers\/([^/?]+)\/([^/?]+)\/(\d+)\.png/;

function index() {
  if (!asked) {
    asked = true;
    fetch(asset("assets/clothes/index.json"))
      .then(r => r.json())
      .then(j => (INDEX = j))
      .catch(() => (INDEX = {}));
  }
  return INDEX;
}
function sheet(who, id) {
  const k = who + "/" + id;
  if (!SHEETS.has(k)) {
    const im = new Image();
    im.src = asset(`assets/clothes/${k}.png`);
    SHEETS.set(k, im);
  }
  return SHEETS.get(k);
}
const order = id => {
  const it = itemById(id);
  return it ? SLOTS.indexOf(it.slot) : -1;
};
// what a climber wears (L: LOOK.me or LOOK.mate), back to front; unknown pieces are left out
export const sortWear = ids => (ids || []).filter(id => itemById(id)).sort((a, b) => order(a) - order(b));
export function setWear(L, ids) {
  WEAR.set(L, sortWear(ids));
}
export const wearOf = L => WEAR.get(L) || [];
// the frame as it is drawn with these clothes: the frame itself if nothing shows on it, a canvas with the layers
// over it, or null while its layers are still loading (draw the bare frame meanwhile and don't keep it)
export function dressFrame(img, ids) {
  if (!ids.length) return img;
  const m = KEY.exec(img.src || "");
  if (!m || !loaded(img)) return img;
  const ix = index();
  if (!ix) return null;
  const [, who, clip, n] = m,
    key = `${who}/${clip}/${n}|${ids.join()}`;
  if (DONE.has(key)) return DONE.get(key);
  const parts = [];
  let pet = null;
  for (const id of ids) {
    // (a companion's piece: drawn on the companion, js/scene/ash.js; a frame without her shows none)
    if (itemById(id)?.pet) {
      const h = ashHat(img, id);
      if (h === null) return null;
      if (h) parts.push([h, [0, 0, img.width, img.height, 0, 0]]);
      pet = id;
      continue;
    }
    const r = ix[who]?.[id]?.[`${clip}/${n}`];
    if (!r) continue;
    const s = sheet(who, id);
    if (!loaded(s)) return null;
    parts.push([s, r]);
  }
  let out = img;
  if (parts.length) {
    const [c, g] = mk(img.width, img.height);
    g.drawImage(img, 0, 0);
    for (const [s, [sx, sy, w, h, dx, dy]] of parts) g.drawImage(s, sx, sy, w, h, dx, dy, w, h);
    c.fig = figOf(img);
    c.bb = boxOf(img);
    c.pet = pet;
    out = c;
  }
  DONE.set(key, out);
  return out;
}
export const dressed = (img, L) => dressFrame(img, wearOf(L));
// a mirrored frame keeps the bare frame's measurements, mirrored
export function mirrorFig(c, src) {
  if (!src.fig) return;
  const W = src.width,
    f = src.fig;
  c.fig = { ...f, cx: W - 1 - f.cx, fx: W - 1 - f.fx };
}
