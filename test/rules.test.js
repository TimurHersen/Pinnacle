// The climb's rules, checked without a browser: node test/rules.test.js (no install needed; exits 1 on a failure)
const assert=require("assert/strict");
const g=require("./load.js")();
g.setAllOpen(false); // (test.html can open every map; these tests check the locks)
const {QUIZ,MOUNTAINS,SEG0_TIERS,FORKS,MAX_GAP}=g;

let failed=0;
function test(name,fn){try{fn();console.log("ok   "+name);}catch(e){failed++;console.log("FAIL "+name+"\n     "+(e.message||e).split("\n").join("\n     "));}}

// a two-climber team mid-question: a joined first, so a is player 1. The right answer is in slot 0.
function team({pitch=0,anchor=0,up={},m="iceblade",choice=[null,null],hooks=[]}={}){
  const exp=g.newExp(1);Object.assign(exp,{m,pitch,anchor,up,choice,hooks});
  return g.fixTeam({name:"T",code:"ABC123",members:{a:{name:"Ann",joined:1},b:{name:"Bo",joined:2}},exp,
    round:{id:5,phase:"answer",qid:QUIZ[0].id,leader:"a",order:[0,1,2,3],startedAt:0,dur:45},log:[],stats:{}});}
const RIGHT=0,WRONG=1;
const play=(t,a,b)=>g.applyOutcome(t,{right:0,picks:{a,b}});
const pos=(t,id)=>g.posOf(t.exp,id);

test("both right: both climb a pitch",()=>{
  const n=play(team({pitch:1}),RIGHT,RIGHT);
  assert.equal(pos(n,"a"),2);assert.equal(pos(n,"b"),2);assert.equal(n.exp.run.right,2);assert.equal(n.exp.run.synced,1);});

test("wrong with no hook below: a fall to the last camp",()=>{
  const n=play(team({pitch:2,anchor:1}),RIGHT,WRONG);
  assert.equal(pos(n,"a"),3);assert.equal(pos(n,"b"),1);assert.equal(n.exp.run.falls,1);assert.equal(n.round.result.pl.b.fall,true);});

test("no answer counts as wrong",()=>{
  const n=g.applyOutcome(team({pitch:2,anchor:2}),{right:0,picks:{a:0}});
  assert.equal(pos(n,"b"),2);assert.equal(n.round.result.pl.b.none,true);assert.equal(n.round.result.pl.b.ok,false);});

test("a hook where they hang: a wrong answer only slips, keeping the height",()=>{
  const n=play(team({pitch:2,anchor:0,hooks:[2]}),WRONG,WRONG);
  assert.equal(pos(n,"a"),2);assert.equal(pos(n,"b"),2);assert.equal(n.exp.run.slips,2);assert.equal(n.exp.run.falls,0);});

test("a hook stays in the wall: a fall from above stops at the highest hook below",()=>{
  const n=play(team({pitch:1,up:{a:2},hooks:[1,2]}),WRONG,RIGHT);   // a at 3 falls to the hook at 2; b climbs 1 -> 2
  assert.equal(pos(n,"a"),2);assert.equal(pos(n,"b"),2);assert.equal(n.round.result.pl.a.hooked,true);assert.equal(n.exp.run.falls,1);
  assert.deepEqual([...n.exp.hooks],[1,2]);});

test("a hook above a climber does not catch them",()=>{
  const n=play(team({pitch:1,up:{a:2},hooks:[3]}),RIGHT,WRONG);     // b at 1 falls to base camp; the rope catches at a-3
  assert.equal(pos(n,"b"),Math.max(0,pos(n,"a")-MAX_GAP));assert.equal(n.round.result.pl.b.caught,undefined);});

test(`the rope jerk: nobody gets more than ${MAX_GAP} pitches ahead`,()=>{
  const n=play(team({pitch:0,up:{a:MAX_GAP}}),RIGHT,WRONG);
  assert.equal(pos(n,"a"),MAX_GAP);assert.equal(pos(n,"b"),0);
  assert.equal(n.round.result.pl.a.held,true);assert.equal(n.round.result.jerk,true);assert.equal(n.exp.run.jerks,1);});

test(`the rope catches a fall ${MAX_GAP} pitches below the partner`,()=>{
  // a waits at Camp I (pitch 5); b, the rope's length below, falls toward base camp and is caught by the rope
  const n=play(team({pitch:5-MAX_GAP,up:{a:MAX_GAP}}),RIGHT,WRONG);
  assert.equal(pos(n,"a"),5);assert.equal(pos(n,"b"),5-MAX_GAP);assert.equal(n.round.result.pl.b.roped,true);});

test("nobody climbs past a camp until both are there",()=>{
  const n=play(team({pitch:4,up:{a:1}}),RIGHT,WRONG);
  assert.equal(pos(n,"a"),SEG0_TIERS.length);});

test("reaching Camp I together: it becomes the anchor, and the team picks a route",()=>{
  const n=play(team({pitch:SEG0_TIERS.length-1}),RIGHT,RIGHT);
  assert.equal(n.round.result.arrived,"Camp I");assert.equal(n.exp.anchor,SEG0_TIERS.length);
  assert.equal(g.needsChoice(n.exp),0);assert.equal(g.startPitch(n).round.phase,"camp");});

