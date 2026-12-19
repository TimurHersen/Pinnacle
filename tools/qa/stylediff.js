// Every element's final style in many states of the game, to prove a css change shows nothing different (redesign
// T22: merging the style layers into one file per screen). Run it before the change and after, then compare:
//   node tools/qa/stylediff.js <dir>/before          (from a copy of the game before the change: a git worktree)
//   node tools/qa/stylediff.js <dir>/after
//   node tools/qa/stylediff.js --diff <dir>/before <dir>/after [<dir>/before2]   -> each state, the elements and
//   properties that differ (with a second run of `before`, only where `after` matches neither: what moves by itself
//   while the climb plays, the timer's bar, is not counted)
// A state is one screen at one size: the title and each window it opens, the climber select, the map, the mountain
// card, the team menu and each tab, the wardrobe and its merge bench, the profile, and the climb (question, rope
// radio, result, wrong answer, the result folded, camp, the summit, the prize) at four sizes (phone, sideways phone,
// desktop, small phone), plus the climb with the big screen's and the controller's classes put on (body.tv, body.pad)
// so their rules are judged too. Animations and transitions are stopped at a fixed point before each reading, and
// Math.random is seeded, so two runs of the same game read the same (run `before` twice to see what still moves:
// --diff lists it, and such properties can be left out with IGNORE=prop,prop).
// MATCHES=1 also saves, per state, which elements each style rule's selector matches (<state>.match.json.gz): the
// merge used it to know which rules from different files really meet on one element.
// SWAP=<folder>: in each state, on the same page at the same moment, read every style with the game's stylesheets,
// then with the stylesheets in <folder> at the repository's root (copy the old css/ there and give its list in
// SWAPLIST=a,b,c, in load order), then with the game's again: <state>.swap.txt lists what differs only under the
// other sheets (what moved by itself between the readings is not counted). The surest check of a css-only change,
// as the page's code and timing are the same for both.
// ONLY=<state prefix,...> runs some states; SHOTS=1 also saves a screenshot per state (for before/after pictures).
const fs = require("fs"),
  zlib = require("zlib"),
  path = require("path");
if (process.argv[2] === "--diff") return diff(process.argv[3], process.argv[4], process.argv[5]);
const { chromium } = require("playwright");
const OUT = process.argv[2] || "qa-out/styles";
fs.mkdirSync(OUT, { recursive: true });
const SIZES = { phone: [390, 844], land: [844, 390], desk: [1440, 900], small: [360, 640] };
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// (read in the page: every element's computed style, and its ::before / ::after when they draw something)
function read() {
  for (const a of document.getAnimations()) {
    try {
      const t = a.effect.getComputedTiming();
      if (t.iterations === Infinity) a.pause(), (a.currentTime = 0);
      else a.finish();
    } catch {}
  }
  const props = [...getComputedStyle(document.documentElement)].filter(p => !p.startsWith("--")).sort();
  const table = [],
    at = new Map(),
    els = [];
  const idx = cs => {
    const s = props.map(p => cs.getPropertyValue(p)).join("\u0001");
    if (!at.has(s)) at.set(s, table.push(s) - 1);
    return at.get(s);
  };
  const walk = (el, key) => {
    const cs = getComputedStyle(el),
      row = [key, idx(cs)];
    for (const ps of ["::before", "::after"]) {
      const p = getComputedStyle(el, ps);
      row.push(p.content === "none" || p.content === "normal" ? -1 : idx(p));
    }
    els.push(row);
    [...el.children].forEach((c, i) => walk(c, key + ">" + c.tagName.toLowerCase() + (c.id ? "#" + c.id : "") + ":" + i));
  };
  walk(document.documentElement, "html");
  return { props, table, els };
}
// (in the page: replace the stylesheets from css/ (or the other folder) by the ones named, in order, and wait for them)
async function swapTo([dir, names]) {
  const links = [...document.querySelectorAll('link[rel="stylesheet"]')].filter(l => /\/(css|css-[\w-]+)\/[\w-]+\.css/.test(l.href));
  const first = links[0];
  await Promise.all(
    names.map(n => {
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = dir + "/" + n + ".css?swap";
      first.parentNode.insertBefore(l, first);
      return new Promise(r => ((l.onload = r), (l.onerror = r)));
    })
  );
  links.forEach(l => l.remove());
  // (the sheets bring their own @font-face: the fonts are fetched again, and text measured before they arrive is
  // measured in the fallback font)
  await document.fonts.ready;
  await new Promise(r => setTimeout(r, +(window.SWAPWAIT || 600)));
  await document.fonts.ready;
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
}
// (read in the page: for each selector of every rule in css/, the elements it matches, by their place in the walk)
function matches() {
  const all = [];
  const walk = el => (all.push(el), [...el.children].forEach(walk));
  walk(document.documentElement);
  const STRIP = /::?(hover|active|focus-visible|focus-within|focus|visited|link|before|after|placeholder|selection|backdrop|marker|-webkit-[a-z-]+)(\([^)]*\))?/g;
  const out = {};
  const each = rules => {
    for (const r of rules) {
      if (r.cssRules && !(r instanceof CSSStyleRule)) each(r.cssRules);
      if (!(r instanceof CSSStyleRule)) continue;
      for (const part of r.selectorText.split(/,(?![^(]*\))/)) {
        const k = part.trim();
        if (k in out) continue;
        let hit = [];
        try {
          const bare = k.replace(STRIP, "") || "*";
          all.forEach((el, i) => el.matches(bare) && hit.push(i));
        } catch {}
        out[k] = hit;
      }
    }
  };
  for (const s of document.styleSheets) if (/\/css\//.test(s.href || "")) each(s.cssRules);
  return out;
}

