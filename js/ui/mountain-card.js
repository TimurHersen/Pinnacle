import { tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { SUMMIT_MAPS } from "../data/summit-maps.js";
import { PRIZES_ON } from "../data/wardrobe.js";
import { S, asset, esc, fmt, memberIds, nameOf, partnerId } from "../core/base.js";
import { GOALS, goalsWon, popc } from "../rules/route.js";
import { summitPts } from "../rules/points.js";
import { cardState, mayGo, unlockText } from "./summit-card.js";
import { shownChar } from "./climber-select.js";
import { ICON } from "./icons.js";
/* ---------- the mountain card: what a mountain is, before setting off ----------
   The owner's reference (2026-12-18, a picture of Pine Knoll's card): over the blurred map, a sheet of the torn paper
   with the name and a subtitle on a plaque flanked by pines, a red close button at its corner, the mountain's picture
   (cut from the map's own painting round its summit, a flag on the top), three facts (how hard, how high, what the
   questions are about), a description, "Expedition Rewards" on a wooden ribbon over three boxes (the stars, the summit's
   points as a crystal, the treasure each climber wins at the top), the rope team standing on their map's ledge, the red
   button and a Back tab. The pictures are css/mountain-card.css and assets/ui/ref/mc-*.png (art/tools/mcard.py).
   mountainCard gives the html; fitMountainCard lays out what depends on the screen's pixels once it is shown. */

// the questions' theme, as an icon
const THEME_ICON = { Nature: "pine", Animals: "paw", History: "scroll", Weather: "cloud", Science: "flask" };
// how hard, as a mountain's colour (1 Easy ... 4 Expert)
const DIFF_OF = { Easy: 1, Medium: 2, Hard: 3, Expert: 4 };
// (each icon's size in its own pixels, so the css draws it at a whole number of screen pixels per pixel)
const SIZE = {
  pine: [15, 21],
  paw: [10, 10],
  scroll: [12, 11],
  cloud: [14, 10],
  flask: [10, 10],
  compass: [11, 11],
  alt: [15, 11],
  diff1: [15, 11],
  diff2: [15, 11],
  diff3: [15, 11],
  diff4: [15, 11],
  star: [16, 16],
  gem: [13, 12],
  chest: [18, 14]
};
const ico = (name, cls = "") =>
  `<i class="mc-i ${cls}" style="background-image:url('${asset(`assets/ui/ref/mc-${name}.png`)}');--iw:${SIZE[name][0]};--ih:${SIZE[name][1]}"></i>`;

// each map's ledge (assets/themes/<map>/ledge.png), seen mirrored so its front edge is on the right: the row its
// walkable top is on near that edge, and the column where it ends, in its own pixels (measured from the pictures)
const LEDGE = {
  green: [20, 222],
  jade: [12, 251],
  canyon: [50, 281],
  frost: [14, 287],
  ember: [15, 271],
  aurora: [15, 267]
};
// (a climber's front view, assets/climbers/<who>/south.png: 96 px square, the feet on row 89, the body from column 32)
const FIG = { size: 96, feet: 89, left: 32, body: 32, step: 30 };

function actionHtml(t, k, st) {
  if (st === "locked") return `<p class="mc-lock">${ICON.lock}<span>${unlockText(t, MOUNTAINS[k])}</span></p>`;
  const votes = t.round.votes || {},
    pid = partnerId(t),
    theirs = pid && votes[pid]?.mtn,
    btn = (id, w) => `<button class="mc-go" id="${id}" type="button"><i></i><span>${w}</span><i></i></button>`;
  if (mayGo(t, k)) return btn("popGo", st === "done" ? tt("Climb again") : tt("Choose Mountain"));
  if (votes[S.uid]?.mtn === k)
    return `<p class="mc-note">${tt("Waiting for {name} to choose it too.", { name: esc(nameOf(pid)) })}</p>`;
  return (
    btn("popPick", tt("Choose Mountain")) +
    (theirs && theirs !== k
      ? `<p class="mc-note">${tt("{name} chose {m}.", { name: esc(nameOf(pid)), m: esc(MOUNTAINS[theirs].name) })}</p>`
      : "")
  );
}

function rewardsHtml(t, k) {
  const won = popc(goalsWon(t, k)),
    box = (icon, label, title) => `<li title="${esc(title)}">${ico(icon, "big")}<span>${label}</span></li>`;
  return `<div class="mc-rew"><h4 class="mc-ribbon"><span>${tt("Expedition Rewards")}</span></h4><ul>${[
    box("star", won ? tt("{n}/3 Stars", { n: won }) : tt("3 Stars"), GOALS.map(G => G.name).join(" · ")),
    box("gem", tt("{n} pts", { n: summitPts(k) }), tt("Points for the summit")),
    PRIZES_ON ? box("chest", tt("Treasure"), tt("A new piece for your wardrobe")) : ""
  ].join("")}</ul></div>`;
}

// the rope team on their map's ledge (placed by fitMountainCard)
function teamHtml(t, M) {
  const ids = memberIds(t).slice(0, 2);
  return `<div class="mc-team" aria-hidden="true"><i class="mc-ledge" style="background-image:url('${asset(`assets/themes/${M.id}/ledge.png`)}')"></i>${ids
    .map(id => `<img class="mc-who" alt="" src="${asset(`assets/climbers/${shownChar(t, id)}/south.png`)}">`)
    .join("")}</div>`;
}

export function mountainCard(t, k) {
  const m = MOUNTAINS[k],
    M = MAPS[m.map],
    st = cardState(t, k),
    d = DIFF_OF[m.labelEn] || 1;
  return `<div class="mc-card mc-${st}" role="dialog" aria-modal="true" aria-labelledby="mcName" data-map="${M.id}" data-k="${k}">
    <header class="mc-head">${ico("pine")}<div><h3 id="mcName" lang="en">${esc(m.name)}</h3><small>${esc(m.sub || "")}</small></div>${ico("pine")}</header>
    <button class="mc-x" type="button" aria-label="${tt("Close")}"></button>
    <div class="mc-art" style="background-image:url('${asset(M.art.tall.src)}')"><i class="mc-flag"></i><i class="mc-bird"></i><i class="mc-bird"></i></div>
    <ul class="mc-facts">
      <li>${ico("diff" + d)}<span>${esc(m.label)}</span></li>
      <li>${ico("alt")}<span>${fmt(m.alt.top)} m</span></li>
      <li>${ico(M.theme ? THEME_ICON[M.theme] : "compass")}<span>${M.theme ? tt(M.theme) : tt("All topics")}</span></li>
    </ul>
    <p class="mc-desc"><span>${esc(m.desc)}</span></p>
    <div class="mc-foot">${teamHtml(t, M)}${rewardsHtml(t, k)}<div class="mc-act">${actionHtml(t, k, st)}</div></div>
    <button class="mc-back" type="button"><i></i>${tt("Back")}</button>
  </div>`;
}

// the parts that are drawn in whole screen pixels: the picture (a window on the map's painting round the summit, at a
// whole number of screen pixels per painting pixel, with the flag on the peak in the same pixels) and the climbers on
// their ledge
export function fitMountainCard(card) {
  if (!card) return;
  const k = card.dataset.k,
    m = MOUNTAINS[k],
    M = MAPS[m.map],
    dpr = devicePixelRatio || 1,
    art = card.querySelector(".mc-art"),
    tip = SUMMIT_MAPS[M.id]?.stops[k];
  if (art && tip) {
    const W = art.clientWidth,
      H = art.clientHeight,
      A = M.art.tall,
      s = Math.max(1, Math.round((W * dpr) / 150)) / dpr,
      cw = W / s,
      ch = H / s,
      x0 = Math.round(Math.max(0, Math.min(A.w - cw, tip[0] - cw / 2))),
      y0 = Math.round(Math.max(0, Math.min(A.h - ch, tip[1] - ch * 0.32)));
    Object.assign(art.style, {
      backgroundSize: `${A.w * s}px ${A.h * s}px`,
      backgroundPosition: `${-x0 * s}px ${-y0 * s}px`
    });
    art.style.setProperty("--s", s + "px");
    const f = art.querySelector(".mc-flag");
    // (the flag's pole, its first column, on the summit; its foot, row 12, on the tip)
    Object.assign(f.style, { left: (tip[0] - x0 - 0.5) * s + "px", top: (tip[1] - y0 - 12) * s + "px" });
  }
  const team = card.querySelector(".mc-team"),
    [top, end] = LEDGE[M.id] || [20, 222];
  if (team) {
    const H = team.clientHeight,
      W = team.clientWidth,
      cs = Math.max(1, Math.round((card.clientWidth * dpr) / 330)) / dpr,
      ledge = team.querySelector(".mc-ledge"),
      img = new Image();
    img.src = ledge.style.backgroundImage.slice(5, -2);
    const place = () => {
      const lw = img.naturalWidth || 288,
        lh = img.naturalHeight || 100,
        // (the ledge's front edge at the box's right, its back running under the paper's edge on the left; its top a
        // little above the box's foot, the rock below cut off by the paper)
        surf = Math.round(H - Math.min((lh - top) * cs, H * 0.3)),
        lx = W - end * cs,
        who = [...team.querySelectorAll(".mc-who")];
      Object.assign(ledge.style, {
        width: lw * cs + "px",
        height: lh * cs + "px",
        backgroundSize: `${lw * cs}px ${lh * cs}px`,
        left: lx + "px",
        top: surf - top * cs + "px"
      });
      // (the climbers side by side near the front edge, the last one a few steps from it)
      who.forEach((f, i) => {
        Object.assign(f.style, {
          width: FIG.size * cs + "px",
          left: W - (12 + FIG.body + (who.length - 1 - i) * FIG.step + FIG.left) * cs + "px",
          top: surf - FIG.feet * cs + "px"
        });
      });
    };
    if (img.complete) place();
    else img.onload = place;
  }
}
