// The climb during a question, as player 1 sees it, at desktop, upright phone and sideways phone sizes.
// node tools/qa/climbshot.js <outDir> [pitch]   ->  <outDir>/climb_desk.png, climb_phone.png, climb_land.png
// (QALANG=tr plays it in Turkish; MORE=1 adds 1280x720 and 1024x768; STATE=reveal|radio|camp|room another moment, saved as climb_<size>_<state>.png)
// It also prints, per size, how much of the screen the climb keeps open while the question is up (the redesign's
// targets: 70% on desktop, 45% on an upright phone), read from the scene's own open area (FX.area, from sceneArea in
// js/scene/loop.js), and how much of the screen no card, tag or button covers (`visible`).
const { chromium } = require("playwright");
const fs = require("fs");
const OUT = process.argv[2] || "qa-out";
const PITCH = process.argv[3] || "2";
// (SMALL=1: the small phones only, redesign T20: 360x640 small Android, 375x667 iPhone SE, 667x375 SE sideways)
const SIZES = process.env.SMALL
  ? { sm: [360, 640], se: [375, 667], seland: [667, 375] }
  : { desk: [1440, 900], phone: [390, 844], land: [844, 390], ...(process.env.MORE ? { small: [1280, 720], mid: [1024, 768] } : {}) };
// STATE=reveal shows the result after both answered right; STATE=radio the rope radio opened during the question;
// STATE=camp the camp after that result (at the default pitch, the stage's last); STATE=room that result folded as
// when the two are too far apart to fit above it (js/scene/camera.js)
const STATE = process.env.STATE || "answer";
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const port = +(process.env.PORT || 8125),
    srv = await require("./serve.js")(port);
  const b = await chromium.launch();
  const errs = [],
    report = {};
  for (const [name, [w, h]] of Object.entries(SIZES)) {
    const p = await b.newPage({ viewport: { width: Math.max(w + 40, 1200), height: Math.max(h + 200, 900) } });
    p.on("pageerror", e => errs.push(name + ": " + e.message));
    // (QALANG=tr: the game in Turkish)
    if (process.env.QALANG)
      await p.addInitScript(l => localStorage.setItem("pinnacle.lang", JSON.stringify(l)), process.env.QALANG);
    // (the same questions every run, so a layout change can be measured like for like; RSEED=0 for truly random)
    if (process.env.RSEED !== "0")
      await p.addInitScript(seed => {
        let a = seed >>> 0;
        Math.random = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296);
      }, +(process.env.RSEED || 7));
    await p.goto(`http://127.0.0.1:${port}/test.html?` + Date.now());
    await p.waitForTimeout(6000);
    await p.click('[data-view="p1"]');
    if (name !== "desk") await p.click('[data-size="phone"]');
    await p.evaluate(() => document.getElementById("goPitch").dispatchEvent(new Event("focus")));
    await p.selectOption("#goPitch", PITCH);
    await p.waitForTimeout(5000);
    // the player's frame at exactly the size under test (the page's own fitting turned off)
    await p.evaluate(
      ([w, h]) => {
        const f = document.getElementById("f1");
        Object.assign(f.style, { width: w + "px", height: h + "px", transform: "none", maxWidth: "none" });
        Object.assign(f.parentElement.style, { width: w + "px", height: h + "px", transform: "none", overflow: "visible" });
      },
      [w, h]
    );
    await p.waitForTimeout(2500);
    const fr = p.frame({ url: /as=p1/ });
    await fr.evaluate(() => {
      S.tipsOff = true;
      document.querySelector(".cskip")?.click();
    });
    await p.waitForTimeout(1500);
    if (STATE === "reveal" || STATE === "camp" || STATE === "room") {
      await p.click('[data-force="both"]');
      await p.waitForTimeout(+(process.env.WAIT || 2500));
    }
    if (STATE === "camp") {
      await p.waitForTimeout(3000);
      await fr.evaluate(() => document.getElementById("nextBtn")?.click());
      await p.waitForTimeout(6000);
    }
    if (STATE === "room") {
      await fr.evaluate(() => document.body.classList.add("qroom"));
      await p.waitForTimeout(1500);
    }
    if (STATE === "radio") await fr.evaluate(() => document.getElementById("radioBtn")?.click());
    report[name] = await fr.evaluate(() => {
      const a = window.FX && FX.area;
      const W = innerWidth,
        H = innerHeight;
      // (and the share of the screen no card, tag or button covers: the climb shows round a card narrower than the screen)
      const boxes = [...document.querySelectorAll("#main > .panel, #main > .radio2.open, .hud .ch-p, .hud .ch-plate, .hud .ch-rail, #bar > *")]
        .filter(e => e.offsetParent !== null)
        .map(e => e.getBoundingClientRect());
      const covered = boxes.reduce((n, r) => n + Math.max(0, r.width) * Math.max(0, r.height), 0);
      // (and what doesn't fit, redesign T20, the small phones: `cut` a button, the camp's status line or the title past
      // the screen's edge or under its card's edge where nothing scrolls to it; `scroll` what is reached only by
      // scrolling the climb's column)
      const cut = [],
        scroll = [];
      for (const e of document.querySelectorAll("#main .panel button, #main .panel .campline, #main .panel .qtitle")) {
        const r = e.getBoundingClientRect();
        if (e.offsetParent === null || r.height < 2) continue;
        let box = null;
        for (let x = e.parentElement; x && x !== document.documentElement; x = x.parentElement) {
          const st = getComputedStyle(x);
          if (st.overflowY === "visible") continue;
          if (/auto|scroll/.test(st.overflowY) && x.scrollHeight > x.clientHeight + 2) {
            box = { r: x.getBoundingClientRect(), scrolls: true };
            break;
          }
          box = box || { r: x.getBoundingClientRect(), scrolls: false };
        }
        const label = (e.id ? "#" + e.id : "." + String(e.className).split(" ")[0]) + " '" + e.textContent.trim().slice(0, 16) + "'";
        const bottom = Math.min(H, box ? box.r.bottom : H);
        if (r.bottom > bottom + 1 || r.right > W + 1) (box && box.scrolls ? scroll : cut).push(label);
      }
      return a
        ? { open: Math.round(((a.w * a.h) / (W * H)) * 100) + "%", visible: Math.round((1 - covered / (W * H)) * 100) + "%", area: a, cut, scroll }
        : { open: "n/a", cut, scroll };
    });
    await (await p.$("#f1")).screenshot({ path: `${OUT}/climb_${name}${STATE === "answer" ? "" : "_" + STATE}.png` });
    await p.close();
  }
  console.log(JSON.stringify({ errs, report }));
  await b.close();
  srv.close();
})();
