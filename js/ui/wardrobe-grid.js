// The wardrobe's collection (js/ui/wardrobe-panel.js): every piece there is to win, on shelves by where it's worn,
// the ones found in colour with how many copies, who wears them and what's new, the rest as dark shapes. Picking one
// shows it on the climber; its card then lists each copy owned and puts it on, takes it off, or takes it from the
// climber who wears it.
import { tt } from "../core/i18n.js";
import { esc } from "../core/base.js";
import { PRIZE_ITEMS, RARITIES, RARITY_COLOR, SHELVES, fits, itemById } from "../data/wardrobe.js";
import { wornBy } from "../rules/inventory.js";
import { sfx } from "../audio/sfx.js";
import { RARITY_NAME } from "./reward-card.js";
import { ACT, W, foundCount, icon, nameOfChar, unseen } from "./wardrobe-state.js";

const FILTERS = [
  ["all", "All"],
  ["owned", "Found"],
  ["new", "New"],
  ["worn", "Worn"],
  ["dupes", "Copies"]
];
const SORTS = [
  ["rarity", "Rarity"],
  ["new", "Newest"],
  ["name", "Name"],
  ["copies", "Copies"]
];
const shelfOf = it => (it.also && it.slot === "top" ? "top" : it.slot);

export function fillGrid(body, p, inv, O) {
  const worn = wornBy(O),
    n = foundCount(inv),
    all = PRIZE_ITEMS.length;
  let list = PRIZE_ITEMS.filter(it => W.shelf === "all" || shelfOf(it) === W.shelf);
  const has = it => inv.byDef[it.id] || [],
    isNew = it => has(it).some(x => unseen(x.id));
  if (W.filter === "owned") list = list.filter(it => has(it).length);
  if (W.filter === "new") list = list.filter(isNew);
  if (W.filter === "worn") list = list.filter(it => has(it).some(x => worn[x.id]));
  if (W.filter === "dupes") list = list.filter(it => has(it).length > 1);
  const R = it => RARITIES.indexOf(it.rarity),
    latest = it => Math.max(0, ...has(it).map(x => x.at || (x.src === "summit" ? 1 : 0))),
    cmp = {
      rarity: (a, b) => R(b) - R(a) || tt(a.name).localeCompare(tt(b.name)),
      name: (a, b) => tt(a.name).localeCompare(tt(b.name)),
      new: (a, b) => isNew(b) - isNew(a) || latest(b) - latest(a) || R(b) - R(a),
      copies: (a, b) => has(b).length - has(a).length || R(b) - R(a)
    }[W.sort];
  list = [...list].sort((a, b) => (has(b).length > 0) - (has(a).length > 0) || cmp(a, b));
  body.innerHTML = `<div class="wd-prog"><b>${tt("{n} of {all} found", { n, all })}</b><i style="--k:${n / all}"></i></div>
    <div class="wd-shelves" role="tablist">${[["all", "All"], ...SHELVES.map(s => [s.slot, s.name])]
      .map(([k, nm]) => `<button role="tab" data-shelf="${k}" aria-selected="${W.shelf === k}">${tt(nm)}</button>`)
      .join("")}</div>
    <div class="wd-tools"><div class="wd-filters">${FILTERS.map(([k, nm]) => `<button data-filter="${k}" aria-pressed="${W.filter === k}">${tt(nm)}</button>`).join("")}</div>
      <label class="wd-sort">${tt("Sort")}<select id="wdSort">${SORTS.map(([k, nm]) => `<option value="${k}"${W.sort === k ? " selected" : ""}>${tt(nm)}</option>`).join("")}</select></label></div>
    <div class="wd-grid" role="list">${list.length ? list.map(it => card(it, has(it), worn, isNew(it))).join("") : `<p class="wd-empty">${tt("Nothing here yet.")}</p>`}</div>
    <div class="wd-detail" aria-live="polite">${W.sel ? detail(itemById(W.sel), has(itemById(W.sel)), worn) : `<p class="wd-hint">${n ? tt("Pick a piece to try it on.") : tt("Every summit brings a prize. Climb one to win your first piece.")}</p>`}</div>`;
}
function card(it, copies, worn, fresh) {
  const got = copies.length > 0,
    mine = copies.some(x => worn[x.id] === W.who),
    others = [...new Set(copies.map(x => worn[x.id]).filter(c => c && c !== W.who))],
    // (a piece for Ash only comes from summits climbed as Ember: the card says so until it's found)
    label = got ? tt(it.name) : it.pet ? tt("Climb as Ember to win it") : tt("Not found yet");
  return `<button class="wd-item${got ? "" : " locked"}${mine ? " on" : ""}${W.sel === it.id ? " sel" : ""}" role="listitem" data-id="${it.id}" style="--rc:${RARITY_COLOR[it.rarity]}" ${got ? "" : "disabled"} aria-label="${esc(label)}, ${tt(RARITY_NAME[it.rarity])}${copies.length > 1 ? ", " + tt("{n} copies", { n: copies.length }) : ""}${mine ? ", " + tt("Worn") : ""}">
    <img src="${icon(it.id)}" alt="">${copies.length > 1 ? `<i class="n">×${copies.length}</i>` : ""}${fresh ? `<i class="new">${tt("New")}</i>` : ""}
    <span>${got ? esc(tt(it.name)) : it.pet ? tt("Ash's: climb as Ember") : "?"}</span><small>${tt(RARITY_NAME[it.rarity])}</small>
    ${others.length ? `<em>${it.pet ? tt("Ash") : others.map(c => esc(nameOfChar(c))).join(", ")}</em>` : ""}</button>`;
}
// the card of the item picked: what it is, and each copy owned with what it can do
function detail(it, copies, worn) {
  // (a companion's piece is worn by the companion: "on Ash", and only a climber who has her can put it on)
  const ok = fits(it, W.who),
    who = c => esc(it.pet ? tt("Ash") : nameOfChar(c)),
    where = x => (x.src === "merge" ? tt("From a merge") : tt("Won at a summit")),
    rows = copies.map((x, i) => {
      const w = worn[x.id],
        act = !ok
          ? ""
          : w === W.who
            ? `<button class="btn" data-off="${x.id}">${tt("Take off")}</button>`
            : w
              ? `<button class="btn" data-on="${x.id}">${tt("Take from {name}", { name: who(w) })}</button>`
              : `<button class="btn rope" data-on="${x.id}">${tt("Wear it")}</button>`;
      return `<li><b>${tt("Copy {n}", { n: i + 1 })}</b><span>${where(x)} · ${w ? tt("on {name}", { name: who(w) }) : tt("In the bag")}</span>${act}</li>`;
    }),
    free = copies.filter(x => !worn[x.id]).length,
    held = copies.filter(x => worn[x.id] && worn[x.id] !== W.who).length;
  const note = !ok
    ? `<p class="wd-note">${tt("This is for Ash, Ember's cat. Pick Ember above to put it on her.")}</p>`
    : copies.some(x => worn[x.id] === W.who) || free
      ? ""
      : held
        ? `<p class="wd-note">${copies.length === 1 ? tt("You have one, and another climber wears it: wearing it here takes it from them.") : tt("Every copy is worn by another climber: wearing one here takes it from them.")}</p>`
        : "";
  return `<div class="wd-card" style="--rc:${RARITY_COLOR[it.rarity]}"><img src="${icon(it.id)}" alt="">
    <div><h3>${esc(tt(it.name))}</h3><p><em>${tt(RARITY_NAME[it.rarity])}</em> · ${tt(SHELVES.find(s => s.slot === shelfOf(it)).name)}${it.also ? " · " + tt("Takes the hat's place too") : ""}</p></div>
    <button class="wd-close" data-cancel aria-label="${tt("Cancel")}">✕</button></div>${note}<ul class="wd-copies">${rows.join("")}</ul>`;
}

export function wireGrid(el) {
  el.querySelector(".wd-body").addEventListener("click", e => {
    if (W.tab !== "coll") return;
    const q = s => e.target.closest(s);
    let b;
    if ((b = q("[data-shelf]"))) {
      sfx("nav");
      W.shelf = b.dataset.shelf;
      return ACT.fill();
    }
    if ((b = q("[data-filter]"))) {
      sfx("nav");
      W.filter = b.dataset.filter;
      return ACT.fill();
    }
    if ((b = q("[data-on]"))) return ACT.putOn(b.dataset.on);
    if ((b = q("[data-off]"))) return ACT.takeOff(b.dataset.off);
    if (q("[data-cancel]")) {
      sfx("back");
      W.sel = null;
      return ACT.fill();
    }
    if ((b = q(".wd-item")) && !b.disabled) {
      sfx("pick");
      W.sel = W.sel === b.dataset.id ? null : b.dataset.id;
      ACT.fill();
      ACT.paintFig();
      if (W.sel) el.querySelector(".wd-detail")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  });
  el.querySelector(".wd-body").addEventListener("change", e => {
    if (e.target.id === "wdSort") {
      W.sort = e.target.value;
      ACT.fill();
    }
  });
}
