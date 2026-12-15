// The wardrobe: the Cozy Basecamp, a log cabin where the climber gets ready for the next climb (the owner's design,
// 2026-12-13, from their reference picture). The cabin is one painting (assets/wardrobe/cabin.png, made with
// PixelLab: art/wardrobe/README.md) with the climber being dressed standing on its rug, drawn at the painting's own
// pixel size so they belong in it, its lanterns flickering; over it a wooden sign, the climbers to dress, the pieces
// found, and close; on the right (below the cabin on a phone) the equipment board: the collection
// (js/ui/wardrobe-grid.js) or the merge bench (js/ui/merge-panel.js); and the card of the piece picked, with TRY ON
// (shown on the climber, nothing changes) and EQUIP (put on). Each piece the player owns is one thing
// (js/rules/inventory.js): one climber at a time wears it, so putting it on one takes it off another. What the
// climber being played wears goes to the team (js/ui/reward.js), so the partner sees it.
import { tt } from "../core/i18n.js";
import { $, S, asset, esc } from "../core/base.js";
import { LS } from "../core/store.js";
import { PRIZE_ITEMS, fits, itemById } from "../data/wardrobe.js";
import { fitWear } from "../rules/wardrobe.js";
import { adoptWear, equip, inventory, outfitsOf, unequip, wearDefs } from "../rules/inventory.js";
import { profile, profSave } from "../rules/profile.js";
import { dressFrame, sortWear } from "../scene/dress.js";
import { sfx } from "../audio/sfx.js";
import { gsClose, gsOpen } from "./climber-select.js";
import { ACT, W, climbers, foundCount, nameOfChar } from "./wardrobe-state.js";
import { myChar } from "./profile-panel.js";
import { wardrobeCheck } from "./reward.js";
import { fillGrid, infoHtml, wireGrid } from "./wardrobe-grid.js";
import { fillMerge, wireMerge } from "./merge-panel.js";
import { ICON } from "./icons.js";

/* the cabin painting's own measures (458 x 256): where the climber stands (the middle of the rug, and the floor line
   under their feet) and its three lanterns (x, y, glow radius), so the climber and the lantern light sit on the
   painting at any size */
const CABIN = {
  w: 458,
  h: 256,
  foot: [150, 226],
  lamps: [
    [52, 64, 54],
    [343, 46, 44],
    [390, 96, 40]
  ]
};
// (a climber's frame, where in it the feet stand, and how big the climber is drawn: two of the painting's pixels to
// each of the sprite's, so they stand nearly as tall as the window, as in the owner's reference; at the painting's
// own scale they were "way too small for that cabin". A whole number, so the sprite's pixels stay square.)
const FRAME = 96,
  FEET = [42.5, 94],
  SIZE = 2,
  HEAD = CABIN.foot[1] - 84 * SIZE; // (the top of the tallest climber's head, in the painting's pixels)