test("the summit: scored, counted and kept as the team's best and the mountain's record",()=>{
  const choice=["A","A"],t=team({choice,m:"frostfang"});t.exp.pitch=g.total(t.exp)-1;
  const n=play(t,RIGHT,RIGHT);
  assert.equal(n.round.result.arrived,"summit");assert.equal(n.stats.summits,1);
  assert.equal(n.exp.run.pts,100);assert.equal(n.stats.best.pts,100);assert.deepEqual({...n.stats.peaks.frostfang},{n:1,pts:100,g:7});
  assert.equal(g.startPitch(n).round.phase,"summit");});

test("the first maps' climbs are shorter, growing to full length by Frostreach",()=>{
  const n=m=>{const e=Object.assign(g.newExp(1),{m,choice:["A","A"]});return g.total(e);};
  assert.ok(n("pineknoll")<n("bamboo")&&n("bamboo")<n("redbutte")&&n("redbutte")<n("iceblade"));
  assert.ok(n("pineknoll")>=8&&n("pineknoll")<=11,"Greenvale: "+n("pineknoll"));
  const e=Object.assign(g.newExp(1),{m:"pineknoll",choice:["A","A"]});
  for(let p=0;p<g.total(e);p++)assert.ok(g.tierAt(e,p)>=1);});
test("star goals: top, no falls, no hooks; each one won stays won",()=>{
  const t=team({choice:["A","A"],m:"frostfang"});t.exp.pitch=g.total(t.exp)-1;t.exp.run={falls:1,hu:0};
  let n=play(t,RIGHT,RIGHT);assert.equal(n.stats.peaks.frostfang.g,1|4);assert.equal(g.ascentStars(n.exp.run),2);
  const u=team({choice:["A","A"],m:"frostfang"});u.stats=n.stats;u.exp.pitch=g.total(u.exp)-1;u.exp.run={falls:0,hu:2};
  n=play(u,RIGHT,RIGHT);assert.equal(n.stats.peaks.frostfang.g,7);assert.equal(n.exp.run.newStars,1);});

test("loose rock: hooks within two pitches below don't hold; a calm spell gives the hint; a storm cuts the clock",()=>{
  const t=team({pitch:4,anchor:0,hooks:[1,3,4]});t.round.ev="loose";
  let n=play(t,WRONG,WRONG);assert.equal(n.exp.pitch,1);assert.ok(n.round.result.pl.a.loose);
  n=play(team({pitch:4,anchor:0,hooks:[1,3,4]}),WRONG,WRONG);assert.equal(n.exp.pitch,4);
  const R=Math.random;try{
    Math.random=()=>0.01;const u=team({pitch:3});u.round={id:1,phase:"reveal"};const p=g.startPitch(u).round;
    assert.ok(p.ev);if(p.ev==="storm")assert.ok(p.dur<g.MOUNTAINS.iceblade.secs);if(p.ev==="calm")assert.ok(p.scout);
    const v=team({pitch:0});v.round={id:1,phase:"reveal"};Math.random=()=>0.01;assert.equal(g.startPitch(v).round.ev,undefined);
  }finally{Math.random=R;}});
test("the relaxed timer: half as long again on every question, for the whole team",()=>{
  const R=Math.random;try{Math.random=()=>0.99;
    const u=team({pitch:3});u.round={id:1,phase:"reveal"};const d0=g.startPitch(u).round.dur;
    const v=team({pitch:3});v.round={id:1,phase:"reveal"};v.opts={slow:true};const d1=g.startPitch(v).round.dur;
    assert.ok(!g.startPitch(u).round.ev,"no wall event in this test");assert.equal(d1,Math.round(d0*1.5));
  }finally{Math.random=R;}});
test("the daily climb: the same mountain, route and questions for everyone; short; not counted on the map",()=>{
  const d="2026-11-19";assert.equal(g.dailyMtn(d),g.dailyMtn(d));assert.ok([1,2,3].includes(MOUNTAINS[g.dailyMtn(d)].map));
  for(let k=0;k<5;k++)assert.equal(g.dailyQuiz(d,2,k).id,g.dailyQuiz(d,2,k).id);
  assert.notEqual([0,1,2,3].map(k=>g.dailyQuiz(d,2,k).id).join(),[0,1,2,3].map(k=>g.dailyQuiz("2026-11-20",2,k).id).join());
  const t=team({m:g.dailyMtn(d),choice:["A","A"]});t.exp.daily=d;assert.ok(g.total(t.exp)<=8,String(g.total(t.exp)));
  t.round={id:1,phase:"reveal"};t.exp.pitch=1;const a=g.startPitch(JSON.parse(JSON.stringify(t))).round,b=g.startPitch(JSON.parse(JSON.stringify(t))).round;
  assert.equal(a.qid,b.qid);assert.equal(a.ev,undefined);
  const u=team({m:g.dailyMtn(d),choice:["A","A"]});u.exp.daily=d;u.exp.pitch=g.total(u.exp)-1;const n=play(u,RIGHT,RIGHT);
  assert.equal(n.round.result.arrived,"summit");assert.ok(n.stats.daily[d]);assert.equal(n.stats.peaks,undefined);assert.equal(n.stats.trail,undefined);});
test("the lucky charm forgives the first fall of a climb, once",()=>{
  const t=team({pitch:3});t.exp.charm=1;let n=play(t,WRONG,RIGHT);
  assert.equal(pos(n,"a"),3);assert.ok(n.round.result.pl.a.charm);assert.equal(n.exp.charm,0);assert.equal(n.exp.run.falls,0);
  n.round={...n.round,phase:"answer"};n=play(n,WRONG,RIGHT);assert.ok(pos(n,"a")<3);});