const seed = async p => {
  await p.addInitScript(() => {
    let a = 7;
    Math.random = () => (a = (a * 1664525 + 1013904223) >>> 0) / 4294967296;
  });
};
const click = (f, sel) => f.evaluate(s => document.querySelector(s)?.click(), sel).catch(() => {});

// the screens outside the climb, one page per size
async function screens(b, port, name, [w, h], save) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await seed(p);
  const U = `http://127.0.0.1:${port}/index.html`;
  await p.goto(U + "?x=1");
  await sleep(4000);
  await save(p, "title");
  for (const id of await p.$$eval("#home [data-id]", bs => bs.map(b => b.dataset.id))) {
    await click(p, `#home [data-id="${id}"]`);
    await sleep(1200);
    await save(p, "title-" + id);
    await p.keyboard.press("Escape");
    await click(p, ".back");
    await sleep(800);
  }
  await p.goto(U + "?test&prizes&as=p1&x=1");
  await sleep(5000);
  await save(p, "select");
  await click(p, "#cpDone");
  await sleep(2000);
  await p.evaluate(() => {
    S.tipsOff = true;
    document.querySelector(".cskip")?.click();
  });
  await sleep(1500);
  await save(p, "map");
  await click(p, ".smstop.nx");
  await sleep(1500);
  await save(p, "card");
  await p.keyboard.press("Escape");
  await sleep(800);
  await p.evaluate(() => openMenu());
  await sleep(1200);
  for (const tab of await p.$$eval("[data-tab]", bs => bs.map(b => b.dataset.tab))) {
    await click(p, `.mtabs [data-tab="${tab}"]`);
    await sleep(800);
    await save(p, "menu-" + tab);
  }
  await p.keyboard.press("Escape");
  await sleep(800);
  await p.evaluate(async () => {
    const R = await import("./js/rules/profile.js"),
      P = R.profile();
    P.wardrobe = { cone: 2, explorer: 1, party: 1, viking: 1, disco: 1, slippers: 3, disguise: 1, earmuffs: 1, flamingo: 1 };
    R.profSave(P);
    (await import("./js/ui/wardrobe-panel.js")).openWardrobe();
  });
  await sleep(1500);
  await save(p, "wardrobe");
  await click(p, '[data-id="flamingo"]');
  await sleep(1500);
  await save(p, "wardrobe-picked");
  await click(p, '[data-tab="merge"]');
  await sleep(1200);
  for (let i = 0; i < 3; i++) await click(p, '[data-in="slippers"]'), await sleep(500);
  await sleep(1200);
  await save(p, "wardrobe-merge");
  await p.goto(U + "?test&prizes&as=p1&x=1");
  await sleep(5000);
  await p.evaluate(async () => (await import("./js/ui/profile-panel.js")).openProfile());
  await sleep(1500);
  await save(p, "profile");
  await p.close();
}

