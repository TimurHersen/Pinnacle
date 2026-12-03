import { tt } from "../core/i18n.js";
import { ACCT } from "../net/account.js";
import { LS } from "../core/store.js";
import { S, acctWait, esc, fb } from "../core/base.js";
import { ICON } from "./icons.js";
// "Report this question": a wrong answer, an unclear question or a typo goes to reports/<question>/<player> for the
// owner to read in the database console; each question is reported once from a device
const repKey = qid =>
  String(qid || "")
    .replace(/[^A-Za-z0-9:_-]/g, "_")
    .slice(0, 60);
const REASONS = [
  ["wrong", tt("Wrong answer")],
  ["unclear", tt("Unclear")],
  ["typo", tt("Typo")]
];
export function reportHtml(qid) {
  if (!qid) return "";
  const done = (LS.get("reported", {}) || {})[repKey(qid)];
  return `<div class="qreport" data-q="${esc(repKey(qid))}">${done ? `<span class="qrep-done">${tt("Reported. Thanks!")}</span>` : `<button class="qrep-open" type="button">${tt("Report this question")}</button>`}</div>`;
}
export function wireReport(P) {
  const box = P.querySelector(".qreport");
  if (!box) return;
  box.addEventListener("click", async e => {
    const b = e.target.closest("button");
    if (!b) return;
    const k = box.dataset.q;
    if (b.classList.contains("qrep-open")) {
      box.innerHTML = `<span>${tt("What's wrong?")}</span>${REASONS.map(([v, l]) => `<button type="button" data-why="${v}">${l}</button>`).join("")}<button type="button" class="qrep-x" aria-label="${tt("Cancel")}">${ICON.x}</button>`;
      box.querySelector("button")?.focus({ preventScroll: true });
      return;
    }
    if (b.classList.contains("qrep-x")) {
      box.innerHTML = `<button class="qrep-open" type="button">${tt("Report this question")}</button>`;
      return;
    }
    const why = b.dataset.why;
    if (!why) return;
    box.innerHTML = `<span class="qrep-done">${tt("Sending…")}</span>`;
    try {
      await acctWait();
      const uid = (ACCT.user && ACCT.user.uid) || (window.TEST && S.uid);
      if (!uid) throw 0;
      await fb.put(`reports/${k}/${uid}`, { why, at: Date.now() });
      const m = LS.get("reported", {}) || {};
      m[k] = why;
      LS.set("reported", m);
      box.innerHTML = `<span class="qrep-done">${tt("Reported. Thanks!")}</span>`;
    } catch (err) {
      box.innerHTML = `<span class="qrep-done">${tt("Couldn't send that. Try again later.")}</span>`;
    }
  });
}