test("profiles from two devices merge without losing anything",()=>{
  const a={seen:{"X:1":"moss"},maps:{0:1},peaks:{moss:{g:3,ms:500}},daily:{}},b={seen:{"Y:2":"moss"},maps:{1:1},peaks:{moss:{g:4,ms:400},pineknoll:{g:1}},daily:{"2026-11-19":{ms:90}}};
  const m=g.profMerge(a,b);assert.equal(Object.keys(m.seen).length,2);assert.equal(m.peaks.moss.g,7);assert.equal(m.peaks.moss.ms,400);
  assert.deepEqual(Object.keys(m.maps).sort(),["0","1"]);assert.ok(m.daily["2026-11-19"]);assert.equal(m.peaks.pineknoll.ms,undefined);
  assert.equal(g.weekOf(Date.UTC(2026,10,16)),g.weekOf(Date.UTC(2026,10,22,23)));assert.notEqual(g.weekOf(Date.UTC(2026,10,16)),g.weekOf(Date.UTC(2026,10,15,23)));});
test("choosing climbers: defaults by seat, a choice kept, never both the same",()=>{
  const t=team();assert.equal(g.charOf(t,"a"),"modcut");assert.equal(g.charOf(t,"b"),"redcat");
  t.members.a.char="redcat";t.members.b.char="modcut";assert.equal(g.charOf(t,"a"),"redcat");assert.equal(g.charOf(t,"b"),"modcut");
  t.members.b.char="redcat";assert.notEqual(g.charOf(t,"b"),"redcat");
  delete t.members.a.char;t.members.b.char="modcut";assert.notEqual(g.charOf(t,"b"),"modcut");
  t.members.a.char="nobody";assert.equal(g.charOf(t,"a"),"modcut");
  t.members.a.char="lumberjack";t.members.b.char="woman";assert.equal(g.charOf(t,"a"),"modcut","Birch is out of the game");
  assert.equal(g.charOf(t,"b"),"redcat","Juniper is out of the game");});
test("the ascent score: right answers, less 5 a fall and 2 a rope jerk, never below 0",()=>{
  assert.equal(g.ascentScore({q:10,right:10,falls:1,jerks:1}),93);
  assert.equal(g.ascentScore({q:10,right:1,falls:5}),0);
  assert.equal(g.ascentStars({q:10,right:10}),3);assert.equal(g.ascentStars({q:10,right:6}),2);assert.equal(g.ascentStars({q:10,right:2}),1);});

test("judging only counts real picks",()=>{
  const t=team();t.round.order=[2,0,3,1];
  const o=g.judge(t,{a:{choice:1},b:{choice:"x"},c:{choice:7}});
  assert.equal(o.right,1);assert.deepEqual({...o.picks},{a:1});});

test("each mountain shifts the difficulty a tier, within 1 to 4",()=>{
  const e=m=>Object.assign(g.newExp(1),{m});
  assert.equal(g.tierAt(e("pineknoll"),0),1);assert.equal(g.tierAt(e("sunspire"),0),1);assert.equal(g.tierAt(e("sunspire"),4),3);
  assert.equal(g.tierAt(e("frostfang"),4),4);});

test("a map's theme: about half its questions come from its category",()=>{
  let n=0;for(let i=0;i<400;i++)if(g.pickQuiz(2,[],"Animals").cat==="Animals")n++;
  const base=0.5/9;  // (the other half: one category of ten, mountains and geography at half weight)
  assert.ok(n/400>0.5&&n/400<0.5+base+0.12,String(n/400));
  assert.equal(g.pickQuiz(4,[],"Animals").tier,4);});
test("the mix: mountains and geography are a small share, every category comes up",()=>{
  const c={};for(let i=0;i<4000;i++){const q=g.pickQuiz(1+(i%4),[]);c[q.cat]=(c[q.cat]||0)+1;}
  const mg=((c.Mountains||0)+(c.Geography||0))/4000;
  assert.ok(mg>0.06&&mg<0.17,"mountains and geography: "+mg);
  for(const k of ["Animals","Weather","Nature","Science","Space","History","Food","Sports"])assert.ok(c[k]>250,k+": "+c[k]);
  const d="2026-12-05",seen=new Set();for(let k=0;k<12;k++)seen.add(g.dailyQuiz(d,3,k).id);assert.equal(seen.size,12);});
test("made-up questions: right answer first, rebuilt the same from the id, closer heights on harder pitches",()=>{
  for(let tier=1;tier<=4;tier++)for(let i=0;i<300;i++){const q=g.genQuiz(tier);
    assert.ok(q&&q.o.length>=2&&new Set(q.o).size===q.o.length,q&&q.id);
    assert.deepEqual(g.quizById(q.id+":"+tier).o,q.o);
    const ix=q.id.split(":")[2].split(".").map(Number),P=ix.map(k=>g.PEAKS[k]);
    if(q.gen==="higher"){assert.equal(q.o.length,2);assert.equal(q.o[0],(P[0][1]>P[1][1]?P[0]:P[1])[0]);}
    if(q.gen==="order"){const s=[...P].sort((x,y)=>y[1]-x[1]).map(p=>p[0]).join(", ");assert.equal(q.o[0],s);}
    if(q.gen==="near"){const [a,b]=q.o[0].replace(/,/g,"").replace(" m","").split("–").map(Number);assert.ok(P[0][1]>=a&&P[0][1]<b,q.o[0]);}}
  const hi=t=>{let s=0,n=0;for(let i=0;i<300;i++){const q=g.genQuiz(t);if(q.gen!=="higher")continue;const ix=q.id.split(":")[2].split(".").map(Number);
    s+=Math.abs(g.PEAKS[ix[0]][1]-g.PEAKS[ix[1]][1]);n++;}return s/n;};
  assert.ok(hi(1)>hi(4));});
