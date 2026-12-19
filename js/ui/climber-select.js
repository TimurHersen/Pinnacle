import { openWardrobe } from "./wardrobe-panel.js";
import { PRIZES_ON } from "../data/wardrobe.js";
import { tt } from "../core/i18n.js";
import { acctRender } from "../net/account.js";
import { LS } from "../core/store.js";
import { $, S, asset, esc, fb, memberIds, nameOf, partnerId, toast } from "../core/base.js";
import { TV } from "./lobby.js";
import { ptag } from "./render.js";
import { sfx } from "../audio/sfx.js";
import { homeAside } from "./title.js";
import { RM } from "../scene/state.js";
import { SHEET_OUT } from "./sheet-motion.js";
/* ---------- choosing your climber ----------
   Each climber picks who they climb as (members[id].char); two on a rope can't both be the same one. Until they
   choose, player one is Onyx and player two Ember. The choice shows on the map (a button at the top) and opens by
   itself the first time a climber reaches the map without having chosen.
   Birch (lumberjack) and Juniper (woman), the first two climbers, were taken out of the game on 2026-12-17 (the
   owner's call, with the small chibi redesign): a player who had picked one plays the climber of their seat instead.
   Their frames stay in assets/climbers/ because Onyx and Ember were drawn on their poses (base) and the art tools
   start from them. */
export const CHARS = [
  { id: "modcut", name: "Onyx", base: "lumberjack", desc: tt("A pitch-black mod cut and his navy track jacket.") },
  {
    id: "redcat",
    name: "Ember",
    base: "woman",
    desc: tt("Fiery red hair and bangs, with Ash, her grey cat, on her shoulder.")
  }
];
const CHAR_DEFAULT = ["modcut", "redcat"];
export function charOf(t, id) {
  const ids = memberIds(t),
    i = Math.max(0, ids.indexOf(id)),
    m = t.members[id] || {},
    o = ids.find(x => x !== id),
    om = o && t.members[o]?.char;
  let c = CHARS.some(x => x.id === m.char && !x.soon) ? m.char : CHAR_DEFAULT[i] || CHAR_DEFAULT[0];
  // (if both ended up the same, the second in the team takes the first one free)
  if (o && i > 0 && c === (CHARS.some(x => x.id === om) ? om : CHAR_DEFAULT[1 - i]))
    c = CHARS.find(x => !x.soon && x.id !== c && x.id !== (om || CHAR_DEFAULT[0]))?.id || c;
  return c;
}
// (on the title screen, with no team yet: a rope team of one, so the same screen can show; the pick is kept on the
// device and taken into the next team joined or made)
function soloTeam() {
  const c = LS.get("char", null);
  return {
    members: {
      [S.uid || "me"]: {
        name: S.myName || tt("You"),
        joined: 1,
        ...(CHARS.some(x => x.id === c && !x.soon) ? { char: c } : {})
      }
    },
    exp: {},
    round: { phase: "map" }
  };
}
const csTeam = () => S.team || soloTeam();
export function openCharTitle() {
  S.charOpen = true;
  CS.view = null;
  charScreen(soloTeam(), true);
}
// (a pick shows at once, before the server answers: CS.want is the climber chosen here, saved one at a time, and the
// last one wins even when taps come quicker than the saves)
async function pickChar(id) {
  if (TV()) return;
  LS.set("char", id);
  if (!S.code) {
    sfx("nav");
    charScreen(soloTeam(), true);
    if (typeof acctRender === "function") acctRender();
    return;
  }
  sfx("nav");
  CS.want = id;
  CS.wantAt = Date.now();
  if (CS.saving) return;
  CS.saving = true;
  try {
    let sent = null;
    while (CS.want && CS.want !== sent) {
      sent = CS.want;
      await fb.patch(`teams/${S.code}/members/${S.uid}`, { char: sent });
    }
  } catch (e) {
    toast(tt("Couldn't save your climber."));
    CS.want = null;
  }
  CS.saving = false;
}
// (my climber as shown: the pick still on its way to the server, else the team's record)
export function shownChar(t, id) {
  const m = t.members[id];
  if (CS.want && id === S.uid) {
    if (m && m.char === CS.want && !CS.saving) CS.want = null;
    else if (Date.now() - CS.wantAt < 15000) return CS.want;
  }
  return charOf(t, id);
}
/* the climber select: one climber at a time on a lit stage (breathing, in their own idle frames), arrows and a swipe
   to go through them, the roster below (faces), and the partner's pick marked and locked. A pick is saved at once. */
