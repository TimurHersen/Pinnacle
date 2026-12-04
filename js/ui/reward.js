// The summit prize, on the panel: what each climber does while the claw machine (js/scene/claw.js) is at the top.
// The partner has the coins and lets the claw down, the leader steers it (one climbing alone does both, and after a
// while either of them can, in case the other has gone); both twist their capsule open, then the prizes are shown.
// Every step is a moment written on the round's prize (round.prize, js/rules/prize-time.js), so both devices follow
// the same ceremony. This file also keeps the team's record of each climber's clothes up to date: what they own
// (members/<uid>/got, so a prize can be one they don't have yet) and what they wear (members/<uid>/wear).
import { tt } from "../core/i18n.js";
import { S, esc, fb, memberIds, nameOf, now, toast } from "../core/base.js";
import { RARITY_COLOR, itemById } from "../data/wardrobe.js";
import { clawStage } from "../rules/prize-time.js";
import { fitWear, ownedIds, takePrize } from "../rules/wardrobe.js";
import { profile, profSave } from "../rules/profile.js";
import { CL, setClaw } from "../scene/claw.js";
import { sfx } from "../audio/sfx.js";
import { TV } from "./lobby.js";
import { frameQ } from "./panels.js";
import { openWardrobe } from "./wardrobe-panel.js";
import { render } from "./render.js";

// (how long a climber may leave a step to the other before either can do it, in seconds)
const LATE = 20;
// how long Lower and Twist are held, in ms; how fast the claw is steered (the glass's width a second)
const LOWER_MS = 500,
  TWIST_MS = 1200,
  STEER = 0.55;
const RW = { key: "", tick: 0, hold: null, aimSent: 0, aimAt: 0, sentGot: null, sentWear: null, taken: {} };

const prizeOf = t => (t?.round?.phase === "summit" ? t.round.prize || null : null);
const live = st => st !== "none" && st !== "done";
// what the panel shows changes with these
export function rewardKey(t) {
  const P = prizeOf(t);
  if (!P) return "";
  const s = clawStage(P, now());
  return [s.st, s.t > LATE, P.coin ? 1 : 0, P.drop ? 1 : 0, JSON.stringify(P.open || {})].join(",");
}
// who does what: the leader (first on the rope) steers, the partner pays and lets the claw down
function roles(t, s) {
  const ids = memberIds(t),
    late = s.t > LATE && !TV();
  const steer = ids[0],
    pay = ids[1] || ids[0];
  return { ids, steer: S.uid === steer || late, pay: S.uid === pay || late, payer: pay, steerer: steer };
}

