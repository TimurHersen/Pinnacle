// The Cozy Basecamp's equipment board (js/ui/wardrobe-panel.js) and the card of the piece picked.
// The board: the shelves as drawn marks (all, hats, face, tops, backs, waist, shoes, companion), then every piece
// there is to win: the ones found first, rarest first, each on a tile with its rarity as the colour of its foot, a
// count when there are copies, a tick when the climber wears it and a red corner when it's new; the ones still to win
// as shadows with a padlock. A stable order, so a tile never jumps when it's put on.
// The card (infoHtml): the piece picked, its name, its line (ITEMS desc), its rarity, where its copies are, and TRY ON
// (shown on the climber only) and EQUIP (put on; TAKE OFF if this climber wears it, TAKE FROM if another does). With
// nothing picked: the climber being dressed, what they wear (tap to take off) and a hint.
import { tt } from "../core/i18n.js";
import { esc } from "../core/base.js";
import { PRIZE_ITEMS, RARITIES, SHELVES, fits, itemById } from "../data/wardrobe.js";
import { wornBy } from "../rules/inventory.js";
import { sfx } from "../audio/sfx.js";
import { ICON } from "./icons.js";
import { RARITY_NAME } from "./reward-card.js";
import { ACT, W, foundCount, icon, nameOfChar, unseen } from "./wardrobe-state.js";

const shelfOf = it => (it.also && it.slot === "top" ? "top" : it.slot);
// (each shelf's mark: js/ui/icons.js)
const MARK = {
  all: "hanger",
  head: "catHat",
  face: "catFace",
  top: "catTop",
  back: "catBack",
  waist: "catWaist",
  shoes: "catShoes",
  pet: "catPet"
};