// the climb, as player 1 sees it in test.html, the frame set to exactly the size under test
async function climb(b, port, name, [w, h], save) {
  const p = await b.newPage({ viewport: { width: Math.max(w + 40, 1200), height: Math.max(h + 200, 900) } });
  await seed(p);
  await p.goto(`http://127.0.0.1:${port}/test.html?x=1`);
  await sleep(6000);
  await p.click('[data-view="p1"]');
  if (name !== "desk") await p.click('[data-size="phone"]');
  const fit = async () => {
    await p.evaluate(
      ([w, h]) => {
        const f = document.getElementById("f1");
        Object.assign(f.style, { width: w + "px", height: h + "px", transform: "none", maxWidth: "none" });
        Object.assign(f.parentElement.style, { width: w + "px", height: h + "px", transform: "none", overflow: "visible" });
      },
      [w, h]
    );
    await sleep(2000);
  };
  const fr = () => p.frame({ url: /as=p1/ });
  const go = async pitch => {
    await p.evaluate(() => document.getElementById("goPitch").dispatchEvent(new Event("focus")));
    await p.selectOption("#goPitch", pitch);
    await sleep(5000);
    await fit();
    await fr().evaluate(() => {
      S.tipsOff = true;
      document.querySelector(".cskip")?.click();
    });
    await sleep(1500);
  };
  const as = async (tag, cls) => {
    await fr().evaluate(c => document.body.classList.add(...c), cls);
    await sleep(300);
    await save(fr(), tag);
    await fr().evaluate(c => document.body.classList.remove(...c), cls);
  };
  await go("2");
  await save(fr(), "climb-question");
  await as("climb-question-tv", ["tv"]);
  await as("climb-question-pad", ["pad"]);
  await click(fr(), "#radioBtn");
  await sleep(1000);
  await save(fr(), "climb-radio");
  await click(fr(), "#radioBtn");
  await p.click('[data-force="both"]');
  await sleep(2500);
  await save(fr(), "climb-result");
  await as("climb-result-room", ["qroom"]);
  await as("climb-result-tv", ["tv"]);
  await sleep(3000);
  await click(fr(), "#nextBtn");
  await sleep(6000);
  await save(fr(), "climb-camp");
  await as("climb-camp-pad", ["pad"]);
  await go("3");
  await p.click('[data-force="wrong"]');
  await sleep(2500);
  await save(fr(), "climb-wrong");
  await p.click("#goTop");
  await sleep(5000);
  await fit();
  await fr().evaluate(() => document.querySelector(".cskip")?.click());
  await p.click('[data-force="both"]');
  await sleep(4000);
  await click(fr(), "#nextBtn");
  await sleep(6000);
  await save(fr(), "climb-summit");
  await p.close();
}

(async () => {
  const port = +(process.env.PORT || 8150),
    srv = await require("./serve.js")(port),
    b = await chromium.launch(),
    errs = [];
  for (const [name, size] of Object.entries(SIZES))
    for (const run of [screens, climb]) {
      if (ONLY && !ONLY.some(o => o.startsWith(name) || name.startsWith(o.split("_")[0]))) continue;
      const save = async (f, state) => {
        const tag = name + "_" + state;
        if (ONLY && !ONLY.some(o => tag.startsWith(o))) return;
        try {
          const d = await f.evaluate(read);
          fs.writeFileSync(path.join(OUT, tag + ".json.gz"), zlib.gzipSync(JSON.stringify(d)));
          if (process.env.SWAP) {
            const own = JSON.parse(fs.readFileSync("index.html", "utf8").match(/for\(const c of (\[[^\]]+\])/)[1]);
            const shot = n => process.env.SHOTS && (f.page ? f.page() : f).screenshot({ path: path.join(OUT, tag + n + ".png") });
            await f.evaluate(swapTo, [process.env.SWAP, process.env.SWAPLIST.split(",")]);
            const o = await f.evaluate(read);
            await shot(".other");
            await f.evaluate(swapTo, ["css", own]);
            const d2 = await f.evaluate(read);
            fs.writeFileSync(path.join(OUT, tag + ".swap.txt"), compare(d, o, d2).join("\n"));
          }
          if (process.env.MATCHES) fs.writeFileSync(path.join(OUT, tag + ".match.json.gz"), zlib.gzipSync(JSON.stringify(await f.evaluate(matches))));
          // (with SWAP, the pictures are taken with each set of sheets in turn: <state>.png and <state>.other.png)
          if (process.env.SHOTS) await (f.page ? f.page() : f).screenshot({ path: path.join(OUT, tag + ".png") });
        } catch (e) {
          errs.push(tag + ": " + e.message);
        }
      };
      try {
        await run(b, port, name, size, save);
      } catch (e) {
        errs.push(name + " " + run.name + ": " + e.message.split("\n")[0]);
      }
    }
  console.log(fs.readdirSync(OUT).filter(f => f.endsWith(".json.gz") && !f.includes(".match.")).length, "states", JSON.stringify(errs));
  await b.close();
  srv.close();
})();

