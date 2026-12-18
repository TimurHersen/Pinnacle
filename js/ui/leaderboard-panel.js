import { tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { S, esc } from "../core/base.js";
import { dayOf } from "../rules/questions.js";
import { lbFill, weekOf } from "../net/leaderboards.js";
import { sfx } from "../audio/sfx.js";
/* ---------- the leaderboards, from the title's trophy ----------
   The owner's main-menu reference (2026-12-18) puts a trophy in the top right corner. It opens this card: today's daily
   climb (the fastest rope teams on the mountain everyone climbs today), and for any mountain its fastest three-star
   ascents of all time or of this week (js/net/leaderboards.js keeps them). */
const LB = { tab: "day", mtn: MAPS[0].order[0] };

export function lbCardHtml() {
  const tab = (id, w) =>
    `<button role="tab" data-lb="${id}" class="${LB.tab === id ? "on" : ""}" aria-selected="${LB.tab === id}">${w}</button>`;
  return `<div class="card" id="secLb"><h3>${tt("Leaderboards")}</h3>
    <div class="seg lbtabs" role="tablist">${tab("day", tt("Daily climb"))}${tab("all", tt("Fastest"))}${tab("week", tt("Week"))}</div>
    <label class="lbpick"><span>${tt("Mountain")}</span><select id="lbMtnSel">${MAPS.map(
      M =>
        `<optgroup label="${esc(M.name)}" lang="en">${M.order.map(k => `<option value="${k}" lang="en">${esc(MOUNTAINS[k].name)}</option>`).join("")}</optgroup>`
    ).join("")}</select></label>
    <div class="lbbox" id="lbBox"></div><p class="note" id="lbNote"></p></div>`;
}

// fill the card for the tab chosen (called each time it opens, and when a tab or mountain is picked)
export function lbCardOpen(card) {
  if (!card) return;
  const box = card.querySelector("#lbBox"),
    sel = card.querySelector("#lbMtnSel"),
    note = card.querySelector("#lbNote"),
    pick = card.querySelector(".lbpick");
  sel.value = LB.mtn;
  card.querySelectorAll("[data-lb]").forEach(b => {
    const on = b.dataset.lb === LB.tab;
    b.classList.toggle("on", on);
    b.setAttribute("aria-selected", on);
    b.onclick = () => {
      sfx("nav");
      LB.tab = b.dataset.lb;
      lbCardOpen(card);
    };
  });
  sel.onchange = () => {
    LB.mtn = sel.value;
    lbCardOpen(card);
  };
  pick.hidden = LB.tab === "day";
  if (LB.tab === "day") {
    note.textContent = tt("The fastest rope teams on today's daily climb.");
    // (an empty daily board leads to the climb: the expedition to continue, or a new one; the daily climb is chosen
    // on the map)
    lbFill(box, `lbd/${dayOf()}`, tt("No one has climbed today's daily yet."), {
      daily: true,
      emptyHtml: `<button class="btn rope" id="lbStart" type="button">${tt("Climb it first")}</button>`
    });
    box.onclick = e => {
      if (!e.target.closest("#lbStart")) return;
      sfx("confirm");
      S.openSec && S.openSec(document.getElementById("secCont") ? "secCont" : "secNew");
    };
  } else {
    note.textContent = tt("Fastest three-star ascents (no falls, no hooks), by rope team.");
    lbFill(
      box,
      LB.tab === "week" ? `lbw/${weekOf()}/${LB.mtn}` : `lb/${LB.mtn}`,
      LB.tab === "week" ? tt("No three-star ascent this week yet.") : tt("No three-star ascent yet. Be the first.")
    );
  }
}
