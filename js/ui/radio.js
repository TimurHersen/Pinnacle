import { tt } from "../core/i18n.js";
import { cleanText } from "../rules/words.js";
import { $, S, esc, fb, memberIds, partnerId, toast } from "../core/base.js";
import { TV, qrHtml } from "./lobby.js";
import { ICON } from "./icons.js";
import { SIM } from "./menu.js";
import { ptag, renderBar } from "./render.js";
import { sfx } from "../audio/sfx.js";
/* the rope radio: messages and quick calls between the two, kept beside the round's answers (answers/<team>/<round>/_talk) */
const talkOf = () =>
  Object.values(S.answers._talk || {})
    .filter(m => m && m.text)
    .sort((a, b) => a.at - b.at);
const CALLS = ["A?", "B?", "C?", "D?", "Not sure", "Trust me", "Clip a hook", "Save it"];
// (a quick call goes over the radio in English and each phone shows it in its own language; typed messages as typed)
// (a quick call in the reader's language; a typed message with its rude words starred out, here too in case it came
// from an older version of the game: js/rules/words.js)
const talkText = s => (CALLS.includes(s) ? tt(s) : cleanText(s));
// (on the big screen the radio's place holds the way in: the QR code and who is on the rope)
function renderTvJoin(t) {
  const el = $("#radio"),
    ids = memberIds(t),
    full = ids.filter(i => i !== SIM).length >= 2,
    key = "tv|" + ids.map(i => i + (S.online.has(i) ? 1 : 0) + S.names[i]).join(",");
  if (S.radioKey === key) return;
  S.radioKey = key;
  el.classList.add("tvjoin");
  el.classList.remove("solo");
  el.innerHTML = `<div class="rhead"><span>${full ? tt("On the rope") : tt("Scan to join")}</span><span>${esc(t.code)}</span></div>
    ${full ? "" : `<div class="tvqr small">${qrHtml(t.code)}</div>`}
    <div class="tvwho">${ids.map(i => `<span class="climber"><i class="dot ${S.online.has(i) ? "on" : ""}"></i>${ptag(t, i)} · ${esc(S.names[i] || tt("Climber"))}</span>`).join("")}${full ? "" : `<span class="climber"><i class="dot"></i>${tt("Waiting for a second climber")}</span>`}</div>`;
}
export function renderRadio(t) {
  if (TV()) {
    renderTvJoin(t);
    return;
  }
  const el = $("#radio"),
    solo = memberIds(t).length < 2,
    key = [t.round.id, solo].join("|");
  if (S.radioKey === key) {
    updateRadio(t);
    return;
  }
  S.radioKey = key;
  el.classList.toggle("solo", solo);
  el.classList.toggle("open", !!S.radioOpen);
  el.innerHTML = `<div class="rhead"><span>${tt("Rope radio")}</span><span id="rstate"></span><button class="ibtn rclose xbtn" id="rclose" type="button" aria-label="${tt("Close the radio")}">${ICON.x}</button></div>
   <div class="rlog" id="rlog"></div>
   ${
     solo
       ? `<p class="note">${tt("The radio links you to your partner once they've joined.")}</p>`
       : `<div class="calls">${CALLS.map(c => `<button class="call" data-c="${esc(c)}">${esc(tt(c))}</button>`).join("")}</div>
   <div class="row"><input type="text" id="rmsg" maxlength="60" autocomplete="off" placeholder="${tt("Say something…")}" aria-label="${tt("Message your partner")}"><button class="btn ghost" id="rsend">${tt("Send")}</button></div>`
   }`;
  $("#rclose").onclick = () => toggleRadio(false);
  el.querySelectorAll(".call").forEach(b => (b.onclick = () => sendTalk(b.dataset.c)));
  const inp = $("#rmsg");
  if (inp) {
    $("#rsend").onclick = () => {
      sendTalk(inp.value);
      inp.value = "";
    };
    inp.onkeydown = e => {
      if (e.key === "Enter") {
        e.preventDefault();
        sendTalk(inp.value);
        inp.value = "";
      }
    };
  }
  el.querySelector(".rlog").dataset.n = "";
  updateRadio(t);
}
// on a phone the radio is tucked away behind its button in the bar: opening it shows it under the question, and a
// message that comes in while it's shut pops up as a bubble over the climb and leaves a dot on the button
export function toggleRadio(open) {
  const el = $("#radio");
  if (!el) return;
  S.radioOpen = open ?? !S.radioOpen;
  S.unread = 0;
  el.classList.toggle("open", S.radioOpen);
  const bb = $("#rbubble");
  if (bb) bb.hidden = true;
  if (S.team) renderBar();
  if (S.radioOpen) {
    const rl = $("#rlog");
    if (rl) rl.scrollTop = rl.scrollHeight;
    el.scrollIntoView({ block: "nearest" });
  }
}
function bubble(html) {
  const b = $("#rbubble");
  if (!b) return;
  b.innerHTML = html;
  b.hidden = false;
  clearTimeout(bubble._t);
  bubble._t = setTimeout(() => (b.hidden = true), 4500);
}
async function sendTalk(text) {
  text = String(text || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 60);
  text = cleanText(text);
  if (!text || !S.team) return;
  const r = S.team.round,
    k = talkOf().filter(m => m.uid === S.uid).length;
  try {
    await fb.put(`answers/${S.code}/${r.id}/_talk/${S.uid}_${k}`, { uid: S.uid, text, at: Date.now() });
  } catch (e) {
    toast(tt("Couldn't send that over the radio."));
  }
}
export function updateRadio(t) {
  if (TV()) {
    renderTvJoin(t);
    return;
  }
  const rl = $("#rlog");
  if (!rl) return;
  const msgs = talkOf();
  if (rl.dataset.n !== String(msgs.length)) {
    const fresh = msgs.length > (+rl.dataset.n || 0);
    rl.dataset.n = msgs.length;
    rl.innerHTML =
      msgs
        .map(
          m => `<div class="msg ${m.uid === S.uid ? "me" : ""}"><b>${ptag(t, m.uid)}</b>${esc(talkText(m.text))}</div>`
        )
        .join("") || `<div class="note">${tt("Nothing on the radio yet.")}</div>`;
    const last = msgs[msgs.length - 1];
    rl.scrollTop = rl.scrollHeight;
    if (fresh && last && last.uid !== S.uid) {
      sfx("radio");
      if (!S.radioOpen) {
        S.unread = (S.unread || 0) + 1;
        bubble(`<b>${esc(S.names[last.uid] || ptag(t, last.uid))}</b> ${esc(talkText(last.text))}`);
        renderBar();
      }
    }
  }
  const pid = partnerId(t),
    st = $("#rstate");
  if (st) st.textContent = pid ? (S.online.has(pid) ? tt("partner online") : tt("partner away")) : "";
}
