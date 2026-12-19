import { LANG, quizText, tt } from "../core/i18n.js";
import { QUIZ_THEME } from "../data/quiz.js";
import { S, asset, esc, fmt, memberIds, nameOf, now, partnerId, say } from "../core/base.js";
import { MAX_GAP, MT, altOf, capOf, lens, needsChoice, posOf, total } from "../rules/route.js";
import { EVENTS, LETTERS, quizById } from "../rules/questions.js";
import { canHook } from "../rules/actions.js";
import { TV } from "./lobby.js";
import { ICON } from "./icons.js";
import { lookOf, panelArt, pitchLabel, ptag, tierMarks } from "./render.js";
import { portrait } from "./portraits.js";
import { reportHtml } from "./report.js";
import { teamStatusHtml } from "./climb-hud.js";
import { showFeedback } from "./climb-feedback.js";
import { LS } from "../core/store.js";
import { roundPts, summitPts } from "../rules/points.js";
import { RM } from "../scene/state.js";
/* FLIP: an element that stays from one render to the next (the question, each answer) is measured before and after,
   and eased from its old place to its new one, so nothing jumps when the cards around it change */
export function flipFirst(root) {
  const m = {};
  root.querySelectorAll(".qtext,.qopt,.qhead").forEach((e, i) => {
    m[(e.dataset.i ?? "") + e.className.split(" ")[0] + i] = e.getBoundingClientRect().top;
  });
  return m;
}
export function flipLast(root, m) {
  if (RM.matches) return;
  root.querySelectorAll(".qtext,.qopt,.qhead").forEach((e, i) => {
    const k = (e.dataset.i ?? "") + e.className.split(" ")[0] + i;
    if (m[k] == null) return;
    const dy = m[k] - e.getBoundingClientRect().top;
    if (Math.abs(dy) < 1) return;
    e.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], {
      duration: 320,
      easing: "cubic-bezier(.22,1,.36,1)"
    });
  });
}
export function frameQ(t, main) {
  return `<div class="qwrap">${panelArt(t)}<div class="qmain">${main}</div></div>`;
}
export function readyView(t) {
  const solo = memberIds(t).length < 2;
  const m = MT(t.exp);
  return frameQ(
    t,
    `<div class="qhead"><span>${tt("Expedition {n}", { n: t.exp.n })} · ${esc(tt(QUIZ_THEME))}</span></div>
   <div class="qtitle">${esc(m.name)}</div>
   <p class="qsub">${tt("From base camp at {a} m to the summit at {b} m, one question per pitch.", { a: fmt(m.alt.base), b: fmt(m.alt.top) })}</p>
   ${solo ? `<p class="note">${tt("Your partner joins with the invite link or the code <strong>{code}</strong>. Climbing alone works too.", { code: esc(t.code) })}</p>` : ""}
   <div class="actions"><button class="btn rope" id="goBtn">${tt("Start the climb")}</button>${solo ? `<button class="btn" id="inviteBtn">${tt("Invite partner")}</button>` : ""}</div>`
  );
}
// where the rope stands between you and your partner, as a tag: level, or how far ahead or behind you are
function gapTag(t) {
  const e = t.exp,
    pid = partnerId(t);
  if (!pid) return "";
  const g = posOf(e, S.uid) - posOf(e, pid),
    full = Math.abs(g) >= MAX_GAP;
  return `<span class="role ${full ? "lead" : "belay"}" title="${tt("You're roped together: at most {n} pitches apart.", { n: MAX_GAP })}">${g === 0 ? tt("Level") : g > 0 ? tt("{n} ahead", { n: Math.abs(g) }) : tt("{n} behind", { n: Math.abs(g) })}${full ? " · " + tt("rope tight") : ""}</span>`;
}
// the answers sit two by two (the redesign's question panel); when any answer is long, one under another instead, so
// no answer wraps onto three lines (8% of questions have one over 22 characters, and Turkish often runs longer).
// "long" is for a phone's narrow columns, "xlong" for a desktop's wider ones (css/climb-answers.css)
const qoptsClass = q => {
  const n = Math.max(...q.o.map(o => String(o).length));
  return "qopts" + (n > 22 ? " long" : "") + (n > 34 ? " xlong" : "");
};
// the big screen's question: the same, with nothing to press and both climbers' progress under it
function tvAnswerView(t) {
  const r = t.round,
    q = quizText(quizById(r.qid)),
    e = t.exp,
    cut = r.cut || [];
  if (now() < r.startedAt)
    return frameQ(
      t,
      `<div class="qhead"><span>${pitchLabel(e, e.pitch)}</span></div>
   <div class="getready"><div><div class="qtitle">${esc(tt(q.cat))}</div>${tierMarks(q.tier)}</div><div class="count" id="count" aria-hidden="true"></div></div>
   <p class="qsub">${tt("Answer on your phones. Right answers climb; stay within {n} pitches of each other.", { n: MAX_GAP })}</p>`
    );
  const opts = r.order
    .map(
      (k, i) =>
        `<div class="qopt ${cut.includes(i) ? "cut" : ""}"><b>${LETTERS[i]}</b><span>${esc(q.o[k])}</span></div>`
    )
    .join("");
  return frameQ(
    t,
    `<div class="qhead"><span>${pitchLabel(e, e.pitch)} · ${esc(tt(q.cat))}</span><span class="qtime" id="qtime"></span></div>
   <div class="qtext">${esc(q.q)}</div><div class="${qoptsClass(q)}">${opts}</div>
   ${r.scout ? `<div class="hint"><b>${tt("Hint")}:</b> ${esc(q.hint)}</div>` : ""}${r.hook ? `<div class="hooked">${ICON.hook}<span><b>${tt("{name} clipped a hook at {alt} m.", { name: esc(S.names[r.hookBy] || tt("A climber")), alt: fmt(altOf(e, r.hookAt ?? e.pitch)) })}</b> ${tt("Falls from there or above stop at it.")}</span></div>` : ""}
   <div class="qfoot"><span class="note" id="partnerTxt"></span></div><div class="timer"><i id="timerBar"></i></div>`
  );
}
// (the big screen tells each climber's result about them, not to them; the Turkish phrases are already neutral)
const third = s =>
  LANG !== "en"
    ? String(s)
    : String(s)
        .replace(/\byou were\b/g, "they were")
        .replace(/\bYou keep\b/g, "They keep")
        .replace(/\bYour partner\b/g, "Their partner")
        .replace(/\byou\b/g, "them");
