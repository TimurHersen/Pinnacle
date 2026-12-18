import { LANG, tt, upper } from "../core/i18n.js";
import { ALT, FORKS, MAPS } from "../data/content.js";
import { S, asset, esc, fmt, memberIds, nameOf, now, partnerId, toast } from "../core/base.js";
import { GOALS, MT, ascentStars, fmtDur, goalsOf, mAlt, needsChoice, stageTiers } from "../rules/route.js";
import { BONUS } from "../rules/actions.js";
import { TV } from "./lobby.js";
import { ICON, stars } from "./icons.js";
import { lookOf } from "./render.js";
import { portrait } from "./portraits.js";
import { campState, drawAt } from "../rules/camp.js";
import { frameQ } from "./panels.js";
import { PF } from "./title.js";
import { FX, TOPY } from "../scene/state.js";
import { C, R0, hash } from "../scene/pixels.js";
import { ART } from "../scene/art.js";
import { SX } from "../scene/cliff.js";
import { LOOK, boxOf } from "../scene/climber-art.js";
import { pennant } from "../scene/camp-art.js";
import { paintView } from "../scene/paint.js";
// at camp: a row of cards, the extra gear. Each climber taps one, their face shows on it; the same piece is taken,
// two different ones are drawn between (js/rules/camp.js, shown by js/ui/camp-draw.js)
export function campView(t) {
  const r = t.round,
    s = r.stage ?? needsChoice(t.exp),
    F = FORKS[s],
    votes = r.votes || {},
    ids = memberIds(t),
    solo = ids.length < 2,
    drawing = !!r.draw;
  const faces = k =>
    ids
      .filter(i => votes[i]?.bonus === k)
      .map(
        i => `<img class="cpface ${i === S.uid ? "me" : ""}" src="${portrait(lookOf(t, i))}" alt="${esc(nameOf(i))}">`
      )
      .join("");
  const card = k =>
    `<button class="route ${votes[S.uid]?.bonus === k ? "sel" : ""} ${drawing && r.draw.o.includes(k) ? "indraw" : ""}" data-camp="${k}" ${TV() || drawing ? "disabled" : ""}><i class="gslot"><img class="gimg" src="${asset(`assets/ui/gear-${k === "scout" ? "hint" : k}.png`)}" alt=""></i><h4>${BONUS[k].name}</h4><span>${BONUS[k].desc}</span><span class="votes cpfaces">${faces(k)}</span></button>`;
  const n = stageTiers(t.exp, s + 1, "A").length;
  return frameQ(
    t,
    `<div class="qhead"><span>${tt(F.camp)} · ${fmt(mAlt(t.exp, s ? ALT.c2 : ALT.c1))} m</span></div>
   <div class="qtitle">${tt("Rest at {camp}", { camp: tt(F.camp) })}</div>
   <p class="qsub">${tt("Camp is up and your gear is restocked. Pick one extra piece of gear for the {n} pitches to {next}.", { n, next: tt(F.next) })}</p>
   <div class="clabel">${tt("Extra gear")}</div><div class="routes bonus${drawing ? " drawing" : ""}">${card("hook")}${card("chalk")}${card("scout")}</div>
   <p class="campline" id="campLine" role="status">${TV() ? tt("Choose on your phones.") : campLine(t, solo)}</p>`
  );
}
// the line under the gear: what the choice waits on (the seconds left are kept up to date by js/ui/camp-draw.js)
export function campLine(t, solo = memberIds(t).length < 2) {
  const st = campState(t, now()),
    pid = partnerId(t),
    pn = pid ? esc(nameOf(pid)) : "",
    mine = (t.round.votes || {})[S.uid]?.bonus;
  if (st.kind === "draw") {
    const d = st.draw;
    return drawAt(d, now() - d.at).landed
      ? tt("{gear} it is!", { gear: BONUS[d.o[d.w]].name })
      : tt("Different picks: drawing one of the two…");
  }
  if (st.kind === "differ") return tt("Different picks: drawing one of the two…");
  if (st.kind === "pick") return tt("{gear} it is!", { gear: BONUS[st.k].name });
  if (st.kind === "wait")
    return mine
      ? `${tt("Waiting for {name} to pick…", { name: pn })} <b class="campleft">${Math.ceil(st.left / 1000)}</b>`
      : tt("{name} picked {gear}. Tap the same to agree, or another to draw for it.", {
          name: pn,
          gear: BONUS[(t.round.votes || {})[st.by].bonus].name
        });
  return solo
    ? tt("Tap a piece of gear to take it.")
    : tt("Both tap a piece. Pick different ones and it's drawn between them.");
}
// the end of the expedition: the summit, how the team climbed (a grade in stars, the numbers behind it), and a way
// to tell someone
export function summitView(t) {
  const e = t.exp,
    st = e.run || {},
    two = memberIds(t).length > 1;
  const via = [FORKS[0][e.choice[0]]?.name, FORKS[1][e.choice[1]]?.name]
    .filter(Boolean)
    .map(x => tt(x))
    .join(tt(" and "));
  const cell = (k, v) => `<div class="scell"><b>${v}</b><span>${k}</span></div>`;
  const grade = ["", tt("Made it to the top"), tt("A solid climb"), tt("A clean ascent")][ascentStars(st)],
    g = st.g ?? goalsOf(st);
  return frameQ(
    t,
    `<div class="qhead"><span>${tt("Summit")} · ${fmt(mAlt(e, ALT.top))} m · ${tt("Expedition {n}", { n: e.n })}</span></div>
   <div class="qtitle">${e.daily ? tt("Daily climb done!") : tt("Top of {m}!", { m: esc(MT(e).name) })}</div>
   ${e.daily ? `<p class="qsub">${esc(MT(e).name)}${st.ms ? " · " + fmtDur(st.ms) : ""}. ${tt("Today's fastest:")}</p><div class="lbbox" id="lbDailyTop"></div>` : ""}
   <div class="grade">${stars(st)}<b>${grade}</b>${st.best ? `<span class="chip0 new">${tt("New team best")}</span>` : ""}</div>
   <div class="goals">${GOALS.map(G => `<span class="${g & G.b ? "on" : ""}">${g & G.b ? ICON.star : ICON.starOff}${G.name}</span>`).join("")}</div>
   ${st.newStars > 0 && !e.daily ? `<p class="note">${st.newStars === 1 ? tt("A new star on {m}.", { m: esc(MT(e).name) }) : tt("{n} new stars on {m}.", { n: st.newStars, m: esc(MT(e).name) })}</p>` : ""}
   ${via ? `<p class="qsub">${tt("By way of {via}.", { via: esc(via) })}</p>` : ""}
   ${st.mapDone != null ? `<div class="result good">${ICON.flag}<div><b>${tt("{map} complete!", { map: esc(MAPS[st.mapDone].name) })}</b><span>${MAPS[st.mapDone + 1] ? tt("The map joins your collection, and {map} is open.", { map: esc(MAPS[st.mapDone + 1].name) }) : tt("Every map is in your collection. You've climbed them all.")}</span></div></div>` : ""}
   <div class="sgrid">${cell(tt("Right"), `${st.right || 0}/${st.q || 0}`)}${two ? cell(tt("In sync"), st.synced || 0) + cell(tt("Rope jerks"), st.jerks || 0) : ""}${cell(tt("Hooks held"), st.slips || 0)}${cell(tt("Falls"), st.falls || 0)}${st.ms ? cell(tt("Time"), fmtDur(st.ms)) : ""}</div>
   ${TV() ? `<p class="note">${tt("Press Back to the map on a phone for another climb.")}</p>` : `<div class="actions"><button class="btn rope" id="newExpBtn">${tt("Back to the map")}</button><button class="btn" id="shareBtn">${tt("Share")}</button></div>`}`
  );
}
/* The summit card: a picture to share, drawn in the game's own pixel art at 270 by 338 and scaled up 4x (a 1080 by
   1352 portrait, the shape social feeds show whole): the valley below, the snowy top with the team's pennant, both
   climbers cheering on it, the mountain's name, the grade in stars and the numbers, and the game's name. */
