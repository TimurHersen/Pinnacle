// The reward card: once the bundle has burst open (js/scene/prize-reveal.js), the climber's own prize pops up over the
// scene on their screen, big, in its rarity's colour, light turning behind it and sparkles round it, with its name and
// whether it is new, and two choices: Wear it, or Put in bag. Choosing sends the card off the way the piece then goes
// (down onto the climber, or away into the pack) and tells js/ui/reward.js, which writes the pick on the round.
import { tt } from "../core/i18n.js";
import { asset, esc } from "../core/base.js";
import { RARITY_COLOR, itemById } from "../data/wardrobe.js";
import { sfx } from "../audio/sfx.js";

export const RARITY_NAME = { common: "Common", rare: "Rare", epic: "Epic", legendary: "Legendary" };
const CARD = { key: "", el: null, done: "" };

// show the card for this prize (pr: { id, rarity, dup }) under key, or keep the one showing; onPick(as) on a choice
export function showCard(key, pr, onPick) {
  if (CARD.done === key || (CARD.key === key && CARD.el?.isConnected)) return;
  hideCard();
  const it = itemById(pr.id),
    host = document.getElementById("scene");
  if (!it || !host) return;
  const el = document.createElement("div");
  el.className = "rcard r-" + pr.rarity;
  el.style.setProperty("--rc", RARITY_COLOR[pr.rarity]);
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", tt("Your prize"));
  el.innerHTML = `<div class="rc-box">
    <div class="rc-top">${tt("A gift from the mountain")}</div>
    <div class="rc-stage"><div class="rc-rays"></div>${[...Array(8)].map((_, i) => `<i class="rc-sp" style="--i:${i}"></i>`).join("")}<img class="rc-ic" alt="" src="${asset(`assets/clothes/icons/${it.id}.png`)}"></div>
    <div class="rc-rar">${tt(RARITY_NAME[pr.rarity])}</div>
    <div class="rc-name">${esc(tt(it.name))}</div>
    <div class="rc-tag${pr.dup ? " dup" : ""}">${pr.dup ? tt("You have this one already") : tt("New!")}</div>
    <div class="rc-btns"><button class="btn rc-wear">${tt("Wear it")}</button><button class="btn rc-bag">${tt("Put in bag")}</button></div>
  </div>`;
  // (the picture as big as it goes in whole times its own pixels, so it stays crisp)
  const im = el.querySelector(".rc-ic");
  const fit = () => {
    const m = Math.max(im.naturalWidth, im.naturalHeight) || 1,
      s = Math.max(1, Math.floor(96 / m));
    im.style.width = im.naturalWidth * s + "px";
    im.style.height = im.naturalHeight * s + "px";
  };
  if (im.complete) fit();
  else im.onload = fit;
  const choose = as => {
    if (el.classList.contains("gone")) return;
    sfx(as === "wear" ? "confirm" : "pack");
    el.classList.add("gone", as === "wear" ? "go-wear" : "go-bag");
    setTimeout(() => el.remove(), 600);
    CARD.el = null;
    CARD.done = key;
    onPick(as);
  };
  el.querySelector(".rc-wear").addEventListener("click", () => choose("wear"));
  el.querySelector(".rc-bag").addEventListener("click", () => choose("bag"));
  host.appendChild(el);
  Object.assign(CARD, { key, el });
  sfx(pr.rarity === "legendary" || pr.rarity === "epic" ? "shimmer" : "pop");
  setTimeout(() => el.querySelector(".rc-wear")?.focus({ preventScroll: true }), 450);
}
// take the card down (time ran out, or the ceremony moved on without it)
export function hideCard() {
  const el = CARD.el;
  CARD.el = null;
  CARD.key = "";
  if (!el) return;
  el.classList.add("gone", "go-bag");
  setTimeout(() => el.remove(), 600);
}
