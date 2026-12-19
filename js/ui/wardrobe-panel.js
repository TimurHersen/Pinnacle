// The wardrobe: the Cozy Basecamp, a log cabin where the climber gets ready for the next climb (the owner's design,
// 2026-12-13, from their reference picture). The cabin is one painting (assets/wardrobe/cabin-ref.png: the owner's
// reference wardrobe, its climber and buttons painted out with PixelLab, art/wardrobe/README.md) with the climber being dressed standing on its rug, drawn at the painting's own
// pixel size so they belong in it, its lanterns flickering; over it a wooden sign, the climbers to dress, the pieces
// found, and close; on the right (below the cabin on a phone) the equipment board: the collection
// (js/ui/wardrobe-grid.js) or the merge bench (js/ui/merge-panel.js); and the card of the piece picked, with TRY ON
// (shown on the climber, nothing changes) and EQUIP (put on). Each piece the player owns is one thing
// (js/rules/inventory.js): one climber at a time wears it, so putting it on one takes it off another. What the
// climber being played wears goes to the team (js/ui/reward.js), so the partner sees it.
import { tt } from "../core/i18n.js";
import { $, S, asset } from "../core/base.js";
import { LS } from "../core/store.js";
import { fits, itemById } from "../data/wardrobe.js";
import { fitWear } from "../rules/wardrobe.js";
import { adoptWear, equip, inventory, outfitsOf, unequip, wearDefs } from "../rules/inventory.js";
import { profile, profSave } from "../rules/profile.js";
import { sortWear } from "../scene/dress.js";
import { sfx } from "../audio/sfx.js";
import { gsClose, gsOpen } from "./climber-select.js";
import { ACT, W, climbers, nameOfChar } from "./wardrobe-state.js";
import { myChar } from "./profile-panel.js";
import { wardrobeCheck } from "./reward.js";
import { actHtml, fillGrid, infoHtml, wireGrid } from "./wardrobe-grid.js";
import { fillMerge, wireMerge } from "./merge-panel.js";
import { ICON } from "./icons.js";

/* the cabin painting's own measures (599 x 401): where the climber stands (on the rug, and the floor line under their
   feet), the floor just under the rug, and its three lanterns (x, y, glow radius), so the climber and the lantern light
   sit on the painting at any size. The painting is the owner's reference wardrobe (docs/redesign/references/00), its
   climber and buttons painted out with PixelLab (art/wardrobe/README.md). */
const CABIN = {
  w: 599,
  h: 401,
  foot: [147, 331],
  under: 372,
  lamps: [
    [24, 70, 36],
    [255, 112, 36],
    [521, 116, 30]
  ]
};
// (a climber's frame, where in it the feet stand, and how big the climber is drawn: three of the painting's pixels to
// each of the sprite's, so they stand as tall as the reference's climber. A whole number, so the sprite's pixels stay
// square.)
const FRAME = 96,
  FEET = [42.5, 94],
  SIZE = 3,
  HEAD = CABIN.foot[1] - 84 * SIZE; // (the top of the tallest climber's head, in the painting's pixels)