function markSeen() {
  const seen = { ...(LS.get("wseen", null) || {}) };
  for (const it of inventory(profile()).items) seen[it.id] = 1;
  LS.set("wseen", seen);
}
const FRAMES = {};
const frameOf = (who, n) => {
  const k = who + "/" + n;
  if (!FRAMES[k]) {
    FRAMES[k] = new Image();
    FRAMES[k].src = asset(`assets/climbers/${who}/idle/${n}.png`);
  }
  return FRAMES[k];
};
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
      <img class="cb-bg" src="${asset("assets/wardrobe/cabin.png")}" alt="">
      ${CABIN.lamps.map(([x, y, r], i) => `<i class="cb-glow" style="left:${pc(x, CABIN.w)};top:${pc(y, CABIN.h)};width:${pc(2 * r, CABIN.w)};--i:${i}"></i>`).join("")}
      <canvas class="wd-fig" width="${FRAME}" height="${FRAME}" style="left:${pc(fx - FEET[0] * SIZE, CABIN.w)};top:${pc(fy - FEET[1] * SIZE, CABIN.h)};width:${pc(FRAME * SIZE, CABIN.w)}"></canvas>
      <div class="wd-prev" style="left:${pc(fx, CABIN.w)};top:${pc(fy + 3, CABIN.h)}"></div>
    </div><div class="cb-floor" style="background-image:url('${asset("assets/wardrobe/floor.png")}')"></div></div>
    <button class="cb-arr" data-step="-1" aria-label="${tt("Previous climber")}"></button>
    <button class="cb-arr nx" data-step="1" aria-label="${tt("Next climber")}"></button>
    <header class="cb-top">
      <div class="cb-sign"><img src="${asset("assets/wardrobe/sign.png")}" alt=""><h2>${tt("Wardrobe")}</h2></div>
      <div class="cb-prog"></div>
      <button class="xbtn cb-x" id="wdDone" aria-label="${tt("Done")}">${ICON.x}</button>
    </header>
    <div class="cb-who" role="tablist" aria-label="${tt("Climbers")}"></div>
    <section class="cb-board">
      <div class="cb-tabs" role="tablist"><button role="tab" data-tab="coll">${tt("Collection")}</button><button role="tab" data-tab="merge">${tt("Merge")}</button></div>
      <div class="wd-body"></div>
    </section>
    <section class="cb-info" aria-live="polite"></section>`;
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
  // (a climber picked from the portraits, or the next one along by the arrows on a phone)
  const pick = id => {
    if (!id || id === W.who) return;
    sfx("nav");
    W.who = id;
    W.try = null;
    const f = el.querySelector(".wd-fig");
    f.classList.remove("swap");
    void f.offsetWidth;
    f.classList.add("swap");
    fill();
  };
  el.querySelector(".cb-who").addEventListener("click", e => pick(e.target.closest("[data-who]")?.dataset.who));
  el.querySelectorAll(".cb-arr").forEach(
    b =>
      (b.onclick = () => {
        const ids = climbers().map(c => c.id),
          i = ids.indexOf(W.who);
        pick(ids[(i + +b.dataset.step + ids.length) % ids.length]);
      })
  );
  wireGrid(el);
  wireMerge(el);
  W.timer = setInterval(() => {
    W.fr = (W.fr + 1) % 4;
    paintFig();
  }, 260);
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
    tall = vw < 760 || vh > vw * 1.05;
  el.dataset.mode = tall ? "tall" : "wide";
  // (the piece's card in its compact form: on a phone, and on any short screen)
  el.toggleAttribute("data-compact", tall || vh < 560);
  let w, top, left;
  if (tall) {
    // (from above the climber's head to just under the rug, the rug a little left of the middle so the shelves show)
    const h = Math.round(Math.min(vh * 0.44, 400)),
      k = h / (246 - (HEAD - 16));
    w = CABIN.w * k;
    top = h - 246 * k;
    // (the room may sit inset in the window's frame: it is measured, and the climber stands in its middle)
    const rw = r.clientWidth || vw;
    left = Math.min(0, Math.max(rw - w, rw * 0.5 - CABIN.foot[0] * k));
    el.style.setProperty("--room", h + "px");
  } else {
    w = Math.max(vw, (vh * CABIN.w) / CABIN.h);
    const h = (w * CABIN.h) / CABIN.w;
    const k = w / CABIN.w;
    // (the floor line at four fifths of the height, unless that would cut off the climber's head: on a short screen
    // it sits lower, and the card stands under the board there)
    top = Math.min(0, Math.max(vh * 0.8 - (CABIN.foot[1] + 4) * k, 30 - HEAD * k));
    // (the climber a third of the way in, with the board on the right)
    left = Math.min(0, Math.max(vw - w, vw * 0.3 - (CABIN.foot[0] / CABIN.w) * w));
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
    img = frameOf(W.who, W.fr);
  if (!c || !img.complete || !img.naturalWidth) return;
  const f = dressFrame(img, sortWear(shownDefs())) || img;
  if (c.width !== img.naturalWidth) [c.width, c.height] = [img.naturalWidth, img.naturalHeight];
  const g = c.getContext("2d");
  g.clearRect(0, 0, c.width, c.height);
  g.drawImage(f, 0, 0);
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
// try a piece on, or stop trying it: only the picture changes
export function tryOn(d) {
  W.try = W.try === d ? null : d;
  sfx(W.try ? "pick" : "back");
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
    O = outfitsOf(p, inv),
    n = foundCount(inv),
    all = PRIZE_ITEMS.length;
  el.querySelectorAll("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === W.tab));
  el.dataset.tab = W.tab;
  el.querySelector(".cb-who").innerHTML = climbers()
    .map(c => {
      const k = (O[c.id] || []).length,
        me = c.id === myChar();
      return `<button role="tab" data-who="${c.id}" aria-selected="${c.id === W.who}" aria-label="${esc(c.name)}${me ? ", " + tt("Climbing") : ""}${k ? ", " + tt("{n} worn", { n: k }) : ""}"><img src="${asset(`assets/avatars/${c.id}.png`)}" alt=""><b>${esc(c.name)}</b>${me ? `<em aria-hidden="true"></em>` : ""}</button>`;
    })
    .join("");
  el.querySelector(".cb-prog").innerHTML =
    `${ICON.hanger}<b aria-hidden="true">${n} / ${all}</b><span class="sr">${tt("{n} of {all} found", { n, all })}</span>`;
  // (a piece being tried on, not worn: the cabin says so over the climber)
  const pv = el.querySelector(".wd-prev"),
    trying = W.tab === "coll" && W.try && fits(itemById(W.try), W.who) && !wearDefs(p, W.who).includes(W.try);
  pv.classList.toggle("keep", !!trying);
  if (trying) pv.textContent = tt("Trying on: {item}", { item: tt(itemById(W.try).name) });
  else if (!pv.classList.contains("go")) pv.textContent = "";
  const body = el.querySelector(".wd-body");
  if (W.tab === "merge") fillMerge(body, p, inv);
  else fillGrid(body, p, inv, O);
  el.querySelector(".cb-info").innerHTML = W.tab === "coll" ? infoHtml(p, inv, O) : "";
  el.classList.toggle("picked", W.tab === "coll" && !!W.sel);
  paintFig();
}

Object.assign(ACT, { fill, paintFig, putOn, takeOff, tryOn });
