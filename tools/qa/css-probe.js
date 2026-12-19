// Which style rules ever apply (redesign T22: finding the old style layers nothing uses any more).
// Not part of the game: tools/qa/serve.js adds this to index.html only when CSSUSE=<file> is set, and every QA
// script run that way records, while it plays:
// - `used`: each rule whose selector matches something on screen at a size its media query allows (twice a second);
// - `seen`: each rule matched while the cascade was worked out (below), so judged by it;
// - `wins`: each rule that wins the cascade for at least one property of one element (or its ::before/::after), so
//   shows somewhere: a rule that matches but is beaten everywhere by a later layer never shows (every 1.5 s).
// `node tools/qa/css-usage.js <files>` then lists the rules that never applied and those that never won.
// Rules with a pseudo-class of the moment (:hover, :focus, :active...) are matched without it and kept out of the
// contest (they show only sometimes); they never count as beating another rule.
(() => {
  const STRIP =
    /::?(hover|active|focus-visible|focus-within|focus|visited|link|before|after|placeholder|selection|backdrop|marker|first-letter|first-line|-webkit-[a-z-]+|-moz-[a-z-]+)(\([^)]*\))?/g;
  const DYN = /:(hover|active|focus|focus-visible|focus-within|visited|link)\b/;
  const PSEUDO = /::?(before|after)\b/;
  const used = new Set(),
    wins = new Set(),
    seen = new Set(),
    all = {};
  let fresh = false,
    list = [];

  // specificity as one number: ids, classes / attributes / pseudo-classes, types / pseudo-elements
  function spec(sel) {
    let s = sel,
      a = 0,
      b = 0,
      c = 0;
    // :is/:not/:has take their most specific argument, :where nothing
    s = s.replace(/:where\((?:[^()]|\([^()]*\))*\)/g, "");
    s = s.replace(/:(is|not|has)\(((?:[^()]|\([^()]*\))*)\)/g, (m, f, arg) => {
      const best = Math.max(...arg.split(",").map(spec));
      a += Math.floor(best / 1e6);
      b += Math.floor(best / 1e3) % 1e3;
      c += best % 1e3;
      return "";
    });
    a += (s.match(/#[\w-]+/g) || []).length;
    b += (s.match(/\.[\w-]+|\[[^\]]*\]|:(?!:)[\w-]+(\([^)]*\))?/g) || []).length;
    c += (s.match(/::[\w-]+|(^|[\s>+~(])[a-zA-Z][\w-]*/g) || []).length;
    return a * 1e6 + b * 1e3 + c;
  }

  function walk(rules, file, pre, cond) {
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i],
        id = file + "|" + pre + i;
      if (r instanceof CSSStyleRule) {
        if (!(id in all)) (all[id] = [r.selectorText, cond.join(" & ")]), (fresh = true);
        if (cond.some(c => !matchMedia(c).matches)) continue;
        list.push([id, r]);
        if (used.has(id)) continue;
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
    list = [];
    for (const s of document.styleSheets) {
      const m = /\/css\/([\w-]+)\.css/.exec(s.href || "");
      if (!m) continue;
      try {
        walk(s.cssRules, m[1], "", []);
      } catch {}
    }
  }

  // the cascade, per element and pseudo-element: for each property the rule that wins it
  function contest() {
    sample();
    const best = new Map(); // element -> pseudo -> property -> [rank, id]
    list.forEach(([id, r], order) => {
      const sel = r.selectorText;
      if (DYN.test(sel)) return;
      const parts = sel.split(/,(?![^(]*\))/);
      for (const part of parts) {
        const ps = (PSEUDO.exec(part) || [])[1] || "",
          bare = part.replace(STRIP, "") || "*";
        let els;
        try {
          els = document.querySelectorAll(bare);
        } catch {
          continue;
        }
        if (!els.length) continue;
        const sp = spec(part);
        if (!seen.has(id)) seen.add(id), (fresh = true);
        for (const el of els) {
          let byEl = best.get(el);
          if (!byEl) best.set(el, (byEl = {}));
          const props = (byEl[ps] ||= {});
          for (let k = 0; k < r.style.length; k++) {
            const name = r.style[k],
              imp = r.style.getPropertyPriority(name) === "important";
            // (important beats all normal ones; then specificity; then the later rule)
            const rank = (imp ? 1e15 : 0) + sp * 1e5 + order;
            const cur = props[name];
            if (!cur || rank > cur[0]) props[name] = [rank, id];
          }
        }
      }
    });
    for (const [el, byEl] of best)
      for (const ps in byEl)
        for (const name in byEl[ps]) {
          const [rank, id] = byEl[ps][name];
          // (a style written on the element itself beats any normal rule)
          if (!ps && rank < 1e15 && el.style && el.style.getPropertyValue(name)) continue;
          if (!wins.has(id)) wins.add(id), (fresh = true);
        }
  }
  function send() {
    if (!fresh) return;
    fresh = false;
    // (a plain request: a beacon is limited to 64 KB, and the list of rules is larger)
    fetch("/__cssuse", { method: "POST", body: JSON.stringify({ all, used: [...used], wins: [...wins], seen: [...seen] }) }).catch(() => {});
  }
  setInterval(sample, 500);
  setInterval(contest, 1500);
  setInterval(send, 1000);
})();
