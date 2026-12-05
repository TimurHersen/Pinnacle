// The summit prize, on the panel: the map's bird brings the team a bundle (js/scene/delivery.js); once it has landed
// both climbers untie it together (each holds Untie), then the prizes are shown.
// Every step is a moment written on the round's prize (round.prize, js/rules/prize-time.js), so both devices follow
// the same ceremony. This file also keeps the team's record of each climber's clothes up to date: what they own
// (members/<uid>/got, so a prize can be one they don't have yet) and what they wear (members/<uid>/wear).
import { tt } from "../core/i18n.js";
import { S, esc, fb, memberIds, nameOf, now, toast } from "../core/base.js";
import { RARITY_COLOR, itemById } from "../data/wardrobe.js";
import { prizeStage } from "../rules/prize-time.js";
import { fitWear, ownedIds, takePrize } from "../rules/wardrobe.js";
import { profile, profSave } from "../rules/profile.js";
import { DL, setDelivery } from "../scene/delivery.js";
import { BIRDS, birdOf } from "../scene/birds.js";
import { FX } from "../scene/state.js";
import { sfx } from "../audio/sfx.js";
import { TV } from "./lobby.js";
import { frameQ } from "./panels.js";
import { openWardrobe } from "./wardrobe-panel.js";
import { render } from "./render.js";

// how long Untie is held, in ms
const UNTIE_MS = 1200;
const RW = { key: "", tick: 0, hold: null, sentGot: null, sentWear: null, taken: {} };

const prizeOf = t => (t?.round?.phase === "summit" ? t.round.prize || null : null);
const live = st => st !== "none" && st !== "done";
// what the panel shows changes with these
export function rewardKey(t) {
  const P = prizeOf(t);
  if (!P) return "";
  const s = prizeStage(P, now());
  return [s.st, JSON.stringify(P.open || {})].join(",");
}

// On every update of the team: the record of the climber's clothes, the prize handed to the scene, the prize taken
// into the profile once it's shown, and a tick while the ceremony runs, so the panel follows its stages.
export function wardrobeCheck(t) {
  const P = prizeOf(t);
  setDelivery(P, memberIds(t));
  if (P && !RW.tick) RW.tick = setInterval(tick, 200);
  if (TV() || !S.code) return;
  const p = profile(),
    m = t.members?.[S.uid];
  if (P && !RW.taken[P.key]) {
    const s = prizeStage(P, now()),
      mine = P.items?.[S.uid];
    if (mine && (s.st === "reveal" || s.st === "leave" || s.st === "done")) {
      RW.taken[P.key] = 1;
      const q = takePrize(p, P.key, mine);
      if (q !== p) {
        // (a new piece goes straight on; a duplicate changes nothing)
        if (!mine.dup) q.wear = fitWear([...(q.wear || []), mine.id], ownedIds(q));
        profSave(q);
        return wardrobeCheck(t);
      }
    }
  }
  if (m) {
    const got = ownedIds(p).sort().join(),
      wear = (p.wear || []).join();
    if (got !== (m.got || []).slice().sort().join() && RW.sentGot !== got) {
      RW.sentGot = got;
      fb.patch(`teams/${S.code}/members/${S.uid}`, { got: got ? got.split(",") : null }).catch(
        () => (RW.sentGot = null)
      );
    }
    if (wear !== (m.wear || []).join() && RW.sentWear !== wear) {
      RW.sentWear = wear;
      fb.patch(`teams/${S.code}/members/${S.uid}`, { wear: wear ? wear.split(",") : null }).catch(
        () => (RW.sentWear = null)
      );
    }
  }
}
function tick() {
  const t = S.team,
    P = prizeOf(t);
  if (!P || prizeStage(P, now()).st === "done") {
    clearInterval(RW.tick);
    RW.tick = 0;
  }
  const k = rewardKey(t);
  if (k !== RW.key) {
    RW.key = k;
    render();
  }
}
// a write on the round's prize, only while it is still this round's
function send(P, v) {
  if (prizeOf(S.team)?.key !== P.key) return;
  fb.patch(`teams/${S.code}/round/prize`, v).catch(() =>
    toast(tt("Couldn't reach the mountain. Check your connection."))
  );
}

