// The wardrobe: every piece of clothing there is to win at the summits (js/data/wardrobe.js), the ones won in colour
// and the rest as dark shapes, with the player's climber in the middle wearing what they've picked. Tapping a piece
// puts it on (in place of what was worn in the same place) or takes it off. What's worn is kept on the profile and on
// the team (js/ui/reward.js sends it), so the partner sees it too.
import { tt } from "../core/i18n.js";
import { $, S, asset, esc } from "../core/base.js";
import { PRIZE_ITEMS as ITEMS, RARITIES, RARITY_COLOR } from "../data/wardrobe.js";
import { fitWear, ownedIds, wardrobeOf } from "../rules/wardrobe.js";
import { profile, profSave } from "../rules/profile.js";
import { dressFrame, sortWear } from "../scene/dress.js";
import { sfx } from "../audio/sfx.js";
import { gsClose, gsOpen } from "./climber-select.js";
import { myChar } from "./profile-panel.js";
import { wardrobeCheck } from "./reward.js";

const RARITY_NAME = { common: "Common", rare: "Rare", epic: "Epic", legendary: "Legendary" };
const WP = { timer: 0, frame: 0, frames: {} };
const frameOf = (who, n) => {
  const k = who + "/" + n;
  if (!WP.frames[k]) {
    WP.frames[k] = new Image();
    WP.frames[k].src = asset(`assets/climbers/${who}/idle/${n}.png`);
  }
  return WP.frames[k];
};

export function openWardrobe() {
  let el = $("#wardrobe");
  if (el && !el.dataset.closing) return;
  el?.remove();
  el = document.createElement("div");
  el.id = "wardrobe";
  el.className = "gscreen wardrobe";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", tt("Wardrobe"));
  el.innerHTML = `<div class="gs-sky" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <div class="cs-wrap wd-wrap"><div class="gs-eyebrow">${tt("Wardrobe")}</div>
      <div class="wd-hero"><div class="cs-glow" aria-hidden="true"></div><div class="cs-ped" aria-hidden="true"></div><canvas class="wd-fig"></canvas></div>
      <div class="wd-count"></div>
      <div class="wd-grid" role="list"></div>
      <p class="wd-hint"></p>
      <button class="btn rope cs-go" id="wdDone">${tt("Done")}</button></div>`;
  gsOpen(el);
  const close = () => {
    sfx("confirm");
    clearInterval(WP.timer);
    WP.timer = 0;
    gsClose(el, () => el.remove());
  };
  el.querySelector("#wdDone").onclick = close;
  el.onkeydown = e => {
    if (e.key === "Escape") close();
  };
  el.querySelector(".wd-grid").addEventListener("click", e => {
    const b = e.target.closest(".wd-item");
    if (b && !b.disabled) toggle(b.dataset.id);
  });
  // (the climber breathes, as on the climber screen, in what they're wearing)
  WP.timer = setInterval(() => {
    WP.frame = (WP.frame + 1) % 4;
    paintFig(el);
  }, 260);
  fill(el);
  setTimeout(() => el.querySelector("#wdDone")?.focus({ preventScroll: true }), 60);
}

function toggle(id) {
  const p = profile(),
    worn = p.wear || [];
  p.wear = worn.includes(id) ? worn.filter(x => x !== id) : fitWear([...worn, id], ownedIds(p));
  sfx(worn.includes(id) ? "nav" : "pop");
  profSave(p);
  if (S.team) wardrobeCheck(S.team);
  const el = $("#wardrobe");
  if (el) fill(el);
}

function paintFig(el) {
  const c = el.querySelector(".wd-fig"),
    img = frameOf(myChar(), WP.frame);
  if (!c || !img.complete || !img.naturalWidth) return;
  const f = dressFrame(img, sortWear(profile().wear)) || img;
  if (c.width !== img.naturalWidth) [c.width, c.height] = [img.naturalWidth, img.naturalHeight];
  const g = c.getContext("2d");
  g.clearRect(0, 0, c.width, c.height);
  g.drawImage(f, 0, 0);
}

function fill(el) {
  const p = profile(),
    have = wardrobeOf(p),
    worn = new Set(p.wear || []),
    n = ownedCount(have);
  el.querySelector(".wd-count").textContent = tt("{n} of {all} found", { n, all: ITEMS.length });
  el.querySelector(".wd-hint").textContent = n
    ? tt("Tap a piece to put it on or take it off.")
    : tt("Every summit brings a prize. Climb one to win your first piece.");
  const items = [...ITEMS].sort((a, b) => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity));
  el.querySelector(".wd-grid").innerHTML = items
    .map(it => {
      const got = have[it.id] > 0,
        on = worn.has(it.id),
        label = got ? tt(it.name) : tt("Not found yet");
      return `<button class="wd-item${got ? "" : " locked"}${on ? " on" : ""}" role="listitem" data-id="${it.id}" style="--rc:${RARITY_COLOR[it.rarity]}" ${got ? `aria-pressed="${on}"` : "disabled"} aria-label="${esc(label)}, ${tt(RARITY_NAME[it.rarity])}" title="${esc(label)}">
        <img src="${asset(`assets/clothes/icons/${it.id}.png`)}" alt="">${have[it.id] > 1 ? `<i>×${have[it.id]}</i>` : ""}<span>${got ? esc(tt(it.name)) : "?"}</span></button>`;
    })
    .join("");
  paintFig(el);
}
const ownedCount = have => ITEMS.filter(it => have[it.id] > 0).length;