function markSeen() {
  const seen = { ...(LS.get("wseen", null) || {}) };
  for (const it of inventory(profile()).items) seen[it.id] = 1;
  LS.set("wseen", seen);
}
// The climber faces us here, as in the owner's reference (2026-12-17): their front view (assets/climbers/<who>/south.png)
// with each piece worn drawn over it from its front layer (assets/clothes/<who>/front/<piece>.png, made by
// art/tools/clothes-front.py, and the body pieces by art/tools/clothes-front-body.py). A piece without one (one still
// being drawn) shows nothing.
const FRONT_PIECES = new Set([
  "slippers",
  "disco",
  "puffer",
  "flamingo",
  "cape",
  "cone",
  "party",
  "explorer",
  "propeller",
  "banana",
  "viking",
  "earmuffs",
  "disguise",
  "nemes"
]);
const IMGS = {};
const imgOf = path => {
  if (!IMGS[path]) {
    IMGS[path] = new Image();
    IMGS[path].src = asset(path);
  }
  return IMGS[path];
};
const ready = im => im.complete && im.naturalWidth > 0;
// (where the front view's feet are: the middle of its lowest rows and the row under them, measured once)
const FOOT = new Map();
function footOf(im) {
  if (FOOT.has(im)) return FOOT.get(im);
  const c = document.createElement("canvas");
  [c.width, c.height] = [im.naturalWidth, im.naturalHeight];
  const g = c.getContext("2d");
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data,
    on = (x, y) => d[(y * c.width + x) * 4 + 3] > 40;
  let y1 = c.height - 1;
  while (y1 > 0 && ![...Array(c.width).keys()].some(x => on(x, y1))) y1--;
  let x0 = c.width,
    x1 = -1;
  for (let y = y1 - 3; y <= y1; y++)
    for (let x = 0; x < c.width; x++)
      if (on(x, y)) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
      }
  const f = [(x0 + x1 + 1) / 2, y1 + 1];
  FOOT.set(im, f);
  return f;
}
const pc = (v, of) => `${((100 * v) / of).toFixed(3)}%`;

export function openWardrobe(tab) {
  let el = $("#wardrobe");
  if (el && !el.dataset.closing) return;
  el?.remove();
  // (a profile from before each climber had an outfit: what was worn becomes the played climber's)
  const p = profile(),
    q = adoptWear(p, myChar());
  if (q !== p) profSave(q);
  Object.assign(W, { who: myChar(), tab: tab === "merge" ? "merge" : "coll", sel: null, try: null, msel: [] });
  el = document.createElement("div");
  el.id = "wardrobe";
  el.className = "gscreen wardrobe cabin";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", tt("Wardrobe"));
  const [fx, fy] = CABIN.foot;
  el.innerHTML = `<div class="cb-room" aria-hidden="true"><div class="cb-scene">
      <img class="cb-bg" src="${asset("assets/wardrobe/cabin-ref.png")}" alt="">
      ${CABIN.lamps.map(([x, y, r], i) => `<i class="cb-glow" style="left:${pc(x, CABIN.w)};top:${pc(y, CABIN.h)};width:${pc(2 * r, CABIN.w)};--i:${i}"></i>`).join("")}
      <canvas class="wd-fig" width="${FRAME}" height="${FRAME}" style="left:${pc(fx - FEET[0] * SIZE, CABIN.w)};top:${pc(fy - FEET[1] * SIZE, CABIN.h)};width:${pc(FRAME * SIZE, CABIN.w)}"></canvas>
      <div class="wd-prev" style="left:${pc(fx, CABIN.w)};top:${pc(fy + 3, CABIN.h)}"></div>
    </div><div class="cb-floor" style="background-image:url('${asset("assets/wardrobe/cabin-ref-floor.png")}')"></div></div>
    <header class="cb-top">
      <div class="cb-sign"><h2>${tt("Wardrobe")}</h2></div>
      <button class="cb-name" title="${tt("Next climber")}" aria-label="${tt("Next climber")}">${ICON.person}<b lang="en"></b></button>
      <button class="xbtn cb-x" id="wdDone" aria-label="${tt("Done")}">${ICON.x}</button>
    </header>
    <section class="cb-board">
      <div class="cb-tabs" role="tablist"><button role="tab" data-tab="coll">${ICON.star}<span>${tt("Collection")}</span></button><button role="tab" data-tab="merge">${ICON.puzzle}<span>${tt("Merge")}</span></button></div>
      <div class="wd-body"></div>
    </section>
    <section class="cb-info" aria-live="polite"></section>
    <section class="cb-act"></section>`;
  gsOpen(el);
  const layout = () => place(el);
  const close = () => {
    sfx("confirm");
    clearInterval(W.timer);
    W.timer = 0;
    removeEventListener("resize", layout);
    markSeen();
    gsClose(el, () => el.remove());
  };
  addEventListener("resize", layout);
  el.querySelector("#wdDone").onclick = close;
  el.onkeydown = e => {
    if (e.key === "Escape") close();
  };
  el.querySelector(".cb-tabs").addEventListener("click", e => {
    const b = e.target.closest("[data-tab]");
    if (!b || b.dataset.tab === W.tab) return;
    sfx("page");
    W.tab = b.dataset.tab;
    W.sel = W.try = null;
    W.msel = [];
    fill();
  });
  // (the climber's name plaque: the next climber along)
  el.querySelector(".cb-name").onclick = () => {
    const ids = climbers().map(c => c.id);
    sfx("nav");
    W.who = ids[(ids.indexOf(W.who) + 1) % ids.length];
    const f = el.querySelector(".wd-fig");
    f.classList.remove("swap");
    void f.offsetWidth;
    f.classList.add("swap");
    fill();
  };
  wireGrid(el);
  wireMerge(el);
  // (the front view is one still picture: painted again until it and the pieces' layers have loaded)
  W.timer = setInterval(paintFig, 260);
  fill();
  layout();
  setTimeout(() => el.querySelector("#wdDone")?.focus({ preventScroll: true }), 60);
}

