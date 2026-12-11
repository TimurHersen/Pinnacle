// The wardrobe's merge bench (js/ui/wardrobe-panel.js): spare pieces of one rarity go into the sockets, the chances
// of each outcome are shown as the merge will roll them (js/rules/merge.js, js/data/wardrobe.js MERGE), and only
// after a second, explicit yes are the pieces used up. The merge is saved before its animation plays, so closing the
// wardrobe halfway loses nothing and a second tap can't merge twice. The animation can be cut short with a tap.
import { tt } from "../core/i18n.js";
import { S, esc } from "../core/base.js";
import { MERGE, RARITIES, RARITY_COLOR, itemById } from "../data/wardrobe.js";
import { inventory, ownedDefs } from "../rules/inventory.js";
import { doMerge, mergeCheck, mergeOdds, spares } from "../rules/merge.js";
import { profile, profSave } from "../rules/profile.js";
import { sfx } from "../audio/sfx.js";
import { RM } from "../scene/state.js";
import { RARITY_NAME } from "./reward-card.js";
import { ACT, W, icon } from "./wardrobe-state.js";
import { wardrobeCheck } from "./reward.js";

const BENCH = { confirm: false, show: null, t: 0 };
const low = r => tt(RARITY_NAME[r]).toLowerCase();
const OUTCOME = {
  up: (r, n) =>
    n
      ? tt("A {rarity} piece: {n} you don't have yet", { rarity: low(r), n })
      : tt("A {rarity} piece (a copy: you have them all)", { rarity: low(r) }),
  same: (r, n) =>
    n
      ? tt("A different {rarity} piece: {n} you don't have yet", { rarity: low(r), n })
      : tt("A different {rarity} piece (a copy)", { rarity: low(r) }),
  none: () => tt("Nothing: the pieces are lost")
};

export function fillMerge(body, p, inv) {
  if (BENCH.show) return showResult(body);
  const sp = spares(p, inv),
    picked = W.msel.filter(id =>
      Object.values(sp)
        .flat()
        .some(x => x.id === id)
    );
  W.msel = picked;
  const c = picked.length ? mergeCheck(p, picked, inv) : null,
    rarity = c?.rarity,
    defs = Object.keys(sp).sort((a, b) => RARITIES.indexOf(itemById(a).rarity) - RARITIES.indexOf(itemById(b).rarity)),
    sockets = Array.from({ length: MERGE.need }, (_, i) => picked[i]);
  const rule = tt(
    "Put in {n} spare pieces of the same rarity. Spare means a copy nobody is wearing: your last copy of a piece is always kept, and legendary pieces can't be merged.",
    { n: MERGE.need }
  );
  if (!defs.length) {
    body.innerHTML = `<div class="mg-empty"><div class="mg-sockets">${sockets.map(() => `<i class="mg-socket"></i>`).join("")}</div><h3>${tt("No spare pieces yet")}</h3><p>${rule}</p><p>${tt("Duplicates come once you've found every piece of a rarity, so keep climbing.")}</p></div>`;
    return;
  }
  const odds = rarity
      ? mergeOdds(
          rarity,
          picked.map(id => inv.get(id).d),
          ownedDefs(inv)
        )
      : null,
    nextR = rarity && RARITIES[RARITIES.indexOf(rarity) + 1];
  body.innerHTML = `<p class="mg-rule">${rule}</p>
    <div class="mg-sockets">${sockets
      .map(id =>
        id
          ? `<button class="mg-socket on" data-out="${id}" style="--rc:${RARITY_COLOR[rarity]}" aria-label="${esc(tt("Take out {item}", { item: tt(itemById(inv.get(id).d).name) }))}"><img src="${icon(inv.get(id).d)}" alt=""></button>`
          : `<i class="mg-socket"></i>`
      )
      .join("")}</div>
    ${
      odds
        ? `<ul class="mg-odds">${odds
            .map(
              o =>
                `<li class="${o.k}"><b>${o.p}%</b><span>${OUTCOME[o.k](o.k === "up" ? nextR : rarity, o.fresh)}</span><i style="--k:${o.p / 100}"></i></li>`
            )
            .join("")}</ul>`
        : `<p class="mg-hint">${tt("Pick {n} spare pieces below.", { n: MERGE.need })}</p>`
    }
    ${
      BENCH.confirm && c?.ok
        ? `<div class="mg-confirm" role="alertdialog" aria-label="${tt("Merge these pieces?")}"><h3>${tt("Merge these pieces?")}</h3>
          <p>${tt("These {n} pieces are used up for good, whatever comes out. There's a {p}% chance of getting nothing. This can't be undone.", { n: MERGE.need, p: MERGE.outcomes.find(o => o.k === "none")?.p || 0 })}</p>
          <div class="actions"><button class="btn" data-keep>${tt("Keep them")}</button><button class="btn rope" data-go>${tt("Merge for real")}</button></div></div>`
        : `<button class="btn rope mg-btn" data-merge ${c?.ok ? "" : "disabled"}>${c?.ok ? tt("Merge") : tt("{n} of {all} in", { n: picked.length, all: MERGE.need })}</button>`
    }
    <div class="mg-spares" role="list">${defs
      .map(d => {
        const it = itemById(d),
          left = sp[d].filter(x => !picked.includes(x.id)).length,
          off = !left || (rarity && it.rarity !== rarity) || picked.length >= MERGE.need;
        return `<button class="wd-item" role="listitem" data-in="${d}" style="--rc:${RARITY_COLOR[it.rarity]}" ${off ? "disabled" : ""} aria-label="${esc(tt(it.name))}, ${tt("{n} spare", { n: left })}"><img src="${icon(d)}" alt=""><i class="n">×${left}</i><span>${esc(tt(it.name))}</span><small>${tt(RARITY_NAME[it.rarity])}</small></button>`;
      })
      .join("")}</div>`;
}

