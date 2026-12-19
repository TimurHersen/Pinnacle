import { tt } from "../core/i18n.js";
import { ALT, FORKS } from "../data/content.js";
import { S, esc, fmt, memberIds, nameOf } from "../core/base.js";
import { lens, mAlt, stageTiers, total } from "../rules/route.js";
import { ICON } from "./icons.js";
import { lookOf } from "./render.js";
import { portrait } from "./portraits.js";
/* ============================== THE ROUTE MAP ==============================
   The team menu's route, drawn as the climb itself (the owner's choice, T17 of the redesign, 2026-12-19): a dotted
   rope from base camp up to the summit, the camps on it, one dot per question (gold once climbed), both climbers'
   faces at the question they are on and a hook beside the dot where one is clipped. Read top to bottom, as the
   mountain stands: summit first. */
export function routeMap(t) {
  const e = t.exp,
    L = lens(e),
    tot = total(e),
    at = e.pitch,
    hooks = e.hooks || [];
  // my face first, with the gold ring; the partner's tucked behind it
  const ids = memberIds(t).sort((a, b) => (b === S.uid) - (a === S.uid));
  const faces = () =>
    `<span class="rfaces">${ids.map(id => `<img src="${portrait(lookOf(t, id))}" alt="" title="${esc(nameOf(id))}"${id === S.uid ? ' class="me"' : ""}>`).join("")}</span>`;
  const dot = i =>
    `<div class="rp ${i < at ? "done" : i === at ? "now" : ""}">${i === at ? faces() : '<i class="dot"></i>'}${hooks.includes(i + 1) ? `<span class="hk" title="${tt("hook")}">${ICON.hook}</span>` : ""}</div>`;
  // a stop: i is the pitch it stands at (-1 while the way to it isn't chosen yet). The faces stand on the question
  // being climbed, so a stop shows them only once the summit is reached
  const stop = (icon, name, alt, i) => {
    const top = i === at && at === tot,
      held = e.anchor === i && i > 0 ? ` · ${tt("falls stop here")}` : "";
    return `<div class="rs${top ? " here" : ""}"><i class="ic">${top ? faces() : icon}</i><b>${name}</b><small>${fmt(alt)} m${held}</small></div>`;
  };
  // a stage's questions, drawn from its last down to its first so the rope climbs upwards
  const stage = (s, start) => {
    const n = stageTiers(e, s, s ? "A" : undefined).length,
      name = s ? tt(FORKS[s - 1].A.name) : tt("Approach");
    let h = "";
    for (let i = start + n - 1; i >= start; i--) h += dot(i);
    return `<div class="rg"><span class="rn">${name}</span>${h}</div>`;
  };
  const c1 = L[0],
    c2 = L[0] + (L[1] || 0);
  return `<div class="rmap">
    ${stop(ICON.flag, tt("Summit"), mAlt(e, ALT.top), e.choice[1] ? tot : -1)}${stage(2, c2)}
    ${stop(ICON.tent, tt("Camp II"), mAlt(e, ALT.c2), e.choice[0] ? c2 : -1)}${stage(1, c1)}
    ${stop(ICON.tent, tt("Camp I"), mAlt(e, ALT.c1), c1)}${stage(0, 0)}
    ${stop(ICON.tent, tt("Base camp"), mAlt(e, ALT.base), 0)}</div>`;
}
