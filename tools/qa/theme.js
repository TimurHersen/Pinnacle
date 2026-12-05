// A map's art set seen in the game, on a phone: base camp, high on stage 1, high on stage 2 (with the canvas alone),
// and arriving at a camp ledge, then a sheet of all four. Also prints what the game measured from the ledge picture.
//   node tools/qa/theme.js <mountain id> <outDir>        e.g. node tools/qa/theme.js sunstone /tmp/canyon
// Mountain ids are in js/data/content.js (each map's order); any mountain on a map with an art set (THEMES) loads it.
const { chromium } = require("playwright");
const fs = require("fs");
const [MT, OUT] = [process.argv[2] || "sunstone", process.argv[3] || "qa-theme"];
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const port = 8400 + Math.floor(Math.random() * 300),
    srv = await require("./serve.js")(port),
    b = await chromium.launch(),
    p = await b.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 2 });
  p.on("pageerror", e => console.log("page error:", e.message));
  await p.goto(`http://127.0.0.1:${port}/test.html?` + Date.now());
  await p.waitForTimeout(6000);
  await p.click('[data-size="phone"]');
  await p.click('[data-view="p1"]');
  // (the test page's mountain list only has the first maps: the mountain is added to it)
  await p.evaluate(m => {
    const s = document.getElementById("mtn"),
      o = document.createElement("option");
    o.value = m;
    s.appendChild(o);
    s.value = m;
    s.dispatchEvent(new Event("change"));
  }, MT);
  const f = () => p.frames().find(x => /as=p1/.test(x.url())),
    shot = async n => (await p.$("#f1")).screenshot({ path: `${OUT}/${n}.png` }),
    canvas = async n =>
      fs.writeFileSync(
        `${OUT}/${n}.png`,
        Buffer.from((await f().evaluate(() => document.querySelector("#topo").toDataURL())).split(",")[1], "base64")
      ),
    go = async fn => {
      await p.evaluate(fn);
      await p.waitForTimeout(10000);
      await f()
        .evaluate(() => {
          S.tipsOff = true;
          document.querySelector(".cskip")?.click();
        })
        .catch(() => {});
      await p.waitForTimeout(1500);
    };
  await go(() => {
    const s = document.getElementById("goPitch");
    s.dispatchEvent(new Event("focus"));
    s.value = "0";
    s.dispatchEvent(new Event("change"));
  });
  await shot("1_base");
  await go(() => document.getElementById("goCamp").click());
  await shot("2_stage1");
  await go(() => document.getElementById("goTop").click());
  await shot("3_stage2");
  await canvas("3_stage2_canvas");
  await p.click('[data-force="both"]');
  await p.waitForTimeout(9000);
  await shot("4_camp");
  const m = await f().evaluate(async () => {
    const { ART } = await import("/js/scene/art.js");
    return { top: ART.ledgeTop, walk: ART.ledgeWalk, width: ART.ledgeW, ground: ART.ledgeGround };
  });
  console.log("ledge as measured:", JSON.stringify(m), "(walk: the span the tent and climbers stand on; want 200+)");
  await b.close();
  srv.close();
  try {
    require("child_process").execFileSync("python3", [
      "-c",
      `from PIL import Image
fs=['1_base','2_stage1','3_stage2','4_camp'];ims=[Image.open('${OUT}/'+f+'.png') for f in fs];w,h=ims[0].size
o=Image.new('RGB',(w*4+30,h),'white')
for i,im in enumerate(ims):o.paste(im,(i*(w+10),0))
o.resize((o.size[0]//2,o.size[1]//2)).save('${OUT}/sheet.png')`
    ]);
    console.log("sheet:", `${OUT}/sheet.png`);
  } catch (e) {}
})();