// The panel while the ceremony runs (null before it, and once it's over: the summit's own card shows then).
export function rewardView(t) {
  const P = prizeOf(t);
  if (!P) return null;
  const s = prizeStage(P, now());
  if (s.st === "done") return null;
  const ids = memberIds(t),
    other = id => esc(nameOf(id)),
    mine = P.items?.[S.uid],
    tv = TV(),
    bird = tt(BIRDS[birdOf(FX.theme)].name);
  let title = tt("A gift from the mountain"),
    sub = "",
    acts = "";
  if (s.st === "none") sub = tt("Something is flying in…");
  else if (s.st === "fly") sub = tt("A {bird} is bringing you something!", { bird });
  else if (s.st === "open") {
    title = tt("Untie it together!");
    const waiting = ids.filter(id => P.items?.[id] && !P.open?.[id]);
    if (mine && !P.open?.[S.uid] && !tv) {
      sub = tt("Hold to untie your end of the ribbon.");
      acts = `<button class="btn rope holdbtn" data-hold="twist"><i></i><span>${tt("Untie")}</span></button>`;
    } else sub = tt("Waiting for {name}.", { name: waiting.map(other).join(tt(" and ")) });
  } else {
    title = tt("Your prizes");
    sub = ids
      .filter(id => P.items?.[id])
      .map(id => prizeLine(id, P.items[id]))
      .join("");
    if (mine && !mine.dup && !tv) sub += `<p class="note">${tt("You're wearing it now.")}</p>`;
    if (mine && !tv) acts = `<button class="btn" id="wardBtn">${tt("Wardrobe")}</button>`;
  }
  return frameQ(
    t,
    `<div class="qhead"><span>${tt("Summit")} · ${tt("Prize")}</span></div>
   <div class="qtitle">${title}</div>
   <div class="qsub reward">${sub}</div>
   ${acts ? `<div class="actions clawacts">${acts}</div>` : ""}`
  );
}
const RARITY_NAME = { common: "Common", rare: "Rare", epic: "Epic", legendary: "Legendary" };
function prizeLine(id, pr) {
  const it = itemById(pr.id);
  if (!it) return "";
  return `<div class="prize"><b>${esc(nameOf(id))}</b><span>${esc(tt(it.name))}</span><em style="--rc:${RARITY_COLOR[pr.rarity]}">${tt(RARITY_NAME[pr.rarity])}</em>${pr.dup ? `<small>${tt("Duplicate")}</small>` : `<span class="chip0 new">${tt("New")}</span>`}</div>`;
}

// The panel's buttons: Untie is held.
export function wireReward(t) {
  const P = prizeOf(t),
    panel = document.querySelector("#panel");
  if (!P || !panel) return;
  panel.querySelector("#wardBtn")?.addEventListener("click", () => {
    sfx("nav");
    openWardrobe();
  });
  panel.querySelectorAll("[data-hold]").forEach(b =>
    b.addEventListener("pointerdown", ev => {
      ev.preventDefault();
      b.setPointerCapture?.(ev.pointerId);
      RW.hold = { kind: b.dataset.hold, at: performance.now(), last: performance.now(), el: b, P };
      requestAnimationFrame(holding);
    })
  );
}
function letGo() {
  if (!RW.hold) return;
  const h = RW.hold;
  RW.hold = null;
  if (h.kind === "twist") DL.hold[S.uid] = 0;
  h.el.style.removeProperty("--k");
}
for (const e of ["pointerup", "pointercancel", "blur"]) (e === "blur" ? window : document).addEventListener(e, letGo);

function holding(ts) {
  const h = RW.hold;
  if (!h) return;
  const held = ts - h.at,
    P = h.P;
  h.last = ts;
  if (h.kind === "twist") {
    const k = held / UNTIE_MS;
    DL.hold[S.uid] = Math.min(1, k);
    h.el.style.setProperty("--k", Math.min(1, k));
    if (k >= 1) {
      RW.hold = null;
      if (!P.open?.[S.uid]) send(P, { [`open/${S.uid}`]: now() });
      return;
    }
  }
  requestAnimationFrame(holding);
}
