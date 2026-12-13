// The wardrobe's collection (js/ui/wardrobe-panel.js): every piece there is to win, on shelves by where it's worn.
// One row of shelves (wrapping, so none hides off the edge) is the only control: the pieces found come first,
// rarest first, then the ones still to win as pale shapes saying where they come from. A tile shows the piece, its
// name and nothing else it doesn't need: its rarity is the colour of its edge, a count only when there are copies, a
// tick when the climber wears it, a red corner when it's new. Picking one tries it on the climber, and the fitting
// card beside the climber (fitHtml) puts it on, takes it off, or takes it from the climber who wears it, per copy.
// (Redone in the owner's design audit, 2026-12-13: the three rows of filters and the sort went, the card moved from
// under the long list to beside the climber, so what a piece looks like on you shows as you pick it.)
import { tt } from "../core/i18n.js";
import { esc } from "../core/base.js";
import { PRIZE_ITEMS, RARITIES, SHELVES, fits, itemById } from "../data/wardrobe.js";
import { wornBy } from "../rules/inventory.js";
import { sfx } from "../audio/sfx.js";
import { ICON } from "./icons.js";
import { RARITY_NAME } from "./reward-card.js";
import { ACT, W, foundCount, icon, nameOfChar, unseen } from "./wardrobe-state.js";

const shelfOf = it => (it.also && it.slot === "top" ? "top" : it.slot);

export function fillGrid(body, p, inv, O) {
  const worn = wornBy(O),
    n = foundCount(inv),
    all = PRIZE_ITEMS.length,
    has = it => inv.byDef[it.id] || [],
    R = it => RARITIES.indexOf(it.rarity),
    // (a stable order, so a tile never jumps when it's put on: found first, rarest first, then by name)
    list = PRIZE_ITEMS.filter(it => W.shelf === "all" || shelfOf(it) === W.shelf).sort(
      (a, b) => (has(b).length > 0) - (has(a).length > 0) || R(b) - R(a) || tt(a.name).localeCompare(tt(b.name))
    ),
    shelf = (k, nm) => {
      const its = PRIZE_ITEMS.filter(it => k === "all" || shelfOf(it) === k),
        got = its.filter(it => has(it).length).length;
      return its.length
        ? `<button role="tab" data-shelf="${k}" aria-selected="${W.shelf === k}" aria-label="${esc(tt(nm))}, ${tt("{n} of {all} found", { n: got, all: its.length })}">${tt(nm)}</button>`
        : "";
    };
  body.innerHTML = `<div class="wd-prog"><b>${tt("{n} of {all} found", { n, all })}</b><i style="--k:${n / all}"></i></div>
    <div class="wd-shelves" role="tablist">${[["all", "All"], ...SHELVES.map(s => [s.slot, s.name])].map(([k, nm]) => shelf(k, nm)).join("")}</div>
    <div class="wd-grid" role="list">${
      list.length
        ? list
            .map(it =>
              card(
                it,
                has(it),
                worn,
                has(it).some(x => unseen(x.id))
              )
            )
            .join("")
        : `<p class="wd-empty">${tt("Nothing here yet.")}</p>`
    }</div>`;
}
function card(it, copies, worn, fresh) {
  const got = copies.length > 0,
    mine = copies.some(x => worn[x.id] === W.who),
    others = [...new Set(copies.map(x => worn[x.id]).filter(c => c && c !== W.who))],
    // (a piece still to win says where it comes from: a summit, or for Ash's pieces, a summit climbed as Ember)
    label = got ? tt(it.name) : it.pet ? tt("Climb as Ember to win it") : tt("Win it at a summit");
  return `<button class="wd-item r-${it.rarity}${got ? "" : " locked"}${mine ? " on" : ""}${W.sel === it.id ? " sel" : ""}" role="listitem" data-id="${it.id}" ${got ? "" : "disabled"} aria-label="${esc(label)}, ${tt(RARITY_NAME[it.rarity])}${copies.length > 1 ? ", " + tt("{n} copies", { n: copies.length }) : ""}${mine ? ", " + tt("Worn") : ""}${fresh ? ", " + tt("New") : ""}">
    <span class="wd-pic"><img src="${icon(it.id)}" alt=""></span>${copies.length > 1 ? `<i class="n">×${copies.length}</i>` : ""}${fresh && !mine ? `<i class="new" aria-hidden="true"></i>` : ""}${mine ? `<i class="tick" aria-hidden="true">✓</i>` : ""}
    <span class="wd-nm">${got ? esc(tt(it.name)) : it.pet ? tt("Climb as Ember") : tt("Win at a summit")}</span>
    ${others.length ? `<em>${it.pet ? tt("Ash") : others.map(c => esc(nameOfChar(c))).join(", ")}</em>` : ""}</button>`;
}