/* the cabin laid over the screen. Wide: the painting covers it, raised so the floor under the climber sits at four
   fifths of the height (its beams run off the top), leaving floor below for the piece's card; the board stands on
   the right. Tall (a phone): the cabin is a window at the top with the climber in it, and the board fills the rest.
   The painting is only scaled and moved, so the climber and the lanterns stay on their spots in it. */
function place(el) {
  const r = el.querySelector(".cb-room"),
    sc = el.querySelector(".cb-scene");
  if (!r || !sc) return;
  const vw = el.clientWidth,
    vh = el.clientHeight,
    // (a narrow window is tall unless it is a small phone on its side, too short for the cabin as a window over a
    // board: that one gets the wide layout too; redesign T20)
    tall = vh > vw * 1.05 || (vw < 760 && vh > 500);
  el.dataset.mode = tall ? "tall" : "wide";
  // (the piece's card in its compact form: on a phone, and on any short screen)
  el.toggleAttribute("data-compact", tall || vh < 560);
  let w, top, left;
  if (tall) {
    // (from well above the climber's head, room for the WARDROBE plaque, to just under the rug; the climber right of
    // the middle, the name plaque on the left: css/wardrobe-ref-phone.css)
    const h = Math.round(Math.min(vh * 0.44, 400)),
      k = h / (CABIN.under - (HEAD - 50));
    w = CABIN.w * k;
    top = h - CABIN.under * k;
    const rw = r.clientWidth || vw;
    left = Math.min(0, Math.max(rw - w, rw * 0.62 - CABIN.foot[0] * k));
    el.style.setProperty("--room", h + "px");
  } else {
    w = Math.max(vw, (vh * CABIN.w) / CABIN.h);
    const h = (w * CABIN.h) / CABIN.w;
    const k = w / CABIN.w;
    // (where the reference wardrobe stands its climber, css/wardrobe-ref.css: one of its pixels is wf, the floor line
    // at its y 335 and the climber at its x 150, unless that would cut off the climber's head)
    const wf = Math.min(vw / 607, vh / 413),
      fx = vw / 2 + (150 - 303.5) * wf,
      fy = vh / 2 + (335 - 206.5) * wf;
    top = Math.min(0, Math.max(fy - (CABIN.foot[1] + 4) * k, 30 - HEAD * k));
    left = Math.min(0, Math.max(vw - w, fx - (CABIN.foot[0] / CABIN.w) * w));
  }
  Object.assign(sc.style, { width: Math.round(w) + "px", top: Math.round(top) + "px", left: Math.round(left) + "px" });
  // (below the painting, where it was raised off the bottom: its own floorboards, carried on down)
  const k = w / CABIN.w,
    end = Math.round(top + CABIN.h * k);
  Object.assign(el.querySelector(".cb-floor").style, {
    top: end + "px",
    left: Math.round(left) + "px",
    width: Math.round(w) + "px",
    backgroundSize: `100% ${Math.round(20 * k)}px`
  });
}