export function fillGrid(body, p, inv, O) {
  const worn = wornBy(O),
    has = it => inv.byDef[it.id] || [],
    R = it => RARITIES.indexOf(it.rarity),
    list = PRIZE_ITEMS.filter(it => W.shelf === "all" || shelfOf(it) === W.shelf).sort(
      (a, b) => (has(b).length > 0) - (has(a).length > 0) || R(b) - R(a) || tt(a.name).localeCompare(tt(b.name))
    ),
    shelf = (k, nm) => {
      const its = PRIZE_ITEMS.filter(it => k === "all" || shelfOf(it) === k),
        got = its.filter(it => has(it).length).length;
      return its.length
        ? `<button role="tab" data-shelf="${k}" aria-selected="${W.shelf === k}" title="${esc(tt(nm))}" aria-label="${esc(tt(nm))}, ${tt("{n} of {all} found", { n: got, all: its.length })}">${ICON[MARK[k]]}${k === "all" ? `<b>${tt("All")}</b>` : ""}</button>`
        : "";
    };
  body.innerHTML = `<div class="cb-cats" role="tablist">${[["all", "All"], ...SHELVES.map(s => [s.slot, s.name])].map(([k, nm]) => shelf(k, nm)).join("")}</div>
    <div class="wd-grid" role="list">${
      list.length
        ? list
            .map(it =>
              tile(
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
function tile(it, copies, worn, fresh) {
  const got = copies.length > 0,
    mine = copies.some(x => worn[x.id] === W.who),
    others = [...new Set(copies.map(x => worn[x.id]).filter(c => c && c !== W.who))],
    // (a piece still to win says where it comes from: a summit, or for Ash's pieces, a summit climbed as Ember)
    label = got ? tt(it.name) : it.pet ? tt("Climb as Ember to win it") : tt("Win it at a summit");
  return `<button class="wd-item r-${it.rarity}${got ? "" : " locked"}${mine ? " on" : ""}${W.sel === it.id ? " sel" : ""}${W.try === it.id ? " try" : ""}" role="listitem" data-id="${it.id}" title="${esc(label)}" aria-label="${esc(label)}, ${got ? "" : tt("Locked") + ", "}${tt(RARITY_NAME[it.rarity])}${copies.length > 1 ? ", " + tt("{n} copies", { n: copies.length }) : ""}${mine ? ", " + tt("Worn") : others.length ? ", " + tt("on {name}", { name: others.map(nameOfChar).join(", ") }) : ""}${fresh ? ", " + tt("New") : ""}">
    <img src="${icon(it.id)}" alt="">${copies.length > 1 ? `<i class="n">×${copies.length}</i>` : ""}${fresh && !mine ? `<i class="new" aria-hidden="true"></i>` : ""}${mine ? `<i class="tick" aria-hidden="true">✓</i>` : ""}${got ? "" : `<i class="lock" aria-hidden="true">${ICON.lock}</i>`}</button>`;
}

/* the card: the piece picked and what can be done with it, or, with nothing picked, the climber being dressed */
export function infoHtml(p, inv, O) {
  const worn = wornBy(O),
    it = W.sel && itemById(W.sel),
    copies = (it && inv.byDef[it.id]) || [];
  // (a piece still to win, picked: its shadow, and where it is won; nothing to try on or equip)
  if (it && !copies.length)
    return `<div class="cb-card locked r-${it.rarity}"><span class="cb-pic"><img src="${icon(it.id)}" alt=""><i class="lock" aria-hidden="true">${ICON.lock}</i></span>
    <div class="cb-txt"><h3>${tt("Locked")}</h3><p>${it.pet ? tt("Climb as Ember to win it") : tt("Win it at a summit")}</p>
      <div class="cb-tags"><span class="cb-rar">◆ ${tt(RARITY_NAME[it.rarity])}</span><span>${tt(SHELVES.find(s => s.slot === shelfOf(it)).name)}</span></div></div>
    <button class="xbtn cb-cl" data-cancel aria-label="${tt("Cancel")}">${ICON.x}</button></div>`;
  if (!it || !copies.length) {
    const mine = (O[W.who] || []).map(id => inv.get(id)).filter(Boolean);
    return `<div class="cb-card idle"><div class="cb-txt"><h3 lang="en">${esc(nameOfChar(W.who))}</h3>
      <p>${mine.length ? tt("{n} worn", { n: mine.length }) + " · " + tt("Tap a piece to take it off.") : foundCount(inv) ? tt("Pick a piece to try it on.") : tt("Every summit brings a prize. Climb one to win your first piece.")}</p></div>
      <div class="cb-coll"><span>${tt("Collection progress")}</span><i class="cb-collbar"><u style="width:${Math.round((100 * foundCount(inv)) / PRIZE_ITEMS.length)}%"></u></i><b>${Math.round((100 * foundCount(inv)) / PRIZE_ITEMS.length)}%</b></div>
      <div class="cb-worn">${mine.map(x => `<button class="cb-chip" data-off="${x.id}" title="${esc(tt(itemById(x.d).name))}" aria-label="${esc(tt("Take off {item}", { item: tt(itemById(x.d).name) }))}"><img src="${icon(x.d)}" alt=""><i aria-hidden="true">✕</i></button>`).join("")}</div></div>`;
  }
  // (which copy the buttons use: the one this climber wears, else one in the bag, else one another climber wears)
  const ok = fits(it, W.who),
    who = c => esc(it.pet ? tt("Ash") : nameOfChar(c)),
    on = copies.find(x => worn[x.id] === W.who),
    free = copies.find(x => !worn[x.id]),
    held = copies.find(x => worn[x.id] && worn[x.id] !== W.who),
    where = [...new Set(copies.map(x => (worn[x.id] ? tt("on {name}", { name: who(worn[x.id]) }) : tt("In the bag"))))],
    status = (copies.length > 1 ? tt("{n} copies", { n: copies.length }) + ": " : "") + where.join(", ");
  const equipBtn = on
    ? `<button class="cb-btn off" data-off="${on.id}">${tt("Take off")}</button>`
    : free
      ? `<button class="cb-btn eq" data-on="${free.id}">${ICON.hanger}${tt("Equip")}</button>`
      : `<button class="cb-btn eq" data-on="${held.id}">${tt("Take from {name}", { name: who(worn[held.id]) })}</button>`;
  const actions = ok
    ? `<div class="cb-acts">${on ? "" : `<button class="cb-btn try${W.try === it.id ? " on" : ""}" data-try="${it.id}" aria-pressed="${W.try === it.id}">${ICON.hanger}${W.try === it.id ? tt("Trying on") : tt("Try on")}</button>`}${equipBtn}</div>`
    : `<p class="cb-note">${tt("This is for Ash, Ember's cat. Pick Ember above to put it on her.")}</p>`;
  return `<div class="cb-card r-${it.rarity}"><span class="cb-pic"><img src="${icon(it.id)}" alt=""></span>
    <div class="cb-txt"><h3>${esc(tt(it.name))}</h3>${it.desc ? `<p>${esc(tt(it.desc))}</p>` : ""}
      <div class="cb-tags"><span class="cb-rar">◆ ${tt(RARITY_NAME[it.rarity])}</span><span>${tt(SHELVES.find(s => s.slot === shelfOf(it)).name)}</span><span>${status}</span></div></div>
    <button class="xbtn cb-cl" data-cancel aria-label="${tt("Cancel")}">${ICON.x}</button>
    ${actions}</div>`;
}

export function wireGrid(el) {
  el.addEventListener("click", e => {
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
    if ((b = q("[data-try]"))) return ACT.tryOn(b.dataset.try);
    if (q("[data-cancel]")) {
      sfx("back");
      W.sel = W.try = null;
      return ACT.fill();
    }
    if ((b = q(".wd-grid .wd-item"))) {
      sfx(b.classList.contains("locked") ? "nav" : "pick");
      W.sel = W.sel === b.dataset.id ? null : b.dataset.id;
      // (another piece picked: what was being tried on comes off)
      if (W.try && W.try !== W.sel) W.try = null;
      ACT.fill();
    }
  });
}