/* the fitting card beside the climber: the piece picked, what it is, and what to do with it. One copy: one button.
   More than one: a line per copy, each with its own button (who wears it, or "In the bag"). Nothing picked: a hint. */
export function fitHtml(p, inv, O) {
  const worn = wornBy(O),
    it = W.sel && itemById(W.sel),
    copies = (it && inv.byDef[it.id]) || [];
  if (!it || !copies.length)
    return `<p class="wd-hint">${foundCount(inv) ? tt("Pick a piece to try it on.") : tt("Every summit brings a prize. Climb one to win your first piece.")}</p>`;
  // (a companion's piece is worn by the companion: "on Ash", and only a climber who has her can put it on)
  const ok = fits(it, W.who),
    who = c => esc(it.pet ? tt("Ash") : nameOfChar(c)),
    where = x => (x.src === "merge" ? tt("From a merge") : tt("Won at a summit")),
    act = x => {
      const w = worn[x.id];
      if (!ok) return "";
      if (w === W.who) return `<button class="btn" data-off="${x.id}">${tt("Take off")}</button>`;
      if (w) return `<button class="btn" data-on="${x.id}">${tt("Take from {name}", { name: who(w) })}</button>`;
      return `<button class="btn rope" data-on="${x.id}">${tt("Wear it")}</button>`;
    },
    held = copies.filter(x => worn[x.id] && worn[x.id] !== W.who).length,
    free = copies.filter(x => !worn[x.id]).length;
  const note = !ok
    ? `<p class="wd-note">${tt("This is for Ash, Ember's cat. Pick Ember above to put it on her.")}</p>`
    : copies.some(x => worn[x.id] === W.who) || free || !held
      ? ""
      : `<p class="wd-note">${copies.length === 1 ? tt("You have one, and another climber wears it: wearing it here takes it from them.") : tt("Every copy is worn by another climber: wearing one here takes it from them.")}</p>`;
  const one = copies.length === 1,
    status = x => (worn[x.id] ? tt("on {name}", { name: who(worn[x.id]) }) : tt("In the bag"));
  return `<div class="wd-card r-${it.rarity}"><span class="wd-pic"><img src="${icon(it.id)}" alt=""></span>
      <div><h3>${esc(tt(it.name))}</h3><p><em>${tt(RARITY_NAME[it.rarity])}</em> · ${tt(SHELVES.find(s => s.slot === shelfOf(it)).name)}${it.also ? " · " + tt("Takes the hat's place too") : ""}</p>
      ${one ? `<p class="wd-src">${where(copies[0])} · ${status(copies[0])}</p>` : ""}</div>
      <button class="xbtn" data-cancel aria-label="${tt("Cancel")}">${ICON.x}</button></div>${note}
    ${one ? `<div class="wd-act">${act(copies[0])}</div>` : `<ul class="wd-copies">${copies.map((x, i) => `<li><b>${tt("Copy {n}", { n: i + 1 })}</b><span>${where(x)} · ${status(x)}</span>${act(x)}</li>`).join("")}</ul>`}`;
}

export function wireGrid(el) {
  el.querySelector(".wd-wrap").addEventListener("click", e => {
    if (W.tab !== "coll") return;
    const q = s => e.target.closest(s);
    let b;
    if ((b = q("[data-shelf]"))) {
      sfx("nav");
      W.shelf = b.dataset.shelf;
      return ACT.fill();
    }
    if ((b = q("[data-on]"))) return ACT.putOn(b.dataset.on);
    if ((b = q("[data-off]"))) return ACT.takeOff(b.dataset.off);
    if (q("[data-cancel]")) {
      sfx("back");
      W.sel = null;
      return ACT.fill();
    }
    if ((b = q(".wd-item")) && !b.disabled && !b.closest(".mg-spares")) {
      sfx("pick");
      W.sel = W.sel === b.dataset.id ? null : b.dataset.id;
      ACT.fill();
    }
  });
}