test("a question the team had lately isn't drawn again while others are left",()=>{
  const pool=QUIZ.filter(q=>q.tier===1),used=pool.slice(1).map(q=>q.id);
  for(let i=0;i<20;i++)assert.equal(g.pickQuiz(1,used).id,pool[0].id);});

test("old saves load into today's shape",()=>{
  const t=g.fixTeam({name:"Old",members:{z:{name:"Z",joined:2},y:{name:"Y",joined:1}},round:{id:3,phase:"ready"}});
  assert.equal(t.exp.v,2);assert.equal(t.round.phase,"map");assert.equal(t.exp.m,null);assert.deepEqual([...g.memberIds(t)],["y","z"]);
  // (the database drops empty arrays and turns sparse ones into objects)
  const u=g.fixTeam({name:"T",members:{},exp:{v:2,n:1,choice:{0:"B"},used:{0:"q1"},pitch:5},round:{id:1,phase:"camp"}});
  assert.deepEqual([...u.exp.choice],["A",null]);assert.deepEqual([...u.exp.used],["q1"]);assert.equal(u.exp.m,"pineknoll");
  assert.equal(g.fixTeam(null),null);});

test("every question is well formed",()=>{
  const ids=new Set(),cats=new Set(["Mountains","Animals","Weather","Geography","Nature","Science","Space","History","Food","Sports"]);
  for(const q of QUIZ){assert.ok(!ids.has(q.id),"duplicate id "+q.id);ids.add(q.id);
    assert.ok([1,2,3,4].includes(q.tier),q.id+" tier");assert.ok(cats.has(q.cat),q.id+" category "+q.cat);
    assert.equal(q.o.length,4,q.id+" options");assert.equal(new Set(q.o).size,4,q.id+" repeats an option");
    for(const k of ["q","hint","x"])assert.ok(typeof q[k]==="string"&&q[k].length>5,q.id+" "+k);}});

test("every tier has enough questions for three climbs of any mountain without a repeat",()=>{
  // the most questions of a tier one climb can ask (with no falls), over every route and mountain
  const most={};
  for(const m of Object.values(MOUNTAINS))for(const a of ["A"])for(const b of ["A"]){const n={};
    for(const t of [...SEG0_TIERS,...FORKS[0][a].tiers,...FORKS[1][b].tiers]){const k=Math.max(1,Math.min(4,t+m.tier));n[k]=(n[k]||0)+1;}
    for(const k in n)most[k]=Math.max(most[k]||0,n[k]);}
  for(const k in most){const have=QUIZ.filter(q=>q.tier===+k).length;assert.ok(have>=3*most[k],`tier ${k}: ${have} questions, a climb can ask ${most[k]}`);}});

test("the maps: five or six mountains each on one road (Greenvale five), opened stop by stop, and the next map once the summit is climbed",()=>{
  const {MAPS}=g,O=MAPS[0].order,L=O.length,first=MAPS[1].order[0],second=MAPS[1].order[1],t=team(),done=k=>{t.stats.peaks={...(t.stats.peaks||{}),[k]:{n:1,pts:50}};};
  assert.ok(MAPS.length>=3);assert.equal(L,4,"Greenvale: Mossback is its camp, Fernhill taken out");for(const M of MAPS.slice(1))assert.ok(M.order.length>=3);for(const M of MAPS)assert.equal(new Set(M.order).size,M.order.length);
  assert.ok(g.isOpen(t,O[0]));assert.ok(!g.isOpen(t,O[1]));assert.ok(!g.isOpen(t,first));assert.equal(g.currentMap(t),0);
  for(let i=0;i<L-1;i++){done(O[i]);assert.ok(g.isOpen(t,O[i+1]),O[i+1]+" opens");if(i<L-2)assert.ok(!g.isOpen(t,O[i+2]),O[i+2]+" stays locked");assert.ok(!g.mapDone(t,0));assert.ok(!g.isOpen(t,first));}
  done(O[L-1]);assert.ok(g.mapDone(t,0));assert.ok(g.isOpen(t,first));assert.equal(g.currentMap(t),1);assert.ok(!g.isOpen(t,second));});