// (what differs between readings a and b where a and a2 agree: a's own value and b's, per element and property)
function compare(a, b, a2) {
  const map = d => new Map(d.els.filter(r => !r[0].startsWith("html>head")).map(r => [r[0], r.slice(1).map(i => (i < 0 ? null : d.table[i].split("\u0001")))]));
  const ma = map(a),
    mb = map(b),
    m2 = map(a2),
    out = [];
  for (const [k, va] of ma) {
    const vb = mb.get(k),
      v2 = m2.get(k);
    if (!vb || !v2) continue;
    va.forEach((sa, j) => {
      const sb = vb[j],
        s2 = v2[j],
        ps = ["", "::before", "::after"][j];
      if (!sa !== !s2) return;
      if (!sa !== !sb) return out.push(k + ps + " drawn only " + (sa ? "with these sheets" : "with the other sheets"));
      if (!sa) return;
      a.props.forEach((p, i) => {
        if (sa[i] === s2[i] && sa[i] !== sb[i]) out.push(k + ps + " " + p + ": " + sa[i] + " | other: " + sb[i]);
      });
    });
  }
  return out;
}
function diff(A, B, A2) {
  const IGN = new Set((process.env.IGNORE || "").split(",").filter(Boolean));
  // (pictures' addresses name the port each run served the game on)
  const load = f => JSON.parse(String(zlib.gunzipSync(fs.readFileSync(f))).replace(/127\.0\.0\.1:\d+/g, "host"));
  let bad = 0,
    n = 0;
  for (const f of fs.readdirSync(A).filter(f => f.endsWith(".json.gz") && !f.includes(".match."))) {
    if (!fs.existsSync(path.join(B, f))) {
      console.log(f, "missing after");
      bad++;
      continue;
    }
    n++;
    const a = load(path.join(A, f)),
      b = load(path.join(B, f)),
      a2 = A2 && fs.existsSync(path.join(A2, f)) ? load(path.join(A2, f)) : null;
    // (the page's head holds one <link> per stylesheet: their number is what a merge changes)
    const map = d => new Map(d.els.filter(r => !r[0].startsWith("html>head")).map(r => [r[0], r.slice(1).map(i => (i < 0 ? null : d.table[i].split("\u0001")))]));
    const ma = map(a),
      mb = map(b),
      m2 = a2 ? map(a2) : new Map(),
      out = [];
    for (const [k, va] of ma) {
      const vb = mb.get(k);
      if (!vb) {
        out.push(k + " (gone)");
        continue;
      }
      va.forEach((sa, j) => {
        const sb = vb[j],
          ps = ["", "::before", "::after"][j];
        if (!sa && !sb) return;
        const s2 = (m2.get(k) || [])[j];
        if (!sa || !sb) return s2 !== undefined && !s2 === !sb ? null : out.push(k + ps + " (drawn only " + (sa ? "before" : "after") + ")");
        a.props.forEach((p, i) => {
          const v = sb[b.props.indexOf(p)];
          if (!IGN.has(p) && sa[i] !== v && !(s2 && s2[a2.props.indexOf(p)] === v)) out.push(k + ps + " " + p + ": " + sa[i] + " -> " + v);
        });
      });
    }
    for (const k of mb.keys()) if (!ma.has(k)) out.push(k + " (new)");
    if (out.length) bad++, console.log(f, out.length, "differences\n  " + out.slice(0, 12).join("\n  "));
  }
  console.log(n, "states compared,", bad, "differ");
}