export const CS = { view: null, frame: 0, timer: 0, want: null, wantAt: 0, saving: false };
// (the roster's faces: each climber's avatar, a 32 px crop around the head; the small climbers' heads sit too low in
// their front view for the old fixed crop of it)
function charFace(id) {
  return asset(`assets/avatars/${id}.png`);
}
/* a full-screen sheet (the climber select, the profile) over the title: the menu goes first (its quick fade), then the
   sheet comes in; leaving, the sheet goes all the way out (its whole fade) before it is taken away, and only then
   does the menu come back. So the two are never on screen at once, and nothing is removed while still visible.
   (the times are the motion system's: --t-quick for the menu, --t-base in and --t-close out for the sheet) */
const GS_AWAY = 140,
  GS_FADE = SHEET_OUT; // (leaving is quicker than arriving, as everywhere: see .gscreen:not(.in) in the css)
export function gsOpen(el) {
  document.body.appendChild(el);
  const wait = typeof homeAside === "function" && homeAside(true) && !RM.matches;
  const go = () =>
    requestAnimationFrame(() => {
      if (!el.dataset.closing) el.classList.add("in");
    });
  if (wait) setTimeout(go, GS_AWAY);
  else go();
}
export function gsClose(el, done) {
  if (el.dataset.closing) return;
  el.dataset.closing = "1";
  el.classList.remove("in");
  // (the menu is asked back a moment early: it waits its own 60 ms before fading in, so it starts as the sheet ends)
  const back = () => {
    if (typeof homeAside === "function" && !document.querySelector(".gscreen:not([data-closing])")) homeAside(false);
  };
  if (RM.matches) {
    done();
    back();
    return;
  }
  setTimeout(back, GS_FADE - 60);
  setTimeout(done, GS_FADE);
}
export function charScreen(t, open) {
  let el = $("#charPick");
  // (closing always fades it out, whoever closes it; a sheet still fading out is replaced by a fresh one on reopening)
  if (!open || !t || TV()) {
    clearInterval(CS.timer);
    CS.timer = 0;
    S.charOpen = false;
    if (el && !el.dataset.closing) gsClose(el, () => el.remove());
    return;
  }
  if (el && el.dataset.closing) {
    el.remove();
    el = null;
  }
  const me0 = t.members[S.uid] ? S.uid : Object.keys(t.members)[0],
    mine = shownChar(t, me0),
    pid = S.team ? partnerId(t) : null,
    theirs = pid && charOf(t, pid),
    list = CHARS.filter(c => !c.soon);
  // (the climber on show is always my pick: choosing here picks at once, and a pick still on its way counts)
  CS.view = mine;
  const v = list.find(c => c.id === CS.view) || list[0],
    taken = c => pid && c.id === theirs,
    key = [mine, theirs, pid && nameOf(pid), v.id].join("|");
  if (!el) {
    el = document.createElement("div");
    el.id = "charPick";
    el.className = "gscreen charpick";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", tt("Choose your climber"));
    el.innerHTML = `<div class="gs-sky" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <div class="cs-wrap"><div class="gs-eyebrow">${tt("Choose your climber")}</div>
        <div class="cs-stage"><button class="cs-arrow l" type="button" aria-label="${tt("Previous climber")}">◀</button>
          <div class="cs-hero"><div class="cs-glow" aria-hidden="true"></div><div class="cs-ped" aria-hidden="true"></div><img class="cs-fig" alt=""><div class="cs-burst" aria-hidden="true"></div></div>
          <button class="cs-arrow r" type="button" aria-label="${tt("Next climber")}">▶</button></div>
        <div class="cs-name" lang="en"></div><div class="cs-sub"></div>
        <div class="cs-roster" role="listbox" aria-label="${tt("Climbers")}"></div>
        <div class="cs-btns">${PRIZES_ON ? `<button class="btn nav mplank cs-ward" id="cpWard">${tt("Wardrobe")}</button>` : ""}<button class="btn rope cs-go" id="cpDone">${tt("Let's climb")}</button></div></div>`;
    gsOpen(el);
    const step = d => {
      sfx("nav");
      const L = CHARS.filter(c => !c.soon),
        T = csTeam(),
        P = S.team ? partnerId(T) : null;
      let k = L.findIndex(c => c.id === CS.view);
      for (let n = 0; n < L.length; n++) {
        k = (k + d + L.length) % L.length;
        if (!(P && L[k].id === charOf(T, P))) break;
      }
      CS.view = L[k].id;
      pickChar(CS.view);
      el.dataset.dir = d > 0 ? "r" : "l";
      charScreen(csTeam(), true);
    };
    el.querySelector(".cs-arrow.l").onclick = () => step(-1);
    el.querySelector(".cs-arrow.r").onclick = () => step(1);
    el.querySelector("#cpDone").onclick = () => {
      sfx("confirm");
      S.charOpen = false;
      S.charSeen = true;
      // (keeping the climber they were given counts as choosing it, so the picker doesn't come back every visit)
      const T = S.team,
        m = T && T.members[S.uid];
      if (m && !m.char && !CS.want && S.code) pickChar(shownChar(T, S.uid));
      charScreen(null, false);
    };
    if (PRIZES_ON)
      el.querySelector("#cpWard").onclick = () => {
        sfx("nav");
        openWardrobe();
      };
    el.onkeydown = e => {
      if (e.target.closest?.("#wardrobe")) return;
      if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "Escape" || e.key === "Enter") el.querySelector("#cpDone").click();
    };
    let sx = null;
    el.querySelector(".cs-stage").addEventListener("pointerdown", e => {
      sx = e.clientX;
    });
    el.querySelector(".cs-stage").addEventListener("pointerup", e => {
      if (sx != null && Math.abs(e.clientX - sx) > 40) step(e.clientX < sx ? 1 : -1);
      sx = null;
    });
    // (the climber on show breathes: their own idle frames, over and over)
    CS.timer = setInterval(() => {
      const f = el.querySelector(".cs-fig");
      if (!f || !CS.view) return;
      CS.frame = (CS.frame + 1) % 4;
      f.src = asset(`assets/climbers/${CS.view}/idle/${CS.frame}.png`);
    }, 260);
    setTimeout(() => el.querySelector("#cpDone")?.focus({ preventScroll: true }), 60);
  }
  if (el.dataset.key === key) return;
  const was = el.dataset.view;
  el.dataset.key = key;
  el.dataset.view = v.id;
  el.dataset.mine = mine;
  const fig = el.querySelector(".cs-fig");
  fig.src = asset(`assets/climbers/${v.id}/idle/${CS.frame}.png`);
  fig.alt = v.name;
  if (was && was !== v.id) {
    const h = el.querySelector(".cs-hero");
    h.classList.remove("swap", "l", "r");
    void h.offsetWidth;
    h.classList.add("swap", el.dataset.dir || "r");
  }
  el.querySelector(".cs-name").textContent = v.name;
  el.querySelector(".cs-sub").innerHTML = v.id === mine ? `<span class="me">${tt("You")}</span>` : "";
  // (the cards are made once and then only updated, so a pick doesn't replay their entrance or reload the faces)
  const ro = el.querySelector(".cs-roster");
  if (ro.dataset.ids !== list.map(c => c.id).join()) {
    ro.dataset.ids = list.map(c => c.id).join();
    ro.innerHTML = list
      .map(
        c =>
          `<button class="cs-tile" role="option" data-id="${c.id}"><span class="cs-face" style="background-image:url('${charFace(c.id)}')"></span><b lang="en">${esc(c.name)}</b><em hidden></em></button>`
      )
      .join("");
    ro.querySelectorAll(".cs-tile").forEach(
      b =>
        (b.onclick = () => {
          if (b.disabled || (b.dataset.id === CS.view && b.dataset.id === el.dataset.mine)) return;
          const L = CHARS.filter(c => !c.soon);
          el.dataset.dir = L.findIndex(c => c.id === b.dataset.id) > L.findIndex(c => c.id === CS.view) ? "r" : "l";
          CS.view = b.dataset.id;
          pickChar(CS.view);
          charScreen(csTeam(), true);
        })
    );
  }
  ro.querySelectorAll(".cs-tile").forEach(b => {
    const c = list.find(x => x.id === b.dataset.id),
      tk = taken(c),
      on = c.id === mine,
      em = b.querySelector("em");
    b.classList.toggle("on", on);
    b.classList.toggle("taken", !!tk);
    b.disabled = !!tk;
    b.setAttribute("aria-selected", String(on));
    b.setAttribute("aria-label", c.name + (tk ? `, ${nameOf(pid)}'s pick` : ""));
    const tag = tk ? ptag(t, pid) : on ? (S.team ? ptag(t, S.uid) : tt("You")) : "";
    em.hidden = !tag;
    em.textContent = tag;
    em.className = on && !tk ? "me" : "";
  });
  if (was !== v.id) {
    const bu = el.querySelector(".cs-burst");
    bu.classList.remove("go");
    void bu.offsetWidth;
    bu.classList.add("go");
  }
}
// (called on every render: open it the first time a climber without a choice reaches the map; keep it up to date)
export function charCheck(t) {
  const me = t.members[S.uid];
  if (!me || TV()) {
    charScreen(null, false);
    return;
  }
  // (a choice made on this device before joins a new team with it)
  if (!me.char && !CS.want) {
    const was = LS.get("char", null),
      pid = partnerId(t);
    if (was && CHARS.some(c => c.id === was && !c.soon) && !(pid && charOf(t, pid) === was)) pickChar(was);
  }
  if (t.round.phase === "map" && !me.char && !CS.want && !S.charSeen && !S.charOpen) {
    S.charOpen = true;
    CS.view = null;
  }
  if (S.charOpen && t.round.phase !== "map") S.charOpen = false;
  charScreen(t, S.charOpen);
}