test("progress: one place on the road, from the climbs alone; the next stop is the one after it, never one climbed or locked",()=>{
  const t=team(),O=g.MAPS[0].order,done=k=>{t.stats.peaks={...(t.stats.peaks||{}),[k]:{n:1,pts:50}};},P=()=>g.progress(t,0);
  assert.deepEqual({...P(),order:0},{order:0,pos:-1,at:null,next:O[0],done:false,open:true});
  done(O[0]);assert.equal(P().pos,0);assert.equal(P().next,O[1]);assert.equal(g.stopState(t,O[0]),"done");assert.equal(g.stopState(t,O[1]),"next");assert.equal(g.stopState(t,O[2]),"locked");
  assert.ok(g.isOpen(t,O[0]),"a stop climbed can be climbed again");
  // (a team from the forked trails that skipped a stop: its place is the furthest climbed, the skipped one is open behind it)
  done(O[2]);assert.equal(P().at,O[2]);assert.equal(P().next,O[3]);assert.equal(g.stopState(t,O[1]),"open");assert.equal(g.stopState(t,O[4]),"locked");
  // (climbing a stop behind again doesn't move the team back)
  done(O[1]);assert.equal(P().at,O[2]);
  done(O[O.length-1]);assert.ok(P().done);assert.equal(P().next,null);for(const k of O)assert.ok(g.isOpen(t,k),k+" open on a done map");
  // (the next stop is never one climbed, and never two ahead, in any state of a map)
  for(let m=0;m<1<<O.length;m++){const u=team();O.forEach((k,i)=>{if(m>>i&1)u.stats.peaks={...(u.stats.peaks||{}),[k]:{n:1,pts:50}};});
    const p=g.progress(u,0);if(p.next){assert.ok(!(u.stats.peaks||{})[p.next]);assert.equal(O.indexOf(p.next),p.pos+1);}
    assert.equal(O.filter(k=>g.stopState(u,k)==="next").length,p.next?1:0);}
  // (a map not reached has no next stop, and every stop on it is locked)
  assert.equal(g.progress(team(),1).next,null);for(const k of g.MAPS[1].order)assert.equal(g.stopState(team(),k),"locked");
  // (test.html's switch opens everything, and the next stop is still the one after the team's place)
  g.setAllOpen(true);try{assert.ok(g.isOpen(team(),g.MAPS[3].order[3]));assert.equal(g.progress(team(),3).next,g.MAPS[3].order[0]);}finally{g.setAllOpen(false);}});

test("every road: one leg per stop in the map's order, joined end to end, inside its painting, never crossing itself",()=>{
  for(const [mi,M] of g.MAPS.entries())for(const sh of ["wide","tall"]){const A=M.art[sh];
    const bad=g.checkRoad(mi,sh,A.w,A.h);assert.equal(bad.length,0,M.id+" "+sh+": "+bad.join("; "));
    const r=g.roadOf(mi,sh);assert.equal(r.legs.map(l=>l.to).join(),M.order.join());
    // (the jeep's drive between any two stops is the same points the legs are drawn with, end to end)
    const N=M.order.length;for(let a=-1;a<N;a++)for(let b=a+1;b<N;b++){const d=g.drive(r,a,b),end=r.at[M.order[b]],start=a<0?r.camp:r.at[M.order[a]];
      assert.equal(JSON.stringify(d[d.length-1]),JSON.stringify(end));assert.ok(Math.hypot(d[0][0]-start[0],d[0][1]-start[1])<0.01);}}
  // (and the check does catch a stop parked on top of another, or a stop missing)
  const {ROAD_PATHS}=g,R=ROAD_PATHS["green|wide"],keep=JSON.stringify(R);
  try{R.legs.bramble[R.legs.bramble.length-1]=R.legs.stonehorn[R.legs.stonehorn.length-1].map(v=>v+3);g.roadCacheClear();assert.ok(g.checkRoad(0,"wide",688,384).some(x=>/close/.test(x)));
    delete R.legs.bramble;g.roadCacheClear();assert.ok(g.checkRoad(0,"wide",688,384).length);}
  finally{Object.assign(R,JSON.parse(keep));g.roadCacheClear();}});

test("a team's record from before the maps keeps its climbs",()=>{
  const t=g.fixTeam({name:"T",members:{},exp:{v:2,n:3,m:"frost",choice:[null,null],used:[]},round:{id:4,phase:"answer"},stats:{peaks:{moss:{n:2,pts:80},kebne:{n:1,pts:60}}}});
  assert.equal(t.exp.m,"frostfang");assert.deepEqual({...t.stats.peaks.pineknoll},{n:1,pts:60});assert.equal(t.stats.peaks.kebne,undefined);
  assert.equal(g.progress(t,0).at,"pineknoll");assert.ok(g.isOpen(t,"stonehorn"));});

test("every mountain on a map is harder than the one before it on the trail, and every map harder than the last",()=>{
  const {MAPS,MOUNTAINS}=g;let prev=null;
  for(const M of MAPS)for(const k of M.order){const m=MOUNTAINS[k];
    if(prev){assert.ok(m.secs<=prev.secs,m.id+" time");assert.ok(m.hooks<=prev.hooks,m.id+" hooks");assert.ok(m.tier>=prev.tier,m.id+" tier");}
    prev=m;}});

test("a summit climbed moves the team along the road, with nothing else stored",()=>{
  const u=team({m:"pineknoll",choice:["A","A"]});u.exp.pitch=g.total(u.exp)-1;const n=play(u,RIGHT,RIGHT);
  assert.equal(g.progress(n,0).at,"pineknoll");assert.equal(n.stats.trail,undefined);});

// ---------- the summit prize (js/rules/wardrobe.js) ----------
const seq=xs=>{let i=0;return()=>xs[i++%xs.length];};   // a fixed run of "random" numbers
test("prize: odds favour a three-star climb, and a map's last summit is never common",()=>{
  const o1=g.oddsFor(1,false),o3=g.oddsFor(3,false),om=g.oddsFor(1,true);
  assert.ok(o3.common<o1.common&&o3.legendary>o1.legendary);assert.equal(om.common,0);
  for(const o of [o1,o3])assert.equal(o.common+o.rare+o.epic+o.legendary,100);});
test("prize: a map's last summit gives rare or better, whatever the dice",()=>{
  for(let x=0;x<1;x+=0.05){const p=g.drawPrize(g.oddsFor(1,true),[],seq([x,0.3]));assert.notEqual(p.rarity,"common");}});
