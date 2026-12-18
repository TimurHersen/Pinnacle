// Before/after footage of the screens outside the climb (the wardrobe and its merge bench, phone and desktop; the
// title bar; the map's tools; the team menu; the desktop top bar; the summit card), each played the same way, so a
// change can be shown as before and after: run it before the change, then after.
// node tools/qa/beforeafter.js <outDir>/<before|after> [scene,...]
// -> <dir>/<scene>.webm (a video) + <scene>.json (marks: when each step began, in seconds) + stills <scene>-N.png
// (made for the owner's design audit, 2026-12-13; its video cut each scene from mark to mark)
const { chromium } = require('playwright'); const fs = require('fs');
const D = process.argv[2] || 'qa-ba/now'; fs.mkdirSync(D, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SEED = async p => p.evaluate(async () => { const R = await import('./js/rules/profile.js'); const P = R.profile(); P.wardrobe = { cone: 2, explorer: 1, party: 1, viking: 1, disco: 1, slippers: 3, disguise: 1, earmuffs: 1, flamingo: 1 }; R.profSave(P); });
const TOMAP = async p => { await sleep(4500); await p.evaluate(() => document.querySelector('#cpDone')?.click()); await sleep(1500); await p.evaluate(() => { S.tipsOff = true; document.querySelector('.cskip')?.click(); }); await sleep(2500); };
const click = (p, sel) => p.evaluate(s => document.querySelector(s)?.click(), sel);
const scrollW = (p, y) => p.evaluate(y => { const w = document.querySelector('#wardrobe'); w.scrollTo({ top: y, behavior: 'smooth' }); }, y);
const wardrobe = phone => async ({ p, mark, still }) => {
  await sleep(4000); await SEED(p);
  await p.evaluate(async () => (await import('./js/ui/wardrobe-panel.js')).openWardrobe()); await sleep(1200); mark('open'); await still();
  await sleep(1800);
  if (phone) { await scrollW(p, 500); await sleep(1600); await still(); }
  await click(p, '[data-id="flamingo"]'); await sleep(2200); await still(); mark('picked');
  await click(p, '[data-on]'); await sleep(2000); await still();
  if (phone) { await scrollW(p, 0); await sleep(1500); await still(); }
  mark('merge'); await click(p, '[data-tab="merge"]'); await sleep(1800); await still();
  for (let i = 0; i < 3; i++) { await click(p, '[data-in="slippers"]'); await sleep(900); }
  await sleep(1500); await still(); mark('end');
};
const SC = {
  wdphone: { url: 'index.html?test&prizes&as=p1&x=', vp: [390, 844], run: wardrobe(true) },
  wddesk: { url: 'index.html?test&prizes&as=p1&x=', vp: [1440, 900], run: wardrobe(false) },
  title: { url: 'index.html?x=', vp: [390, 844], run: async ({ mark, still }) => { await sleep(2500); mark('a'); await still(); await sleep(4000); mark('b'); } },
  maptools: { url: 'index.html?test&as=p1&x=', vp: [390, 844], run: async ({ p, mark, still }) => {
    await TOMAP(p); mark('a'); await still(); await sleep(1500); await click(p, '.wtool[data-k="@kit"]'); await sleep(2500); await still(); mark('b'); } },
  menu: { url: 'index.html?test&as=p1&x=', vp: [390, 844], run: async ({ p, mark, still }) => {
    await TOMAP(p); await click(p, '#homeBtn'); await sleep(1500); mark('a'); await still();
    await p.mouse.move(195, 500); for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, 250); await sleep(600); } await still(); mark('b'); } },
  deskbar: { url: 'index.html?test&as=p1&x=', vp: [1440, 900], run: async ({ p, mark, still }) => { await TOMAP(p); mark('a'); await still(); await sleep(4000); mark('b'); } },
  card: { url: 'index.html?test&as=p1&x=', vp: [390, 844], run: async ({ p, mark, still }) => {
    await TOMAP(p); await p.evaluate(async () => { const W = await import('./js/ui/map-panel.js'); S.mapPop = 'pineknoll'; S.worldKey = null; W.renderWorld(S.team); }); await sleep(800); mark('a'); await still(); await sleep(5000); mark('b'); } }
};
(async () => {
  const port = +(process.env.PORT || 8170), srv = await require('./serve.js')(port); const b = await chromium.launch();
  for (const name of (process.argv[3] || Object.keys(SC).join(',')).split(',')) {
    const S = SC[name], vp = { width: S.vp[0], height: S.vp[1] };
    const ctx = await b.newContext({ viewport: vp, recordVideo: { dir: D + '/v_' + name, size: vp } }); const p = await ctx.newPage();
    const t0 = Date.now(), marks = {}, errs = []; let n = 0; p.on('pageerror', e => errs.push(e.message));
    const mark = k => (marks[k] = (Date.now() - t0) / 1000);
    const still = () => p.screenshot({ path: `${D}/${name}-${n++}.png` });
    await p.goto(`http://127.0.0.1:${port}/${S.url}` + Date.now());
    try { await S.run({ p, mark, still }); } catch (e) { errs.push('script ' + e.message); }
    await ctx.close(); fs.renameSync(await p.video().path(), D + '/' + name + '.webm');
    fs.writeFileSync(D + '/' + name + '.json', JSON.stringify({ marks, errs }));
    console.log(name, JSON.stringify(marks), errs.slice(0, 3));
  }
  await b.close(); srv.close();
})();
