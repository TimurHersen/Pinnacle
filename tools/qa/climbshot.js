// The climb during a question, as player 1 sees it, at desktop, upright phone and sideways phone sizes.
// node tools/qa/climbshot.js <outDir> [pitch]   ->  <outDir>/climb_desk.png, climb_phone.png, climb_land.png
// It also prints, per size, how much of the screen the climb keeps open while the question is up (the redesign's
// targets: 70% on desktop, 45% on an upright phone), read from the scene's own open area (FX.area, from sceneArea in js/scene/loop.js).
const { chromium } = require("playwright");
const fs = require("fs");
const OUT = process.argv[2] || "qa-out";
const PITCH = process.argv[3] || "2";
const SIZES = { desk: [1440, 900], phone: [390, 844], land: [844, 390] };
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
    report[name] = await fr.evaluate(() => {
      const a = window.FX && FX.area;
      const W = innerWidth,
        H = innerHeight;
      return a ? { open: Math.round(((a.w * a.h) / (W * H)) * 100) + "%", area: a } : { open: "n/a" };
    });
    await (await p.$("#f1")).screenshot({ path: `${OUT}/climb_${name}.png` });
    await p.close();
  }
  console.log(JSON.stringify({ errs, report }));
  await b.close();
  srv.close();
})();
