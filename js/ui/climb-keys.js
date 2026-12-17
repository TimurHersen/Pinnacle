// Playing a question from the keyboard, and the bar along the bottom of a desktop screen that says how (the owner's
// climbing UI redesign, 2026-12-14, after the reference's "A Select · B Reveal Answer" bar). 1-4 or A-D pick an
// answer, Enter locks it in (or, after the answers, goes on), H clips a hook, C chalks, T takes the hint. Each key only clicks
// the button that is on the card, so it does exactly what the tap would and nothing when the button isn't there or is
// disabled. Shown and heard only while a question or its result is open (body.ph-answer, body.ph-reveal).
import { tt } from "../core/i18n.js";
import { $ } from "../core/base.js";
import { LETTERS } from "../rules/questions.js";

const GEAR = { h: "#hookBtn", c: "#chalkBtn", t: "#scoutBtn" };

function press(sel) {
  const b = $(sel);
  if (!b || b.disabled || !b.offsetParent) return false;
  b.click();
  return true;
}

function onKey(e) {
  const B = document.body.classList;
  if (!B.contains("ph-answer") && !B.contains("ph-reveal")) return;
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  // (typing somewhere: the radio, a name)
  const a = document.activeElement;
  if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
  if ($("#menu:not([hidden])")) return;
  const k = e.key.toLowerCase();
  let i = "1234".indexOf(k);
  if (i < 0 && k.length === 1) i = LETTERS.toLowerCase().indexOf(k);
  let done = false;
  if (B.contains("ph-answer") && i >= 0) done = press(`#main .qopt[data-i="${i}"]`);
  else if (k === "enter")
    done = B.contains("ph-answer") ? press("#lockBtn") || press("#main .qopt.sel") : press("#nextBtn");
  else if (B.contains("ph-answer") && GEAR[k]) done = press(GEAR[k]);
  if (done) e.preventDefault();
}

const cap = k => `<kbd>${k}</kbd>`;
let last = "";
// the bar: what the keys do now (redrawn when the phase or the language changes)
export function renderKeys(phase) {
  let bar = $("#ckeys");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "ckeys";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    addEventListener("keydown", onKey);
  }
  const html =
    phase === "answer"
      ? `<span>${cap("1")}–${cap("4")} ${tt("Select")}</span><span>${cap("Enter")} ${tt("Lock in")}</span><span>${cap("H")} ${tt("Hook")}</span><span>${cap("C")} ${tt("Chalk")}</span><span>${cap("T")} ${tt("Hint")}</span>`
      : phase === "reveal"
        ? `<span>${cap("Enter")} ${tt("Continue")}</span>`
        : "";
  if (html !== last) bar.innerHTML = last = html;
}