function summitCard(t) {
  const e = t.exp,
    st = e.run || {},
    m = MT(e),
    W = 270,
    H = 338,
    c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  // sky, and the valley painting's lower half as the view below
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#2e5da8");
  sky.addColorStop(0.55, "#8fb8e0");
  sky.addColorStop(1, "#d9e6f0");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  if (ART.valley) {
    // (the painting's foot, as wide as it fits: a wide, short backdrop is cut to the card's shape from its middle)
    const V = ART.valley,
      sh = Math.min(V.height, Math.round((V.width * (H - 150)) / W)),
      sw = Math.round((sh * W) / (H - 150));
    g.drawImage(V, (V.width - sw) >> 1, V.height - sh, sw, sh, 0, 150, W, H - 150);
  }
  // the top: a snowy peak rising from the bottom of the card, its tip in the middle
  const tipX = W >> 1,
    tipY = 200;
  for (let y = tipY; y < H; y++) {
    const half = Math.round((y - tipY) * 0.95 + 3);
    for (let x = tipX - half; x <= tipX + half; x++) {
      const d = (x - tipX) / (half || 1);
      g.fillStyle =
        y - tipY < 14 + Math.abs(d) * 6
          ? d < -0.2
            ? "#e8eef4"
            : "#ffffff"
          : d < -0.3
            ? "#7c8698"
            : d < 0.25
              ? "#9aa4b6"
              : "#5e687a";
      if (y - tipY >= 14 + Math.abs(d) * 6 && hash(x >> 2, y >> 2) < 0.12) g.fillStyle = "#4a5262";
      g.fillRect(x, y, 1, 1);
    }
  }
  // (when the climb is on screen at the summit, as it is when they share, the card shows that very view instead:
  // the real summit, with the team cheering on it)
  if (FX.cv && FX.focus === "summit" && FX.exp) {
    const v = document.createElement("canvas");
    v.width = W;
    v.height = 214;
    const vg = v.getContext("2d");
    vg.imageSmoothingEnabled = false;
    const keep = FX.g,
      shake = FX.shake;
    FX.g = vg;
    FX.shake = 0;
    try {
      paintView(performance.now() / 1000, { y: TOPY - 14, my: 107 }, R0(W / 2 - (SX - 10)), W, 214);
    } finally {
      FX.g = keep;
      FX.shake = shake;
    }
    g.drawImage(v, 0, 98);
  } else {
    const F = pennant(15, 9, C.red, "summit");
    g.fillStyle = "#0a0d17";
    g.fillRect(tipX + 20, tipY - 30, 2, 32);
    g.fillStyle = "#c7ccd4";
    g.fillRect(tipX + 20, tipY - 30, 1, 32);
    g.drawImage(F[1], tipX + 22, tipY - 31);
    [
      [LOOK.me, -26],
      [LOOK.mate, 4]
    ].forEach(([L, dx], k) => {
      const A = L.art,
        fr = A && A.ready && A.clips.cheer ? A.clips.cheer[k ? 5 : 2] : null;
      if (!fr) return;
      const b = boxOf(fr);
      g.drawImage(fr, tipX + dx - ((b.x0 + b.x1) >> 1), tipY + 6 - b.y1);
    });
  }
  // the words: a dark panel at the top
  g.fillStyle = "rgba(10,13,23,.82)";
  g.fillRect(0, 0, W, 96);
  g.fillStyle = "#f2b233";
  g.fillRect(0, 96, W, 2);
  const big = (txt, y, col, k) => {
    const w = PF.width(txt) * k,
      x = (W - w) >> 1,
      cv = document.createElement("canvas");
    cv.width = PF.width(txt) + 2;
    cv.height = 7;
    PF.draw(cv.getContext("2d"), txt, 0, 0, col, "#05080f");
    g.drawImage(cv, 0, 0, cv.width, cv.height, x, y, cv.width * k, cv.height * k);
  };
  big(tt("SUMMIT!"), 10, "#f2b233", 4);
  big(m.name.toUpperCase(), 38, "#efe3c4", 2); // (a name: English capitals in any language)
  const n = ascentStars(st),
    sx = (W - 3 * 20) >> 1;
  for (let i = 0; i < 3; i++) {
    const on = i < n;
    g.fillStyle = on ? "#f2b233" : "#4a5262";
    for (const [x, y, w, h] of [
      [8, 0, 2, 3],
      [6, 3, 6, 2],
      [0, 5, 18, 2],
      [2, 7, 14, 2],
      [4, 9, 10, 2],
      [3, 11, 5, 3],
      [10, 11, 5, 3],
      [2, 14, 3, 2],
      [13, 14, 3, 2]
    ])
      g.fillRect(sx + i * 20 + x, 56 + y, w, h);
  }
  const f = st.falls || 0;
  big(
    `${tt("{r} OF {q} RIGHT", { r: st.right || 0, q: st.q || 0 })}  ${f === 1 ? tt("1 FALL") : tt("{n} FALLS", { n: f })}${st.ms ? "  " + upper(fmtDur(st.ms)) : ""}`,
    78,
    "#c7ccd4",
    1
  );
  // the game's name along the bottom
  g.fillStyle = "rgba(10,13,23,.82)";
  g.fillRect(0, H - 26, W, 26);
  big("PINNACLE", H - 21, "#f2b233", 2);
  big(tt("SAME ROPE. SAME ANSWER."), H - 8, "#efe3c4", 1);
  const out = document.createElement("canvas");
  out.width = W * 4;
  out.height = H * 4;
  const og = out.getContext("2d");
  og.imageSmoothingEnabled = false;
  og.drawImage(c, 0, 0, W * 4, H * 4);
  return out;
}
export async function shareSummit() {
  const t = S.team;
  if (!t) return;
  const st = t.exp.run || {},
    f = st.falls || 0;
  const text = tt("We stood on top of {m} ({label}) in Pinnacle: {r} of {q} questions right, {falls}{time}.", {
      m: MT(t.exp).name,
      label: MT(t.exp).label.toLocaleLowerCase(LANG),
      r: st.right || 0,
      q: st.q || 0,
      falls: f === 1 ? tt("1 fall") : tt("{n} falls", { n: f }),
      time: st.ms ? ", " + fmtDur(st.ms) : ""
    }),
    url = location.origin + location.pathname;
  // the picture, where the browser can share files (most phones); otherwise it's saved, and the text copied
  let file = null;
  try {
    const card = summitCard(t),
      blob = await new Promise(r => card.toBlob(r, "image/png"));
    if (blob) file = new File([blob], "pinnacle-summit.png", { type: "image/png" });
  } catch (e) {}
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Pinnacle", text: text + " " + url });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  if (navigator.share && !file) {
    try {
      await navigator.share({ title: "Pinnacle", text, url });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  if (file) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  try {
    await navigator.clipboard.writeText(text + " " + url);
    toast(file ? tt("Picture saved, text copied") : tt("Copied, ready to paste"));
  } catch (e) {
    toast(file ? tt("Picture saved") : text);
  }
}