test("prize: a piece not owned yet, of the drawn rarity or the nearest one that has one",()=>{
  const commons=g.ITEMS.filter(i=>i.rarity==="common").map(i=>i.id);
  const p=g.drawPrize(g.oddsFor(1,false),commons,seq([0,0]));   // common drawn, all owned: the nearest, rare
  assert.equal(p.rarity,"rare");assert.ok(!p.dup);assert.ok(!commons.includes(p.id));});
test("prize: a duplicate only when every piece is owned, and marked",()=>{
  const all=g.ITEMS.map(i=>i.id),p=g.drawPrize(g.oddsFor(3,false),all,seq([0.99,0.5]));
  assert.equal(p.dup,1);assert.equal(p.rarity,"legendary");});
test("prize: one for each climber, each by their own collection",()=>{
  const all=g.ITEMS.map(i=>i.id),P=g.drawPrizes(["a","b"],{a:{got:all},b:{got:[]}},1,false,seq([0.1,0.2]));
  assert.equal(P.a.dup,1);assert.ok(!P.b.dup);});
test("prize: taken into a profile once per summit, counted, and merged across devices",()=>{
  let p={};p=g.takePrize(p,"T:1",{id:"cone"});const q=g.takePrize(p,"T:1",{id:"banana"});
  assert.equal(q,p,"the same summit's prize isn't taken twice");p=g.takePrize(p,"T:2",{id:"cone"});
  assert.deepEqual({...p.wardrobe},{cone:2});
  const m=g.mergeWardrobe({wardrobe:{cone:2},prized:{"T:1":"cone"}},{wardrobe:{cone:1,cape:1},prized:{"U:3":"cape"}});
  assert.deepEqual({...m.wardrobe},{cone:2,cape:1});assert.equal(Object.keys(m.prized).length,2);});
test("prize: Ash's pieces only come to a climber playing Ember",()=>{
  const all=g.ITEMS.filter(i=>!i.soon&&i.id!=="nemes").map(i=>i.id);let got=0;
  for(let x=0;x<1;x+=0.01){const p=g.drawPrize(g.oddsFor(3,false),all,seq([x,0.5,0.3]),"lumberjack");assert.notEqual(p.id,"nemes");}
  for(let x=0;x<1;x+=0.01){const p=g.drawPrize(g.oddsFor(3,false),all,seq([x,0.5,0.3]),"redcat");if(p.id==="nemes")got++;}
  assert.ok(got>0,"an Ember player can win it");
  const P=g.drawPrizes(["a"],{a:{got:all,char:"woman"}},3,false,seq([0.5,0.5]));assert.notEqual(P.a.id,"nemes");});
test("prize: worn pieces are owned, one per slot, a costume taking two",()=>{
  const own=["cone","party","chicken","cape","beard"];
  assert.deepEqual([...g.fitWear(["cone","party","cape"],own)],["party","cape"],"two hats: the later one");
  assert.deepEqual([...g.fitWear(["cone","chicken"],own)],["chicken"],"the costume's hood takes the hat's place");
  assert.deepEqual([...g.fitWear(["banana","beard"],own)],["beard"],"not owned: not worn");});

test("prize: drawn at the summit for both climbers, keyed by the summit",()=>{
  const t=team();t.exp.run={g:7,mapDone:0};const P=g.newPrize(t,1000,seq([0.5]));
  assert.equal(P.key,"ABC123:"+t.exp.n);assert.equal(P.t0,1000);assert.deepEqual(Object.keys(P.items).sort(),["a","b"]);
  for(const v of Object.values(P.items))assert.notEqual(v.rarity,"common");});
test("prize delivery: the bird's flight, then both untie, the same on every device",()=>{
  const C=g.PRIZE,P={t0:0,items:{a:{},b:{}}},at=(s)=>g.prizeStage(P,s*1000).st;
  assert.equal(at(-1),"none");assert.equal(at(1),"fly");assert.equal(at(C.land+30),"open","waits for both to untie");
  P.open={a:40000};assert.equal(at(41),"open","one alone isn't enough");
  P.open.b=42000;assert.equal(at(43),"reveal");assert.equal(at(42+C.reveal+1),"choose","then each picks: wear it or bag it");
  P.pick={a:{as:"wear",t:(42+C.reveal+2)*1000}};assert.equal(at(42+C.reveal+3),"choose","one pick isn't enough");
  assert.deepEqual({...g.pickOf(P,"a")},{as:"wear",t:(42+C.reveal+2)*1000});assert.equal(g.pickOf(P,"b"),null);
  P.pick.b={as:"bag",t:(42+C.reveal+4)*1000};const L=42+C.reveal+4;
  assert.equal(at(L+0.5),"leave");assert.equal(at(L+C.leave+0.5),"done");
  delete P.pick.b;assert.equal(at(42+C.reveal+C.choose-1),"choose");assert.equal(at(42+C.reveal+C.choose+0.5),"leave","time up: the rest stays in the bag");
  assert.equal(g.pickOf({t0:0,items:{a:{}},open:{a:0},pick:{a:{as:"x",t:0}}},"a").t,Math.round((C.land+C.reveal)*1000),"a pick never flies before the burst ends");
  const Q={t0:0,items:{a:{}},open:{a:1000}};assert.equal(g.prizeStage(Q,(C.land-1)*1000).st,"fly","not before the bundle lands");
  assert.equal(g.prizeStage(Q,(C.land+0.5)*1000).st,"reveal","untied early, it opens as it lands");});
