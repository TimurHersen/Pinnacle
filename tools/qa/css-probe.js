// Which style rules ever apply (redesign T22: finding the old style layers nothing uses any more).
// Not part of the game: tools/qa/serve.js adds this to index.html only when CSSUSE=<file> is set, and every QA
// script run that way records, twice a second, each rule whose selector matches something on screen at a size its
// media query allows. `node tools/qa/css-usage.js <files>` then lists the rules that never applied.
// (pseudo-classes of the moment, :hover, :focus, ::before and the like, are dropped before matching: a rule for a
// button's hover counts as used when the button is there)
(() => {
  const STRIP =
    /::?(hover|active|focus-visible|focus-within|focus|visited|link|before|after|placeholder|selection|backdrop|marker|first-letter|first-line|-webkit-[a-z-]+|-moz-[a-z-]+)(\([^)]*\))?/g;
  const used = new Set(),
    all = {};
  let fresh = false;
  function walk(rules, file, pre, cond) {
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i],
        id = file + "|" + pre + i;
      if (r instanceof CSSStyleRule) {
        if (!(id in all)) (all[id] = [r.selectorText, cond.join(" & ")]), (fresh = true);
        if (used.has(id) || cond.some(c => !matchMedia(c).matches)) continue;
        let on = true;
        try {
          on = !!document.querySelector(r.selectorText.replace(STRIP, "") || "*");
        } catch {}
        if (on) used.add(id), (fresh = true);
      } else if (r instanceof CSSMediaRule) walk(r.cssRules, file, pre + i + ".", [...cond, r.media.mediaText]);
      else if (r.cssRules) walk(r.cssRules, file, pre + i + ".", cond);
    }
  }
  function sample() {
    for (const s of document.styleSheets) {
      const m = /\/css\/([\w-]+)\.css/.exec(s.href || "");
      if (!m) continue;
      try {
        walk(s.cssRules, m[1], "", []);
      } catch {}
    }
  }
  function send() {
    if (!fresh) return;
    fresh = false;
    // (a plain request: a beacon is limited to 64 KB, and the list of rules is larger)
    fetch("/__cssuse", { method: "POST", body: JSON.stringify({ all, used: [...used] }) }).catch(() => {});
  }
  setInterval(sample, 500);
  setInterval(send, 1000);
})();
