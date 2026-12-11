// The wardrobe: the climbers on a stage, each in their own outfit, and the player's collection of summit prizes to
// dress them in (js/ui/wardrobe-grid.js), with a merge bench for spare pieces (js/ui/merge-panel.js). Each piece the
// player owns is one thing (js/rules/inventory.js): one climber at a time wears it, so putting it on one takes it off
// another, and a second copy can dress a second climber. What the climber being played wears goes to the team
// (js/ui/reward.js), so the partner sees it.
import { tt } from "../core/i18n.js";
import { $, S, asset, esc } from "../core/base.js";
import { LS } from "../core/store.js";
import { COMPANIONS, SHELVES, fits, itemById } from "../data/wardrobe.js";
import { fitWear } from "../rules/wardrobe.js";
import { adoptWear, equip, inventory, outfitsOf, unequip, wearDefs } from "../rules/inventory.js";
import { profile, profSave } from "../rules/profile.js";
import { dressFrame, sortWear } from "../scene/dress.js";
import { sfx } from "../audio/sfx.js";
import { gsClose, gsOpen } from "./climber-select.js";
import { ACT, W, climbers, icon, nameOfChar } from "./wardrobe-state.js";
import { myChar } from "./profile-panel.js";
import { wardrobeCheck } from "./reward.js";
import { fillGrid, wireGrid } from "./wardrobe-grid.js";
import { fillMerge, wireMerge } from "./merge-panel.js";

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

export function openWardrobe(tab) {
  let el = $("#wardrobe");
  if (el && !el.dataset.closing) return;
  el?.remove();
  // (a profile from before each climber had an outfit: what was worn becomes the played climber's)
  const p = profile(),
    q = adoptWear(p, myChar());
  if (q !== p) profSave(q);
  Object.assign(W, { who: myChar(), tab: tab === "merge" ? "merge" : "coll", sel: null, msel: [] });
  el = document.createElement("div");
  el.id = "wardrobe";
  el.className = "gscreen wardrobe";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", tt("Wardrobe"));
  el.innerHTML = `<div class="gs-sky" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <div class="wd-wrap">
      <header class="wd-top"><div class="gs-eyebrow">${tt("Wardrobe")}</div>
        <div class="wd-tabs" role="tablist"><button role="tab" data-tab="coll">${tt("Collection")}</button><button role="tab" data-tab="merge">${tt("Merge")}</button></div>
        <button class="wd-x" id="wdDone" aria-label="${tt("Done")}">✕</button></header>
      <section class="wd-stage">
        <div class="wd-who" role="tablist" aria-label="${tt("Climbers")}"></div>
        <div class="wd-hero"><div class="cs-glow" aria-hidden="true"></div><div class="cs-ped" aria-hidden="true"></div><canvas class="wd-fig"></canvas><div class="wd-prev" aria-live="polite"></div></div>
        <div class="wd-name"></div>
        <div class="wd-slots" aria-label="${tt("Worn")}"></div>
      </section>
      <section class="wd-body"></section>
    </div>`;
  gsOpen(el);
  const close = () => {
    sfx("confirm");
    clearInterval(W.timer);
    W.timer = 0;
    markSeen();
    gsClose(el, () => el.remove());
  };
  el.querySelector("#wdDone").onclick = close;
  el.onkeydown = e => {
    if (e.key === "Escape") close();
  };
  el.querySelector(".wd-tabs").addEventListener("click", e => {
    const b = e.target.closest("[data-tab]");
    if (!b || b.dataset.tab === W.tab) return;
    sfx("page");
    W.tab = b.dataset.tab;
    W.sel = null;
    W.msel = [];
    fill();
  });
  el.querySelector(".wd-who").addEventListener("click", e => {
    const b = e.target.closest("[data-who]");
    if (!b || b.dataset.who === W.who) return;
    sfx("nav");
    W.who = b.dataset.who;
    W.sel = null;
    const h = el.querySelector(".wd-hero");
    h.classList.remove("swap");
    void h.offsetWidth;
    h.classList.add("swap");
    fill();
  });
  // (a piece worn: tapping its slot takes it off)
  el.querySelector(".wd-slots").addEventListener("click", e => {
    const b = e.target.closest("[data-piece]");
    if (b) takeOff(b.dataset.piece);
  });
  wireGrid(el);
  wireMerge(el);
  W.timer = setInterval(() => {
    W.fr = (W.fr + 1) % 4;
    paintFig();
  }, 260);
  fill();
  setTimeout(() => el.querySelector("#wdDone")?.focus({ preventScroll: true }), 60);
}

// what the climber being dressed shows: their outfit, and the item picked on top of it (in place of what it replaces)
export function shownDefs() {
  const p = profile(),
    defs = wearDefs(p, W.who);
  if (!W.sel || W.tab !== "coll" || defs.includes(W.sel) || !fits(itemById(W.sel), W.who)) return defs;
  return fitWear([...defs, W.sel], [...defs, W.sel]);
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
  W.sel = null;
  fill();
  flash(r.from ? tt("Taken from {name}", { name: nameOfChar(r.from) }) : tt("Wearing it"));
}
export function takeOff(id) {
  save(unequip(profile(), W.who, id));
  sfx("back");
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
  el.querySelector(".wd-who").innerHTML = climbers()
    .map(c => {
      const n = (O[c.id] || []).length;
      return `<button role="tab" data-who="${c.id}" aria-selected="${c.id === W.who}"><img src="${asset(`assets/avatars/${c.id}.png`)}" alt=""><b>${esc(c.name)}</b>${c.id === myChar() ? `<em>${tt("Climbing")}</em>` : n ? `<i>${n}</i>` : ""}</button>`;
    })
    .join("");
  const worn = (O[W.who] || []).map(id => inv.get(id));
  el.querySelector(".wd-name").innerHTML =
    `<b>${esc(nameOfChar(W.who))}</b><span>${worn.length ? tt("{n} worn", { n: worn.length }) : tt("Nothing worn yet")}</span>`;
  el.querySelector(".wd-slots").innerHTML = SHELVES.filter(sh => sh.slot !== "pet" || COMPANIONS[W.who])
    .map(sh => {
      const it = worn.find(x => {
        const d = itemById(x.d);
        return d.slot === sh.slot || d.also === sh.slot;
      });
      return it
        ? `<button class="wd-slot on" data-piece="${it.id}" title="${esc(tt(itemById(it.d).name))}" aria-label="${esc(tt("Take off {item}", { item: tt(itemById(it.d).name) }))}"><img src="${icon(it.d)}" alt=""><span>${tt(sh.name)}</span></button>`
        : `<div class="wd-slot"><i></i><span>${tt(sh.name)}</span></div>`;
    })
    .join("");
  // (a piece picked and not worn yet is only tried on: the stage says so)
  const pv = el.querySelector(".wd-prev"),
    trying = W.tab === "coll" && W.sel && fits(itemById(W.sel), W.who) && !worn.some(x => x.d === W.sel);
  pv.classList.toggle("keep", !!trying);
  if (trying) pv.textContent = tt("Trying on: {item}", { item: tt(itemById(W.sel).name) });
  else if (!pv.classList.contains("go")) pv.textContent = "";
  const body = el.querySelector(".wd-body");
  if (W.tab === "merge") fillMerge(body, p, inv);
  else fillGrid(body, p, inv, O);
  paintFig();
}

Object.assign(ACT, { fill, paintFig, putOn, takeOff });
