import { tt } from "../core/i18n.js";
import { MAPS, MOUNTAINS } from "../data/content.js";
import { S, esc, memberIds } from "../core/base.js";
import { starsOf } from "../rules/route.js";
import { progress, stopState } from "../rules/progress.js";
import { roadOf } from "../rules/road.js";
import { ICON, starRow } from "./icons.js";
import { TV } from "./lobby.js";
import { ptag } from "./render.js";
/* the map's stop cards, one on each mountain, from js/rules/progress.js alone, so they always agree with the road and
   the jeep. Only the next stop has a full card: its name, "Next stop" (or the summit), a bobbing marker; it's the
   loudest thing on the map. A stop climbed is a small flag with its stars, its name shown on hover or when picked.
   A stop behind the team that it never climbed (a team from the old forked trails) is the same, without the flag's
   colour. A stop further on is a small grey lock with no name. Every stop opens its summit card (js/ui/summit-card.js):
   a locked one says what opens it. */
export function pinsHtml(t, mi, shape) {
  const road = roadOf(mi, shape),
    A = MAPS[mi].art[shape],
    P = progress(t, mi),
    votes = t.round.votes || {},
    ids = memberIds(t);
  return road.order
    .map(k => {
      const m = MOUNTAINS[k],
        [x, y] = road.pin[k],
        s = stopState(t, k),
        cls = { done: "dn", next: "nx", open: "op", locked: "lk" }[s],
        open = s !== "locked",
        here = k === P.at,
        sel = votes[S.uid]?.mtn === k || S.mapPop === k,
        tags = ids
          .filter(i => votes[i]?.mtn === k)
          .map(i => `<em class="${i === S.uid ? "me" : ""}">${ptag(t, i)}</em>`)
          .join(""),
        label =
          s === "next"
            ? m.final
              ? `${ICON.flag} ${tt("Summit")}`
              : tt("Next stop")
            : s === "locked"
              ? ""
              : m.final
                ? `${ICON.flag} ${tt("Summit")}`
                : "",
        aria =
          (open ? m.name : tt("Locked mountain")) +
          ", " +
          { done: tt("climbed"), next: tt("next stop"), open: tt("behind you"), locked: tt("further along the road") }[
            s
          ];
      const plate =
        s === "locked"
          ? ""
          : `<span class="wplate"><b lang="en">${esc(m.name)}</b>${label ? `<small>${label}</small>` : ""}${s === "done" ? starRow(starsOf(t, k)) : ""}${tags ? `<span class="wtags">${tags}</span>` : ""}</span>`;
      return `<button class="wpin d${m.diff} ${cls} ${sel ? "sel" : ""} ${here ? "here" : ""} ${m.final ? "fin" : ""} ${y < A.h * 0.3 ? "low" : ""}" data-mtn="${k}" style="left:${(100 * x) / A.w}%;top:${(100 * y) / A.h}%" ${TV() ? "disabled" : ""} aria-label="${esc(aria)}"><span class="wflag" aria-hidden="true"></span>${plate}</button>`;
    })
    .join("");
}