// ---------- the wardrobe's pieces and merging (js/rules/inventory.js, merge.js) ----------
// (a profile that won these items at summits T:1, T:2, ...)
const won=(...ds)=>{let p={};ds.forEach((d,i)=>{p=g.takePrize(p,"T:"+(i+1),{id:d});});return p;};
test("wardrobe: every piece won is its own, with its own id, and an old count without summits still counts",()=>{
  const inv=g.inventory(won("cone","cone","cape"));
  assert.equal(inv.items.length,3);assert.equal(inv.byDef.cone.length,2);assert.notEqual(inv.byDef.cone[0].id,inv.byDef.cone[1].id);
  const old=g.inventory({wardrobe:{party:2},prized:{"T:1":"party"}});assert.equal(old.byDef.party.length,2,"one by its summit, one from the old count");});
test("wardrobe: one jacket, one climber; taking it moves it",()=>{
  let p=won("puffer");const id=g.inventory(p).byDef.puffer[0].id;
  p=g.equip(p,"lumberjack",id,1).p;let r=g.equip(p,"woman",id,2);
  assert.equal(r.from,"lumberjack");const O=g.outfitsOf(r.p);
  assert.deepEqual([...O.woman],[id]);assert.deepEqual([...O.lumberjack],[],"Birch no longer wears it");
  assert.equal(Object.values(g.wornBy(O)).length,1);});
test("wardrobe: two jackets, two climbers, each wearing their own",()=>{
  let p=won("puffer","puffer");const [a,b]=g.inventory(p).byDef.puffer.map(x=>x.id);
  p=g.equip(p,"lumberjack",a,1).p;const r=g.equip(p,"woman",b,2);assert.equal(r.from,null);
  const O=g.outfitsOf(r.p);assert.deepEqual([...O.lumberjack],[a]);assert.deepEqual([...O.woman],[b]);});
test("wardrobe: one piece per slot, a costume taking two; a piece on two climbers stays with the one changed last",()=>{
  let p=won("cone","party","cape");const I=g.inventory(p),[cone,party,cape]=["cone","party","cape"].map(d=>I.byDef[d][0].id);
  p=g.equip(p,"woman",cone,1).p;p=g.equip(p,"woman",cape,2).p;p=g.equip(p,"woman",party,3).p;
  assert.deepEqual([...g.wearDefs(p,"woman")].sort(),["cape","party"],"the new hat replaces the old");
  const clash={...p,outfits:{woman:[party],lumberjack:[party]},outfitAt:{woman:5,lumberjack:9}};
  const O=g.outfitsOf(clash);assert.deepEqual([...O.lumberjack],[party]);assert.deepEqual([...O.woman],[]);
  assert.deepEqual([...g.outfitsOf(g.unequip(p,"woman",cape,4)).woman],[party]);});
test("wardrobe: the old single outfit becomes the played climber's",()=>{
  const p={...won("cone","cape"),wear:["cape","cone"]},q=g.adoptWear(p,"modcut",1);
  assert.deepEqual([...g.wearDefs(q,"modcut")].sort(),["cape","cone"]);assert.equal(g.adoptWear(q,"woman"),q,"once only");});
test("merge: only spare pieces: never the last one, never one worn, never legendary",()=>{
  let p=won("cone","cone","cone","party","banana","banana");const I=g.inventory(p);
  p=g.equip(p,"woman",I.byDef.cone[1].id,1).p;
  const sp=g.spares(p);assert.equal(sp.cone.length,2,"three cones: the worn one is the one kept, two are spare");assert.ok(!sp.cone.some(x=>x.id===I.byDef.cone[1].id));
  assert.ok(!sp.party,"the only party hat");assert.ok(!sp.banana,"legendary is protected");
  assert.equal(g.mergeCheck(p,[I.byDef.cone[1].id,I.byDef.cone[2].id,I.byDef.cone[0].id]).ok,false);});
test("merge: three spares of one rarity; the chances shown are the ones rolled, adding to 100",()=>{
  assert.equal(g.MERGE.outcomes.reduce((a,o)=>a+o.p,0),100);
  const p=won("cone","cone","party","party","explorer","explorer","viking"),sp=g.spares(p),ids=[sp.cone[0].id,sp.party[0].id,sp.explorer[0].id];
  const c=g.mergeCheck(p,ids);assert.ok(c.ok);assert.equal(c.rarity,"common");
  assert.equal(g.mergeCheck(p,ids.slice(0,2)).why,"count");
  const odds=g.mergeOdds("common",["cone"],["viking"]);assert.deepEqual(odds.map(o=>o.p),g.MERGE.outcomes.map(o=>o.p));
  assert.ok(odds[0].pool.every(it=>it.rarity==="rare"));assert.ok(odds[1].pool.every(it=>it.rarity==="common"&&it.id!=="cone"));});
test("merge: the pieces are used up exactly once, the result added once, and a second merge changes nothing",()=>{
  const p=won("cone","cone","party","party","explorer","explorer"),sp=g.spares(p),ids=[sp.cone[0].id,sp.party[0].id,sp.explorer[0].id];
  const r=g.doMerge(p,ids,"u1",100),inv=g.inventory(r.p);
  for(const x of ids)assert.ok(!inv.has(x),"used up");assert.equal(inv.items.length,3+(r.piece?1:0));
  if(r.piece)assert.equal(inv.get(r.piece).d,r.rec.out);
  const again=g.doMerge(r.p,ids,"u1",200);assert.equal(again.p,r.p);assert.ok(again.again);
  assert.deepEqual(g.doMerge(p,ids,"u1",100).rec,r.rec,"the same pieces always give the same outcome");});
