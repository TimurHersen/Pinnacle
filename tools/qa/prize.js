// The summit prize with two players, end to end: last pitch, both right, then the summit cache: P2 knocks the latch
// open, P1 (the leader) lifts the lid, both untie their bundle, the prizes show, then the summit card. Prints each panel and
// any page errors; screenshots of both screens go to <outDir> (NN_<step>.png).
// node tools/qa/prize.js <outDir>      (in test.html both players share one browser, so one profile: what each
// "takes" lands in the same place there, unlike two devices)
const {chromium}=require('playwright');const fs=require('fs');
const OUT=process.argv[2]||'qa-prize';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const port=+(process.env.PORT||8139),srv=await require('./serve.js')(port);const b=await chromium.launch();const errs=[];
const p=await b.newPage({viewport:{width:1600,height:900}});p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://127.0.0.1:${port}/test.html?`+Date.now());await p.waitForTimeout(6000);
const F=n=>p.frame({url:new RegExp('as=p'+n)});
for(const n of [1,2]){F(n).on?.('pageerror',e=>errs.push(e.message));}
await p.click('#goTop');await p.waitForTimeout(5000);
for(const n of [1,2])await F(n).evaluate(()=>{document.querySelector('.cskip')?.click();}).catch(()=>{});
await p.click('[data-force="both"]');await p.waitForTimeout(4000);
for(const n of [1,2]){const b=await F(n).$('#nextBtn');if(b){await b.click().catch(()=>{});console.log('next on',n);break;}}
let i=0;const shot=async tag=>{await p.screenshot({path:`${OUT}/${String(i++).padStart(2,'0')}_${tag}.png`});};
const panel=async n=>F(n).evaluate(()=>document.querySelector('#panel')?.innerText.replace(/\s+/g,' ').slice(0,200));
const waitFor=async(n,sel,ms=40000)=>{const t0=Date.now();while(Date.now()-t0<ms){if(await F(n).$(sel))return true;await p.waitForTimeout(300);}return false;};
for(let k=0;k<6;k++){await p.waitForTimeout(2500);await shot('top'+k);console.log('p1:',await panel(1));}
console.log('latch btn p2',await waitFor(2,'#coinBtn'),'p1 has coin?',!!await F(1).$('#coinBtn'));await shot('coin');
await F(2).click('#coinBtn');await p.waitForTimeout(2500);await shot('latch');console.log('p1:',await panel(1),'\np2:',await panel(2));
const hold=async(n,sel,ms)=>{const el=await F(n).$(sel);const bx=await el.boundingBox();await p.mouse.move(bx.x+bx.width/2,bx.y+bx.height/2);await p.mouse.down();await p.waitForTimeout(ms);await shot('hold_'+sel.replace(/\W/g,''));await p.mouse.up();};
// (whoever has "Lift the lid" holds it: the leader)
const lid=(await F(1).$('[data-hold="lower"]'))?1:2;console.log('lid on p'+lid,await waitFor(lid,'[data-hold="lower"]'));
await hold(lid,'[data-hold="lower"]',800);
for(let k=0;k<10;k++){await p.waitForTimeout(900);await shot('grab'+k);}
console.log('twist p1',await waitFor(1,'[data-hold="twist"]'),'p2',await waitFor(2,'[data-hold="twist"]'));
await hold(1,'[data-hold="twist"]',1500);await shot('one_open');console.log('p1:',await panel(1));
await hold(2,'[data-hold="twist"]',1500);
for(let k=0;k<6;k++){await p.waitForTimeout(1200);await shot('reveal'+k);}
console.log('p1:',await panel(1),'\np2:',await panel(2));
await p.waitForTimeout(5000);await shot('after');console.log('p1:',await panel(1));
const prof=await F(1).evaluate(()=>JSON.stringify({w:JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.endsWith('profile'))))?.wardrobe}));console.log(prof);
console.log('errors:',JSON.stringify(errs));await b.close();srv.close();})();
