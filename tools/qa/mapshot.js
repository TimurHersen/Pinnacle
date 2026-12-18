// Screenshots the map screen at phone and desktop size: node tools/qa/mapshot.js <out dir> [map index] [js to run]
// ALL=1 opens every map; PEAKS="pineknoll:7,stonehorn:3" gives the team those climbs (goal bits); SIZES=phone|desk
const { chromium } = require("playwright");
(async () => {
  const out = process.argv[2] || "qa-out",
    mi = +(process.argv[3] || 0),
    js = process.argv[4] || "";
  const port = +(process.env.PORT || 8125),
    srv = await require("./serve.js")(port),
    b = await chromium.launch();
  for (const [w, h, tag, sc] of [
    [390, 844, "phone", 2],
    [1440, 900, "desk", 1],
    [844, 390, "land", 2]
  ].filter(s => !process.env.SIZES || process.env.SIZES.includes(s[2]))) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: sc });
    const errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.goto(`http://127.0.0.1:${port}/index.html?test&as=p1${process.env.ALL ? "&allmaps" : ""}&x=` + Date.now());
    await p.waitForTimeout(4500);
    await p.evaluate(() => document.querySelector("#cpDone")?.click());
    await p.waitForTimeout(2500);
    await p.evaluate(() => {
      S.tipsOff = true;
      document.querySelector(".cskip")?.click();
    });
    await p.evaluate(
      ([pk, mi]) => {
        if (pk) {
          S.team.stats = S.team.stats || {};
          S.team.stats.peaks = Object.fromEntries(pk.split(",").map(e => [e.split(":")[0], { g: +e.split(":")[1] }]));
        }
        S.worldKey = null;
        renderWorld(S.team);
        S.mapView = mi;
        S.worldKey = null;
        S.worldMap = null;
        renderWorld(S.team);
      },
      [process.env.PEAKS || "", mi]
    );
    if (js) await p.evaluate(js);
    await p.waitForTimeout(3000);
    await p.screenshot({ path: `${out}/map_${tag}${mi ? "_" + mi : ""}.png` });
    console.log(tag, errs);
    await p.close();
  }
  await b.close();
  srv.close();
})();