test("merge: across devices nothing comes back and nothing doubles",()=>{
  const p=won("cone","cone","party","party","explorer","explorer"),sp=g.spares(p),ids=[sp.cone[0].id,sp.party[0].id,sp.explorer[0].id];
  const a=g.doMerge(p,ids,"u1",100).p,m=g.profMerge(p,a),inv=g.inventory(m);
  for(const x of ids)assert.ok(!inv.has(x),"the other device's copy doesn't bring them back");
  // (both devices merged a shared piece offline: the later merge does nothing)
  const b={...p,merges:{mzz:{in:[ids[0],"T:x","T:y"],out:"viking",r:"up",at:200}}};
  const both=g.inventory(g.profMerge(a,b));assert.ok(!both.has("m:mzz"),"a merge of pieces already used gives nothing");});
test("merge: over many merges the outcomes follow the chances",()=>{
  const n={up:0,same:0,none:0};
  for(let i=0;i<3000;i++){const p=won("cone","cone","party","party","explorer","explorer"),sp=g.spares(p),ids=[sp.cone[0].id,sp.party[0].id,sp.explorer[0].id];
    const r=g.doMerge(p,ids,"player"+i,1);n[r.rec.r]++;}
  assert.ok(Math.abs(n.up/3000-0.6)<0.04&&Math.abs(n.same/3000-0.25)<0.04&&Math.abs(n.none/3000-0.15)<0.04,JSON.stringify(n));});
test("wardrobe: a companion's piece only on a climber who has that companion (Ash's nemes on Ember)",()=>{
  let p=won("nemes");const id=g.inventory(p).byDef.nemes[0].id;
  assert.equal(g.equip(p,"lumberjack",id,1),null,"Birch has no Ash");
  p=g.equip(p,"redcat",id,2).p;assert.deepEqual([...g.wearDefs(p,"redcat")],["nemes"]);
  const bad={...p,outfits:{lumberjack:[id]},outfitAt:{lumberjack:3}};assert.deepEqual([...g.outfitsOf(bad).lumberjack],[]);
  assert.ok(g.fits(g.itemById("cone"),"redcat")&&!g.fits(g.itemById("nemes"),"woman"));});
test("words: rude words are caught, plain or lightly disguised, in English and Turkish",()=>{
  for(const x of ["fuck off","F U C K","f.u.c.k","Sh1t","shiiiit","BITCH","orospu","s1ktir","Siktir git","göt","piç","yarrak","@sshole","Nazi climbers"])
    assert.ok(g.isRude(x),x);});
test("words: innocent names and words pass",()=>{
  for(const x of ["Scunthorpe","Peacock Peak","Sikkim Seekers","Göteborg","Class Act","I got it","sık sık","Summit Seekers","Grape","Dickens","Bitcoin","Ayşe","Mehmet","OC","pic of the top","Assumption","Glass Holes"])
    assert.ok(!g.isRude(x),x);});
test("words: a message keeps its words with the rude ones starred out",()=>{
  assert.equal(g.cleanText("go shit now"),"go ★★★★ now");assert.equal(g.cleanText("nice climb"),"nice climb");
  assert.ok(!/fuck/i.test(g.cleanText("f u c k you")));});
// camp (T16): both pick; the same piece is taken, two different ones are drawn between, a lone pick waits a while
const campT=(votes,draw)=>{const t=team();t.round={id:9,phase:"camp",stage:0,votes,...(draw?{draw}:{})};return t;};
test("camp: nobody picked, then one pick waits for the partner, then stands",()=>{
  assert.equal(g.campState(campT({}),0).kind,"open");
  const w=g.campState(campT({a:{bonus:"hook",at:1000}}),5000);assert.equal(w.kind,"wait");assert.equal(w.left,g.CAMP_WAIT-4000);
  const late=g.campState(campT({a:{bonus:"hook",at:1000}}),1000+g.CAMP_WAIT);assert.deepEqual([late.kind,late.k],["pick","hook"]);});
test("camp: the same piece is taken, two different ones go to a draw",()=>{
  const s=g.campState(campT({a:{bonus:"chalk",at:1},b:{bonus:"chalk",at:2}}),3);assert.deepEqual([s.kind,s.k],["pick","chalk"]);
  const d=g.campState(campT({a:{bonus:"chalk",at:1},b:{bonus:"scout",at:2}}),3);assert.equal(d.kind,"differ");assert.equal(d.o.join(),"chalk,scout");});
test("camp: the draw's light alternates between the two picks and lands on the winner",()=>{
  for(const w of [0,1]){const d={o:["hook","chalk"],w,at:0};
    assert.equal(g.drawAt(d,-1).lit,null);
    let prev=null,flips=0;for(let ms=0;ms<=g.DRAW_MS+50;ms+=5){const x=g.drawAt(d,ms);if(x.lit!==prev){flips++;prev=x.lit;}assert.ok(d.o.includes(x.lit));}
    assert.ok(flips>=10,"it flicks back and forth");
    const end=g.drawAt(d,g.DRAW_MS+500);assert.ok(end.landed);assert.equal(end.lit,d.o[w]);
    assert.ok(!g.drawDone(d,g.DRAW_MS));assert.ok(g.drawDone(d,g.DRAW_MS+g.DRAW_HOLD));}
  assert.equal(g.newDraw(["a","b"],0,()=>0.2).w,0);assert.equal(g.newDraw(["a","b"],0,()=>0.7).w,1);
  assert.equal(g.campState(campT({},{o:["a","b"],w:0,at:0}),0).kind,"draw");});
console.log(failed?`\n${failed} failed`:"\nall passed");process.exit(failed?1:0);