export function wireMerge(el) {
  el.querySelector(".wd-body").addEventListener("click", e => {
    if (W.tab !== "merge") return;
    const q = s => e.target.closest(s);
    let b;
    if (BENCH.show) {
      if (q("[data-done]")) {
        sfx("confirm");
        BENCH.show = null;
        return ACT.fill();
      }
      if ((b = q("[data-wear]"))) {
        const piece = b.dataset.wear;
        BENCH.show = null;
        W.tab = "coll";
        return ACT.putOn(piece);
      }
      // (a tap during the animation skips to its end)
      if (BENCH.show.stage !== "done") return finish();
      return;
    }
    const p = profile(),
      inv = inventory(p);
    if ((b = q("[data-in]")) && !b.disabled) {
      const free = spares(p, inv)[b.dataset.in].find(x => !W.msel.includes(x.id));
      if (free && W.msel.length < MERGE.need) {
        sfx("pick");
        W.msel = [...W.msel, free.id];
        BENCH.confirm = false;
      }
      return ACT.fill();
    }
    if ((b = q("[data-out]"))) {
      sfx("back");
      W.msel = W.msel.filter(x => x !== b.dataset.out);
      BENCH.confirm = false;
      return ACT.fill();
    }
    if (q("[data-merge]")) {
      sfx("lock");
      BENCH.confirm = true;
      return ACT.fill();
    }
    if (q("[data-keep]")) {
      sfx("back");
      BENCH.confirm = false;
      return ACT.fill();
    }
    if (q("[data-go]")) go(p);
  });
}

// the merge itself: saved first, then shown
function go(p) {
  const r = doMerge(p, W.msel, S.uid || "");
  BENCH.confirm = false;
  if (r.err) return ACT.fill();
  const inv = inventory(p),
    ins = W.msel.map(id => inv.get(id).d);
  profSave(r.p);
  if (S.team) wardrobeCheck(S.team);
  W.msel = [];
  BENCH.show = { ins, rec: r.rec, piece: r.piece, stage: RM.matches ? "done" : "build" };
  sfx("hint");
  ACT.fill();
  if (!RM.matches) BENCH.t = setTimeout(finish, 1700);
  else land();
}
function finish() {
  clearTimeout(BENCH.t);
  if (!BENCH.show || BENCH.show.stage === "done") return;
  BENCH.show.stage = "done";
  land();
  ACT.fill();
}
function land() {
  const R = BENCH.show.rec;
  if (!R.out) return sfx("timeup");
  sfx(["epic", "legendary"].includes(itemById(R.out).rarity) ? "award" : "fanfare");
}
function showResult(body) {
  const B = BENCH.show,
    R = B.rec,
    it = R.out && itemById(R.out);
  if (B.stage === "build") {
    body.innerHTML = `<div class="mg-run" aria-live="polite"><div class="mg-fuse">${B.ins.map((d, i) => `<img src="${icon(d)}" alt="" style="--i:${i}">`).join("")}<i class="mg-core"></i></div><p>${tt("Merging…")}</p><small>${tt("Tap to skip")}</small></div>`;
    return;
  }
  body.innerHTML = it
    ? `<div class="mg-run done good" style="--rc:${RARITY_COLOR[it.rarity]}" aria-live="polite"><div class="mg-fuse"><i class="mg-rays"></i><img class="mg-new" src="${icon(it.id)}" alt=""></div>
        <h3>${esc(tt(it.name))}</h3><p><em>${tt(RARITY_NAME[it.rarity])}</em> · ${R.r === "up" ? tt("A rarity up!") : tt("A new piece")}</p>
        <div class="actions"><button class="btn" data-done>${tt("Back to the bench")}</button><button class="btn rope" data-wear="${B.piece}">${tt("Wear it")}</button></div></div>`
    : `<div class="mg-run done bad" aria-live="polite"><div class="mg-fuse"><i class="mg-dust"></i></div><h3>${tt("Nothing this time")}</h3><p>${tt("The pieces crumbled to dust.")}</p>
        <div class="actions"><button class="btn rope" data-done>${tt("Back to the bench")}</button></div></div>`;
}