// what the climber being dressed shows: their outfit, and the piece being tried on in place of what it replaces
export function shownDefs() {
  const p = profile(),
    defs = wearDefs(p, W.who);
  if (!W.try || W.tab !== "coll" || defs.includes(W.try) || !fits(itemById(W.try), W.who)) return defs;
  return fitWear([...defs, W.try], [...defs, W.try]);
}
export function paintFig() {
  const el = $("#wardrobe"),
    c = el?.querySelector(".wd-fig"),
    body = imgOf(`assets/climbers/${W.who}/south.png`);
  if (!c || !ready(body)) return;
  const layers = sortWear(shownDefs())
    .filter(id => FRONT_PIECES.has(id))
    .map(id => imgOf(`assets/clothes/${W.who}/front/${id}.png`));
  if (layers.some(im => !im.complete)) return;
  // (the feet on the canvas's standing point, so the climber stands on the rug as the side view did)
  const [fx, fy] = footOf(body),
    dx = Math.round(FEET[0] + 0.5 - fx),
    dy = Math.round(FEET[1] + 1 - fy),
    g = c.getContext("2d");
  g.clearRect(0, 0, c.width, c.height);
  g.drawImage(body, dx, dy);
  for (const im of layers) if (ready(im)) g.drawImage(im, dx, dy);
}

// put a piece on the climber being dressed (taking it from whoever wore it), or take it off
export function putOn(id) {
  const r = equip(profile(), W.who, id);
  if (!r) return;
  save(r.p);
  sfx(r.from ? "clip" : "pop");
  W.try = null;
  fill();
  flash(r.from ? tt("Taken from {name}", { name: nameOfChar(r.from) }) : tt("Wearing it"));
}
export function takeOff(id) {
  save(unequip(profile(), W.who, id));
  sfx("back");
  W.try = null;
  fill();
}
function save(p) {
  // (the old single list of what's worn, kept for older versions of the game on another device)
  profSave({ ...p, wear: wearDefs(p, myChar()) });
  if (S.team) wardrobeCheck(S.team);
}
function flash(text) {
  const b = $("#wardrobe .wd-prev");
  if (!b) return;
  b.textContent = text;
  b.classList.remove("go", "keep");
  void b.offsetWidth;
  b.classList.add("go");
}

export function fill() {
  const el = $("#wardrobe");
  if (!el) return;
  const p = profile(),
    inv = inventory(p),
    O = outfitsOf(p, inv);
  el.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === W.tab));
  el.dataset.tab = W.tab;
  el.querySelector(".cb-name b").textContent = nameOfChar(W.who);
  // (a piece being tried on, not worn: the cabin says so over the climber)
  const pv = el.querySelector(".wd-prev"),
    trying = W.tab === "coll" && W.try && fits(itemById(W.try), W.who) && !wearDefs(p, W.who).includes(W.try);
  pv.classList.toggle("keep", !!trying);
  if (trying) pv.textContent = tt("Trying on: {item}", { item: tt(itemById(W.try).name) });
  else if (!pv.classList.contains("go")) pv.textContent = "";
  const body = el.querySelector(".wd-body");
  if (W.tab === "merge") fillMerge(body, p, inv);
  else fillGrid(body, p, inv, O);
  el.querySelector(".cb-info").innerHTML = W.tab === "coll" ? infoHtml(p, inv) : "";
  el.querySelector(".cb-act").innerHTML = W.tab === "coll" ? actHtml(inv, O) : "";
  el.classList.toggle("picked", W.tab === "coll" && !!W.sel);
  paintFig();
}

Object.assign(ACT, { fill, paintFig, putOn, takeOff });
