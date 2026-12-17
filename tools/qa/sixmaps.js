// node tools/qa/sixmaps.js (Phase 4 of the redesign): pictures in qa-out/six_<desk|phone>_<map>.png.
// Seeds a team that finished map 1 and climbed two stops of map 2, then pages through all six maps at two sizes,
// listing each pin's state and taking a picture of each map with a card open (the next stop where there is one).
const { chromium } = require('playwright');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const port = 8164, srv = await require('./serve.js')(port);
  const b = await chromium.launch(), out = 'qa-out/';
  for (const [n, w, h] of [['desk', 1440, 900], ['phone', 390, 844]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/firebase|googleapis|gstatic/, r => r.abort());
    await p.goto(`http://localhost:${port}/index.html?test&as=p1`);
    await sleep(4500); await p.evaluate(() => document.querySelector('#cpDone')?.click()); await sleep(1500);
    await p.evaluate(() => { S.tipsOff = true; document.querySelector('.cskip')?.click(); }); await sleep(2000);
    await p.evaluate(async () => {
      const { MAPS } = await import('./js/data/content.js');
      const pk = (S.team.stats ||= {}).peaks ||= {};
      for (const id of MAPS[0].order) pk[id] = { n: 1, ms: 61000 };
      pk[MAPS[1].order[0]] = { n: 2, ms: 90000 }; pk[MAPS[1].order[1]] = { n: 1, ms: 70000 };
      S.mapView = 0; S.mapPop = null; S.worldKey = null;
      (await import('./js/ui/map-panel.js')).renderWorld(S.team);
    });
    await sleep(1500);
    while (await p.evaluate(() => !document.querySelector('#mapPrev').disabled)) { await p.click('#mapPrev'); await sleep(900); }
    for (let mi = 0; mi < 6; mi++) {
      const info = await p.evaluate(async (mi) => {
        const { MAPS } = await import('./js/data/content.js');
        const W = await import('./js/ui/map-panel.js');
        const pins = [...document.querySelectorAll('#world .wpin')].map(e => e.dataset.mtn + ':' + ['dn', 'nx', 'op', 'lk', 'sel'].filter(c => e.classList.contains(c)).join('+'));
        const cur = +S.liveMap.dataset.map, nx = document.querySelector('#world .wpin.nx')?.dataset.mtn, pick = nx || MAPS[cur].order[cur ? 0 : 2];
        S.mapPop = pick; S.worldKey = null; W.renderWorld(S.team);
        return { map: S.liveMap?.dataset.map, pins, pick };
      }, mi);
      await sleep(1300);
      const card = await p.evaluate(() => { const e = document.querySelector('#world .wpop'); return e && !e.hidden ? [e.dataset.mode, e.querySelector('.sc')?.className, e.querySelector('.scgo,.scunlock,#popGo,#popPick')?.textContent.trim().slice(0, 30)] : null; });
      const sel = await p.evaluate(() => [...document.querySelectorAll('#world .wpin.sel')].map(e => { const r = e.getBoundingClientRect(), q = document.querySelector('#world .wpop').getBoundingClientRect(); return e.dataset.mtn + ' pin ' + [r.left + r.width / 2 | 0, r.top + r.height / 2 | 0] + ' card ' + [q.left | 0, q.top | 0]; }));
      console.log(n, mi, JSON.stringify(info), 'card', JSON.stringify(card), 'sel', sel.join());
      await p.screenshot({ path: `${out}six_${n}_${mi}.png` });
      await p.evaluate(async () => { const W = await import('./js/ui/map-panel.js'); S.mapPop = null; S.worldKey = null; W.renderWorld(S.team); });
      await sleep(300);
      if (mi < 5) { await p.click('#mapNext'); await sleep(1500); }
    }
    if (errs.length) console.log(n, 'errs', errs);
    await p.close();
  }
  await b.close(); srv.close();
})();