// On every update of the team: the record of the climber's clothes, the prize handed to the scene, the prize taken
// into the profile once it's shown, and a tick while the ceremony runs, so the panel follows its stages.
export function wardrobeCheck(t) {
  const P = prizeOf(t);
  setClaw(P, memberIds(t));
  if (P && !RW.hold && P.aim != null) CL.aim = P.aim;
  if (P && !RW.tick) RW.tick = setInterval(tick, 200);
  if (TV() || !S.code) return;
  const p = profile(),
    m = t.members?.[S.uid];
  if (P && !RW.taken[P.key]) {
    const s = clawStage(P, now()),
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
  if (!P || clawStage(P, now()).st === "done") {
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
  fb.patch(`teams/${S.code}/round/prize`, v).catch(() => toast(tt("Couldn't reach the prize machine. Try again.")));
}

// The panel while the ceremony runs (null before it, and once it's over: the summit's own card shows then).
export function rewardView(t) {
  const P = prizeOf(t);
  if (!P) return null;
  const s = clawStage(P, now());
  if (s.st === "done") return null;
  const R = roles(t, s),
    other = id => esc(nameOf(id)),
    mine = P.items?.[S.uid],
    tv = TV();
  let title = tt("A prize for the summit!"),
    sub = "",
    acts = "";
  if (s.st === "none" || s.st === "arrive") sub = tt("Wait, what's that coming out of the clouds?");
  else if (s.st === "coin") {
    if (tv) sub = tt("{name} has the coins.", { name: other(R.payer) });
    else if (R.pay) {
      sub = tt("A claw machine! Put a coin in to play.");
      acts = `<button class="btn rope" id="coinBtn">${tt("Insert coin")}</button>`;
    } else sub = tt("You've no coins on you. {name} has them.", { name: other(R.payer) });
  } else if (s.st === "aim") {
    title = tt("Grab the prizes!");
    const steer = R.steer && !tv,
      lower = R.pay && !tv;
    sub =
      steer && lower
        ? tt("Steer the claw over the capsules, then hold Lower.")
        : steer
          ? tt("Steer the claw over the capsules. {name} lets it down.", { name: other(R.payer) })
          : lower
            ? tt("{name} steers. Hold Lower when the claw is over the capsules.", { name: other(R.steerer) })
            : tt("{name} steers the claw.", { name: other(R.steerer) });
    acts =
      (steer
        ? `<button class="btn clawbtn" data-hold="left" aria-label="${tt("Steer left")}">◀</button><button class="btn clawbtn" data-hold="right" aria-label="${tt("Steer right")}">▶</button>`
        : "") +
      (lower ? `<button class="btn rope holdbtn" data-hold="lower"><i></i><span>${tt("Lower")}</span></button>` : "");
  } else if (s.st === "grab" || s.st === "rattle") {
    title = tt("Grab the prizes!");
    sub = tt("Here it comes…");
  } else if (s.st === "open") {
    title = tt("Twist them open together!");
    const waiting = R.ids.filter(id => P.items?.[id] && !P.open?.[id]);
    if (mine && !P.open?.[S.uid] && !tv) {
      sub = tt("Hold to twist your capsule open.");
      acts = `<button class="btn rope holdbtn" data-hold="twist"><i></i><span>${tt("Twist open")}</span></button>`;
    } else sub = tt("Waiting for {name}.", { name: waiting.map(other).join(tt(" and ")) });
  } else {
    title = tt("Your prizes");
    sub = R.ids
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

// The panel's buttons: Insert coin is a tap; steering, Lower and Twist are held.
export function wireReward(t) {
  const P = prizeOf(t),
    panel = document.querySelector("#panel");
  if (!P || !panel) return;
  panel.querySelector("#wardBtn")?.addEventListener("click", () => {
    sfx("nav");
    openWardrobe();
  });
  panel.querySelector("#coinBtn")?.addEventListener("click", () => {
    sfx("pop");
    if (P.coin == null) send(P, { coin: now() });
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
  if (h.kind === "twist") CL.hold[S.uid] = 0;
  h.el.style.removeProperty("--k");
  if (h.kind === "left" || h.kind === "right") send(h.P, { aim: CL.aim });
}
for (const e of ["pointerup", "pointercancel", "blur"]) (e === "blur" ? window : document).addEventListener(e, letGo);

function holding(ts) {
  const h = RW.hold;
  if (!h) return;
  const dt = Math.min(0.1, (ts - h.last) / 1000),
    held = ts - h.at,
    P = h.P;
  h.last = ts;
  if (h.kind === "left" || h.kind === "right") {
    CL.aim = Math.max(0, Math.min(1, CL.aim + (h.kind === "left" ? -1 : 1) * STEER * dt));
    // (the partner's screen follows a few times a second)
    if (ts - RW.aimAt > 300) {
      RW.aimAt = ts;
      send(P, { aim: CL.aim });
    }
  } else if (h.kind === "lower") {
    const k = held / LOWER_MS;
    h.el.style.setProperty("--k", Math.min(1, k));
    if (k >= 1) {
      RW.hold = null;
      sfx("pop");
      if (!P.drop) send(P, { aim: CL.aim, drop: { t: now(), x: CL.aim } });
      return;
    }
  } else if (h.kind === "twist") {
    const k = held / TWIST_MS;
    CL.hold[S.uid] = Math.min(1, k);
    h.el.style.setProperty("--k", Math.min(1, k));
    if (k >= 1) {
      RW.hold = null;
      if (!P.open?.[S.uid]) send(P, { [`open/${S.uid}`]: now() });
      return;
    }
  }
  requestAnimationFrame(holding);
}
