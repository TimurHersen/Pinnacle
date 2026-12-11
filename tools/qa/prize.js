// The summit prize with two players, end to end: last pitch, both right, then the map's bird brings the bundle, both
// untie it, it bursts, each gets their reward card and picks (P1 wears theirs, P2 bags it), then the summit card. Prints each panel and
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
for(let k=0;k<8;k++){await p.waitForTimeout(1000);await shot('top'+k);console.log('p1:',await panel(1));}
const hold=async(n,sel,ms)=>{const el=await F(n).$(sel);const bx=await el.boundingBox();await p.mouse.move(bx.x+bx.width/2,bx.y+bx.height/2);await p.mouse.down();await p.waitForTimeout(ms);await shot('hold_'+sel.replace(/\W/g,''));await p.mouse.up();};
console.log('untie p1',await waitFor(1,'[data-hold="twist"]'),'p2',await waitFor(2,'[data-hold="twist"]'));
await hold(1,'[data-hold="twist"]',1500);await shot('one_open');console.log('p1:',await panel(1));
await hold(2,'[data-hold="twist"]',1500);
console.log('cards p1',await waitFor(1,'.rcard',15000),'p2',await waitFor(2,'.rcard',15000));
await p.waitForTimeout(1200);await shot('card');
await (await F(1).$('.rcard .rc-wear')).click();await p.waitForTimeout(1500);await shot('p1_wears');
await (await F(2).$('.rcard .rc-bag')).click();
for(let k=0;k<4;k++){await p.waitForTimeout(1000);await shot('reveal'+k);}
console.log('p1:',await panel(1),'\np2:',await panel(2));
await p.waitForTimeout(5000);await shot('after');console.log('p1:',await panel(1));
// (P1's prize: counted, on the outfit of the climber P1 plays, and on the team's record so P2 sees it; P2's in the bag)
const prof=await F(1).evaluate(async()=>{const P=(await import('./js/rules/profile.js')).profile(),I=await import('./js/rules/inventory.js');return JSON.stringify({w:P.wardrobe,outfits:I.outfitsOf(P),teamWear:Object.fromEntries(Object.entries(S.team.members).map(([k,m])=>[k,m.wear||[]]))});});console.log(prof);
console.log('errors:',JSON.stringify(errs));await b.close();srv.close();})();
