// The Cozy Basecamp's equipment board (js/ui/wardrobe-panel.js), as the owner's reference picture draws it
// (docs/redesign/references/00, 2026-12-17): every piece there is to win on cream tiles four to a row, the ones found
// first, rarest first, each with a count when there are copies, a tick when the climber wears it and a red corner when
// it's new; the ones still to win as an empty tile with a faint mountain (tap one to learn where it is won), and the
// last row filled with empty tiles. A stable order, so a tile never jumps when it's put on. Picking a piece shows it on
// the climber at once (it is tried on, nothing changes until EQUIP).
// The card (infoHtml): the piece picked, its name and its line (ITEMS desc); with nothing picked, the climber being
// dressed and a hint. The big button (actHtml): EQUIP (put on; TAKE OFF if this climber wears it, TAKE FROM if another
// does), dimmed when there is nothing to put on.
import { tt } from "../core/i18n.js";
import { esc } from "../core/base.js";
import { PRIZE_ITEMS, RARITIES, fits, itemById } from "../data/wardrobe.js";
import { wornBy } from "../rules/inventory.js";
import { sfx } from "../audio/sfx.js";
import { ICON } from "./icons.js";
import { RARITY_NAME } from "./reward-card.js";
import { ACT, W, foundCount, icon, nameOfChar, unseen } from "./wardrobe-state.js";

export function fillGrid(body, p, inv, O) {
  const worn = wornBy(O),
    has = it => inv.byDef[it.id] || [],
    R = it => RARITIES.indexOf(it.rarity),
    list = [...PRIZE_ITEMS].sort(
      (a, b) => (has(b).length > 0) - (has(a).length > 0) || R(b) - R(a) || tt(a.name).localeCompare(tt(b.name))
    ),
    // (the last row filled out with empty tiles, as on the reference)
    pad = (4 - (list.length % 4)) % 4;
  body.innerHTML = `<div class="wd-grid" role="list">${list
    .map(it =>
      tile(
        it,
        has(it),
        worn,
        has(it).some(x => unseen(x.id))
      )
    )
    .join("")}${`<i class="wd-item empty" aria-hidden="true"></i>`.repeat(pad)}</div>`;
}
function tile(it, copies, worn, fresh) {
  const got = copies.length > 0,
    mine = copies.some(x => worn[x.id] === W.who),
    others = [...new Set(copies.map(x => worn[x.id]).filter(c => c && c !== W.who))],
    // (a piece still to win says where it comes from: a summit, or for Ash's pieces, a summit climbed as Ember)
    label = got ? tt(it.name) : it.pet ? tt("Climb as Ember to win it") : tt("Win it at a summit");
  return `<button class="wd-item r-${it.rarity}${got ? "" : " locked"}${mine ? " on" : ""}${W.sel === it.id ? " sel" : ""}${W.try === it.id ? " try" : ""}" role="listitem" data-id="${it.id}" title="${esc(label)}" aria-label="${esc(label)}, ${got ? "" : tt("Locked") + ", "}${tt(RARITY_NAME[it.rarity])}${copies.length > 1 ? ", " + tt("{n} copies", { n: copies.length }) : ""}${mine ? ", " + tt("Worn") : others.length ? ", " + tt("on {name}", { name: others.map(nameOfChar).join(", ") }) : ""}${fresh ? ", " + tt("New") : ""}">
    ${got ? `<img src="${icon(it.id)}" alt="">` : ""}${copies.length > 1 ? `<i class="n">×${copies.length}</i>` : ""}${fresh && !mine ? `<i class="new" aria-hidden="true"></i>` : ""}${mine ? `<i class="tick" aria-hidden="true">✓</i>` : ""}</button>`;
}

/* the card: the piece picked and what can be done with it, or, with nothing picked, the climber being dressed */
export function infoHtml(p, inv) {
  const it = W.sel && itemById(W.sel),
    copies = (it && inv.byDef[it.id]) || [];
  // (a piece still to win, picked: where it is won)
  if (it && !copies.length)
    return `<div class="cb-card locked"><span class="cb-pic">${ICON.lock}</span>
    <div class="cb-txt"><h3>${tt("Locked")}</h3><p>${it.pet ? tt("Climb as Ember to win it") : tt("Win it at a summit")}</p></div></div>`;
  if (!it) {
    return `<div class="cb-card idle"><span class="cb-pic">${ICON.hanger}</span><div class="cb-txt"><h3 lang="en">${esc(nameOfChar(W.who))}</h3>
      <p>${foundCount(inv) ? tt("Pick a piece to try it on.") : tt("Every summit brings a prize. Climb one to win your first piece.")}</p></div></div>`;
  }
  return `<div class="cb-card r-${it.rarity}"><span class="cb-pic"><img src="${icon(it.id)}" alt=""></span>
    <div class="cb-txt"><h3>${esc(tt(it.name))}</h3><p>${fits(it, W.who) ? (it.desc ? esc(tt(it.desc)) : "") : tt("This is for Ash, Ember's cat. Pick Ember above to put it on her.")}</p></div></div>`;
}
// (which copy the button uses: the one this climber wears, else one in the bag, else one another climber wears)
export function actHtml(inv, O) {
  const worn = wornBy(O),
    it = W.sel && itemById(W.sel),
    copies = (it && inv.byDef[it.id]) || [],
    who = c => esc(it.pet ? tt("Ash") : nameOfChar(c));
  if (!copies.length || !fits(it, W.who))
    return `<button class="cb-btn eq" disabled>${ICON.hanger}<span>${tt("Equip")}</span></button>`;
  const on = copies.find(x => worn[x.id] === W.who),
    free = copies.find(x => !worn[x.id]),
    held = copies.find(x => worn[x.id] && worn[x.id] !== W.who);
  return on
    ? `<button class="cb-btn off" data-off="${on.id}">${ICON.hanger}<span>${tt("Take off")}</span></button>`
    : free
      ? `<button class="cb-btn eq" data-on="${free.id}">${ICON.hanger}<span>${tt("Equip")}</span></button>`
      : `<button class="cb-btn eq" data-on="${held.id}">${ICON.hanger}<span>${tt("Take from {name}", { name: who(worn[held.id]) })}</span></button>`;
}
export function wireGrid(el) {
  el.addEventListener("click", e => {
    if (W.tab !== "coll") return;
    const q = s => e.target.closest(s);
    let b;
    if ((b = q("[data-on]"))) return ACT.putOn(b.dataset.on);
    if ((b = q("[data-off]"))) return ACT.takeOff(b.dataset.off);
    if ((b = q(".wd-grid .wd-item"))) {
      sfx(b.classList.contains("locked") ? "nav" : "pick");
      W.sel = W.sel === b.dataset.id ? null : b.dataset.id;
      // (a piece found is shown on the climber at once; it is only put on by EQUIP)
      W.try = W.sel && !b.classList.contains("locked") ? W.sel : null;
      ACT.fill();
    }
  });
}