export function answerView(t, mine) {
  if (TV()) return tvAnswerView(t);
  const r = t.round,
    q = quizText(quizById(r.qid)),
    e = t.exp,
    ids = memberIds(t),
    solo = ids.length < 2,
    cut = r.cut || [],
    pos = posOf(e, S.uid),
    pid = partnerId(t);
  const gap = pid ? pos - posOf(e, pid) : 0,
    atCap = pos >= capOf(e) && pid && gap > 0;
  // the count before the clock starts: what the question is about and how hard, so both are ready together
  const pn = esc(nameOf(pid)),
    brief = solo
      ? tt("Answer right to climb a pitch.")
      : atCap
        ? tt("You're waiting on the ledge for {name}. Help them up: talk it over on the radio.", { name: pn })
        : gap >= MAX_GAP
          ? tt("The rope is tight: you can't climb until {name} catches up. Help them get this one right.", {
              name: pn
            })
          : gap <= -MAX_GAP
            ? tt("The rope is tight: {name} can't climb until you catch up.", { name: pn })
            : tt("Answer right to climb. Stay within {n} pitches of each other.", { n: MAX_GAP });
  if (now() < r.startedAt)
    return frameQ(
      t,
      `<div class="qhead"><span>${pitchLabel(e, pos)}</span>${gapTag(t)}</div>
   <div class="getready"><div><div class="qtitle">${esc(tt(q.cat))}</div>${tierMarks(q.tier)}</div><div class="count" id="count" aria-hidden="true"></div></div>
   ${r.ev ? `<div class="wev ${r.ev}"><b>${EVENTS[r.ev].name}</b> ${esc(EVENTS[r.ev].text.split(": ")[1] || "")}</div>` : ""}<p class="qsub">${brief}</p>`
    );
  const sel = mine ? mine.choice : S.local.choice;
  const opts = r.order
    .map(
      (k, i) =>
        `<button class="qopt ${cut.includes(i) ? "cut" : ""} ${sel === i ? "sel" : ""}" data-i="${i}" ${cut.includes(i) || mine ? "disabled" : ""}><b>${LETTERS[i]}</b><span>${esc(q.o[k])}</span></button>`
    )
    .join("");
  // the gear, one button each, for either climber at any time while the question is open: a hook, chalk, the scout;
  // each a pixel-art item in a pack slot, its count on the corner and its name below
  const gearImg = k => `<i class="gslot"><img class="gimg" src="${asset(`assets/ui/gear-${k}.png`)}" alt=""></i>`;
  const hookHere = (e.hooks || []).includes(pos) && pos > (e.anchor || 0);
  // the gear asks to be noticed: the row bobs until this player has used any of it, and a piece glows when it
  // would help now: the hint on a hard question, the hook when a fall would cost two pitches or more
  const below = Math.max(e.anchor || 0, ...(e.hooks || []).filter(h => h <= pos)),
    nudgeHook = !hookHere && canHook(e, S.uid) && pos - below >= 2,
    nudgeHint = q.tier >= 3 && e.scout > 0 && !r.scout;
  const gear = `<div class="qgear ${LS.get("gearUsed", false) ? "" : "fresh"}">
    <button class="gbtn ${hookHere ? "on" : ""} ${nudgeHook ? "nudge" : ""}" id="hookBtn" aria-label="${hookHere ? tt("A hook is clipped here") : tt("Clip a hook here, {n} left", { n: e.rope })}" title="${tt("Clip a hook into the wall where you hang: a fall then stops here, not at the last camp")}" ${canHook(e, S.uid) ? "" : "disabled"}>${gearImg("hook")}<span>${hookHere ? tt("Clipped") : tt("Hook")}</span><b>${e.rope}</b></button>
    <button class="gbtn" id="chalkBtn" aria-label="${tt("Chalk, {n} left", { n: e.chalk })}" title="${tt("Chalk: wipes out two wrong answers")}" ${e.chalk > 0 && !r.cut && r.order.length > 3 ? "" : "disabled"}>${gearImg("chalk")}<span>${tt("Chalk")}</span><b>${e.chalk}</b></button>
    <button class="gbtn ${nudgeHint ? "nudge" : ""}" id="scoutBtn" aria-label="${tt("Hint, {n} left", { n: e.scout })}" title="${tt("Hint: a clue for this question")}" ${e.scout > 0 && !r.scout ? "" : "disabled"}>${gearImg("hint")}<span>${tt("Hint")}</span><b>${e.scout}</b></button></div>`;
  const hint = r.scout
    ? `<div class="hint"><b>${r.free ? tt("Calm spell, a free hint") : tt("Hint")}:</b> ${esc(q.hint)}</div>`
    : "";
  const ev =
    r.ev && r.ev !== "calm"
      ? `<div class="wev ${r.ev}"><b>${EVENTS[r.ev].name}</b> ${esc(EVENTS[r.ev].text.split(": ")[1] || "")}</div>`
      : "";
  const hkAlt = fmt(altOf(e, r.hookAt ?? pos)),
    hooked = r.hook
      ? `<div class="hooked">${ICON.hook}<span><b>${r.hookBy === S.uid ? tt("You clipped a hook at {alt} m.", { alt: hkAlt }) : tt("{name} clipped a hook at {alt} m.", { name: esc(nameOf(r.hookBy)), alt: hkAlt })}</b> ${(r.hookAt ?? pos) <= pos ? tt("A fall now stops there.") : tt("It is above you: it catches you once you are past it.")}</span></div>`
      : "";
  const tight =
    !solo && (gap >= MAX_GAP || atCap)
      ? `<div class="hooked tight">${ICON.rope}<span><b>${atCap ? tt("You're at the ledge.") : tt("The rope is tight.")}</b> ${tt("You can't climb until {name} catches up.", { name: pn })}</span></div>`
      : "";
  return frameQ(
    t,
    `<div class="qhead"><span>${pitchLabel(e, pos)} · ${esc(tt(q.cat))}</span>${gapTag(t)}</div>
   <div class="qtext">${esc(q.q)}</div><div class="${qoptsClass(q)}">${opts}</div>
   ${mine ? lockedLine(t) : `<div class="qtap">${tt("Tap your answer again to lock it in")}</div>`}
   <div class="cq-time"><span>${tt("Time left:")}</span> <span class="qtime" id="qtime"></span></div>
   ${ev}${hint}${hooked}${tight}
   <div class="qfoot">${gear}${mine ? `<div class="wait">${tt("Locked in:")} <strong>${mine.choice == null ? tt("no answer") : LETTERS[mine.choice]}</strong></div>` : `<button class="btn rope" id="lockBtn" ${sel == null ? "disabled" : ""}>${tt("Lock in")}</button>`}<span class="note" id="partnerTxt"></span></div>
   <div class="timer"><i id="timerBar"></i></div><div class="cq-team" id="cqTeam">${teamStatusHtml(t)}</div>`
  );
}
// under the answers once this climber has locked in: that it is in, and who the round still waits for (the owner,
// T14 of the redesign, 2026-12-18)
function lockedLine(t) {
  const pid = partnerId(t),
    wait = pid && !S.answers[pid];
  return `<div class="qwait${wait ? " on" : ""}" role="status"><i aria-hidden="true">✓</i>${wait ? tt("Locked in · waiting for {name}…", { name: esc(S.names[pid] || nameOf(pid)) }) : tt("Locked in")}</div>`;
}
// how a round went for one climber, in words: [tone, icon, headline, detail]
function outcomeOf(t, id, o) {
  const x = (o.pl || {})[id] || {},
    e = t.exp,
    pid = memberIds(t).find(i => i !== id),
    you = id === S.uid,
    mate = pid ? esc(you ? nameOf(pid) : tt("their partner")) : "",
    L = lens(e);
  const where = p =>
      p === 0
        ? tt("base camp")
        : p === L[0]
          ? tt("Camp I")
          : L[1] && p === L[0] + L[1]
            ? tt("Camp II")
            : (e.hooks || []).includes(p)
              ? tt("the hook at {alt} m", { alt: fmt(altOf(e, p)) })
              : `${fmt(altOf(e, p))} m`,
    no = x.none ? tt("No answer") : tt("Wrong");
  if (x.held)
    return [
      "warn",
      ICON.rope,
      tt("Right, but the rope holds you."),
      tt("{n} pitches ahead is as far as it goes. Wait for {name} to catch up.", { n: MAX_GAP, name: mate })
    ];
  if (x.ok && x.to > x.from)
    return ["good", ICON.up, tt("Right! Up a pitch."), tt("Up to {alt} m.", { alt: fmt(altOf(e, x.to)) })];
  if (x.ok)
    return [
      "good",
      ICON.tent,
      tt("Right! Waiting on the ledge."),
      tt("{name} still has to get here.", { name: mate || tt("Your partner") })
    ];
  if (x.caught) return ["warn", ICON.hook, tt("{no}, but the hook held.", { no }), tt("You keep your height.")];
  if (x.roped)
    return [
      "bad",
      ICON.rope,
      tt("{no}. The rope caught you.", { no }),
      tt("Fell to {where}, {n} pitches below {name}.", { where: where(x.to), n: MAX_GAP, name: mate })
    ];
  if (x.hooked)
    return ["bad", ICON.hook, tt("{no}. Caught by a hook.", { no }), tt("Fell to {where}.", { where: where(x.to) })];
  if (x.to < x.from)
    return [
      "bad",
      ICON.anchor,
      tt("{no}. Off the wall!", { no }),
      tt("No hook below you: fell to {where}.", { where: where(x.to) })
    ];
  return [
    "bad",
    ICON.anchor,
    tt("{no}. No way up this time.", { no }),
    tt("You were already at {where}.", { where: where(x.to) })
  ];
}
// what this round earned this climber, under the result (js/rules/points.js keeps the points)
function ptsLine(t, o) {
  if (typeof roundPts !== "function" || !t.members[S.uid]) return "";
  const g = roundPts(t, S.uid, o),
    top = o.arrived === "summit" && t.exp.m && !t.exp.daily ? summitPts(t.exp.m) : 0;
  if (!g && !top) return "";
  return `<p class="ptsgain">${g ? tt("+{n} points", { n: g }) : ""}${g && top ? " · " : ""}${top ? tt("+{n} for the summit", { n: top }) : ""}</p>`;
}
export function revealView(t) {
  const r = t.round,
    o = r.result || {},
    q = quizText(quizById(r.qid)),
    e = t.exp,
    ids = memberIds(t),
    sus = S.sus === r.id,
    picks = o.picks || {},
    mine = (o.pl || {})[S.uid] || {},
    pid = partnerId(t);
  const atCamp = needsChoice(e) >= 0,
    atTop = !atCamp && e.pitch >= total(e),
    canAnchor = false;
  // (for the beat before the result, both answers show as picked, and nothing says yet which was right)
  const opts = r.order
    .map((k, i) => {
      const who = ids.filter(id => picks[id] === i),
        // (each climber who picked it: their round face on the climb's card, css/climb-answers.css; the name tag
        // elsewhere)
        tags = who
          .map(
            id =>
              `<em class="${id === S.uid ? "lead" : "belay"}" title="${esc(S.names[id] || nameOf(id))}"><img class="qface" src="${portrait(lookOf(t, id))}" alt=""><span>${ptag(t, id)}</span></em>`
          )
          .join("");
      return `<div class="qopt ${sus ? (who.length ? "sel" : "") : i === o.right ? "right" : who.length ? "wrong" : ""}"><b>${LETTERS[i]}</b><span>${esc(q.o[k])}</span>${tags}</div>`;
    })
    .join("");
  const head = `<div class="qhead"><span>${pitchLabel(e, mine.from ?? e.pitch)} · ${esc(tt(q.cat))}</span>${!sus && o.jerk ? `<span class="jerk">${tt("ROPE JERK!")}</span>` : ""}</div>
   <div class="qtext">${esc(q.q)}</div><div class="${qoptsClass(q)}">${opts}</div>`;
  // (the beat before the result: a word that gives nothing away, and only mentions the rope when it does hold someone)
  if (sus)
    return frameQ(
      t,
      head +
        `<div class="result wait"><div><b class="dots">${o.jerk ? tt("The rope goes tight") : tt("Testing the holds")}</b></div></div>`
    );
  // (shown as the climb starts, so an arrival is told as the push to it: the scene then shows them getting there)
  let oc =
    o.arrived === "summit"
      ? ["good", ICON.flag, tt("Both right! Up to the summit."), ""]
      : o.arrived
        ? ["good", ICON.tent, tt("Both right! Up to {camp}.", { camp: tt(o.arrived) }), ""]
        : outcomeOf(t, S.uid, o);
  if (TV()) {
    const rows = o.arrived
      ? `<div class="result ${oc[0]}">${oc[1]}<div><b>${oc[2]}</b><span>${o.arrived === "summit" ? tt("The summit is in reach.") : tt("Camp tonight.")}</span></div></div>`
      : ids
          .map(id => {
            const c = outcomeOf(t, id, o);
            return `<div class="result ${c[0]} tvres">${c[1]}<div><b>${ptag(t, id)} ${esc(S.names[id] || tt("Climber"))}: ${third(c[2])}</b><span>${third(c[3])}</span></div></div>`;
          })
          .join("");
    return frameQ(
      t,
      head +
        rows +
        `${q.x ? `<p class="fact">${esc(q.x)}</p>` : ""}<p class="note">${atCamp ? tt("Press Make camp on a phone.") : atTop ? tt("Press Stand on top on a phone.") : `${tt("Next question")}<span id="nextIn"></span>`}</p>`
    );
  }
  let other = pid && !o.arrived ? outcomeOf(t, pid, o) : null;
  // (fewer words under a right answer: the scene's card already says the new height, and when both climbed the
  // partner's line would only repeat this one)
  if (!TV() && !o.arrived && mine.ok && mine.to > mine.from) {
    oc = [...oc];
    oc[3] = "";
    if (other && other[2] === oc[2]) {
      oc[2] = tt("Both right! Up a pitch.");
      other = null;
    }
  }
  const them = s => (LANG === "en" ? s.replace(/ you\b/, " them") : s);
  if (!sus)
    say(
      [
        oc[2],
        oc[3],
        other ? `${esc(nameOf(pid))}: ${them(other[2])}` : "",
        tt("The answer was {a}.", { a: esc(q.o[0]) })
      ]
        .filter(Boolean)
        .join(" "),
      "reveal" + r.id,
      true
    );
  if (!sus) showFeedback(r.id, oc, mine);
  // (a phone's folded strip: your pick if it was wrong, the right answer, and the button that opens the whole card)
  const my = picks[S.uid],
    ri = o.right,
    folded = !LS.get("qopen", false);
  const sum = `<div class="qsum"><span class="qans">${my !== undefined && my !== ri ? `<em class="bad">${LETTERS[my]}</em>` : ""}${ri !== undefined ? `<em class="good">${LETTERS[ri]}</em><i>${esc(q.o[r.order[ri]])}</i>` : ""}</span><button class="qwhy" id="qwhy" type="button" aria-expanded="${!folded}"><span class="w1">${tt("Why?")}</span><span class="w2">${tt("Less")}</span></button></div>`;
  // (.qafter holds the result's side: one box only where the docked desktop card sets it beside the answers)
  return frameQ(
    t,
    head +
      sum +
      `<div class="qafter"><div class="result ${oc[0]}">${oc[1]}<div><b>${oc[2]}</b>${oc[3] ? `<span>${oc[3]}</span>` : ""}</div></div>
   ${ptsLine(t, o)}
   ${other ? `<p class="note mateline"><strong>${esc(nameOf(pid))}:</strong> ${them(other[2])}</p>` : ""}
   ${q.x ? `<p class="fact">${esc(q.x)}</p>` : ""}
   ${reportHtml(r.qid)}
   <div class="cq-team">${teamStatusHtml(t)}</div>
   <div class="actions">${atCamp ? `<button class="btn rope" id="nextBtn">${tt("Make camp")}</button>` : atTop ? `<button class="btn rope" id="nextBtn">${tt("Stand on top")}</button>` : `<span class="autonext">${tt("Next question")}<span id="nextIn"></span></span>${canAnchor ? `<button class="btn ghost" id="anchorBtn" title="${tt("A fall without a hook will drop you no lower than this")}">${tt("Place anchor ({n} left)", { n: e.anchors })}</button>` : ""}`}</div></div>`
  );
}
