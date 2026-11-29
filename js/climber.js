"use strict";
/* ============================== THE CLIMBER: PROFILE, LEADERBOARDS, DAILY CLIMB, KIT ==============================
   The profile is the climber's own, across every rope team they climb with: summits, stars won on each mountain,
   maps collected, best times and daily climbs. It's kept on the device, and on the account when signed in (merged,
   so two devices never undo each other). Each summit is counted once, by the team and the expedition.

   Leaderboards: the fastest three-star ascent of each mountain, by rope team, all-time (lb/<mountain>/<team>) and
   this week (lbw/<week>/<mountain>/<team>); and each day's daily climb (lbd/<day>/<team>), fastest to the top.

   The kit: rope colours and summit flags, won by collecting maps and stars, and the lucky charm (three maps), which
   forgives one fall a climb. The team's choice is kept on the team (t.look), so both climbers see the same rope. */

/* ---------- profile ---------- */
function profile(){const p=LS.get("profile",null)||{};
  for(const k of ["peaks","maps","seen","daily","started","runs","pts","days","ach"])p[k]=p[k]&&typeof p[k]==="object"?p[k]:{};return p;}
function profMerge(a,b){const o={peaks:{},maps:{},seen:{},daily:{},started:{},runs:{},pts:{},days:{},ach:{}};
  for(const P of [a,b]){if(!P)continue;
    Object.assign(o.seen,P.seen||{});Object.assign(o.maps,P.maps||{});Object.assign(o.started,P.started||{});Object.assign(o.runs,P.runs||{});
    for(const [k,v] of Object.entries(P.peaks||{})){const m=o.peaks[k]||{g:0};o.peaks[k]={g:(m.g|v.g)||0,...((m.ms||v.ms)?{ms:Math.min(m.ms||Infinity,v.ms||Infinity)}:{})};}
    for(const [k,v] of Object.entries(P.daily||{})){const m=o.daily[k];if(!m||(v.ms&&v.ms<m.ms))o.daily[k]=v;}
    // (points per expedition only ever grow, so the larger of two devices' tallies is the true one)
    for(const [k,v] of Object.entries(P.pts||{})){const m=o.pts[k];if(!m||(v&&v.v>m.v))o.pts[k]=v;}
    Object.assign(o.days,P.days||{});
    // (badges, once earned, are kept: the earliest date wins)
    for(const [k,v] of Object.entries(P.ach||{}))o.ach[k]=o.ach[k]?Math.min(o.ach[k],v):v;
    if(P.avatar)o.avatar=P.avatar;}
  return o;}
function profSave(p){LS.set("profile",p);
  if(typeof acctNamed==="function"&&acctNamed())fb.put("users/"+ACCT.user.uid+"/profile",p).catch(()=>{});}
// the player's avatar: a face for the account icon and the profile, any climber's or Ash the cat's (until one is
// picked, the face of the climber they play)
const AVATARS=[{id:"lumberjack",name:"Birch"},{id:"woman",name:"Juniper"},{id:"modcut",name:"Onyx"},{id:"redcat",name:"Ember"},{id:"ash",name:"Ash"}];
function avatarOf(){const a=profile().avatar;return AVATARS.some(x=>x.id===a)?a:myChar();}
const avatarSrc=id=>asset(`assets/avatars/${id}.png`);
function setAvatar(id){if(!AVATARS.some(x=>x.id===id))return;const p=profile();p.avatar=id;profSave(p);if(typeof acctRender==="function")acctRender();}
// (signing in: the account's profile and this device's become one)
async function profSync(uid){try{const r=await fb.get("users/"+uid+"/profile");const p=profMerge(profile(),r);LS.set("profile",p);await fb.put("users/"+uid+"/profile",p);}catch(e){}}
const profSummits=p=>Object.keys(p.seen).length;
function profNumbers(p){const runs=Object.values(p.runs),sum=k=>runs.reduce((a,r)=>a+(r[k]||0),0),summits=profSummits(p);
  const played=Math.max(Object.keys(p.started).length,summits),best=runs.reduce((a,r)=>Math.max(a,r.pts||0),0);
  const fastest=Object.values(p.peaks).reduce((a,v)=>v.ms&&v.ms<a?v.ms:a,Infinity),q=sum("q");
  return {played,summits,unfinished:Math.max(0,played-summits),rate:played?Math.round(100*summits/played):0,best:runs.length?best:null,
    fastest:fastest<Infinity?fastest:null,stars:profStars(p),maps:Object.keys(p.maps).length,daily:Object.keys(p.daily).length,
    q,acc:q?Math.round(100*sum("right")/q):null,falls:sum("falls")};}
const profStars=p=>Object.values(p.peaks).reduce((a,v)=>a+popc(v.g||0),0);

// the profile's progress: rank and points with the way to the next rank, the streak, and the journey through the maps
function progressHtml(p){const pts=profPoints(p),R=rankOf(pts),sk=profStreak(p),fmtN=n=>n.toLocaleString("en-GB");
  const maps=MAPS.map((M,i)=>{const ks=M.steps.flat(),st=ks.reduce((a,k)=>a+popc((p.peaks[k]||{}).g||0),0),of=ks.length*3,got=!!p.maps[i];
    return `<li class="${got?"got":""}"><b lang="en">${esc(M.name)}</b><span class="pf-jbar"><i style="width:${Math.round(100*st/of)}%"></i></span><span>${ICON.star}${st}/${of}</span>${got?`<em>${tt("Collected")}</em>`:""}</li>`;}).join("");
  return `<div class="pf-prog"><div class="pf-rk"><b>${esc(R.name)}</b><span>${tt("{n} points",{n:fmtN(pts)})}</span></div>
    <span class="pf-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(R.k*100)}" aria-label="${tt("Progress to the next rank")}"><i style="width:${Math.round(R.k*100)}%"></i></span>
    <div class="pf-next">${R.next?tt("{n} to {rank}",{n:fmtN(R.next-pts),rank:esc(R.nextName)}):tt("The highest rank")}${sk?" · "+tt("{n}-day streak",{n:sk}):""}</div>
    <p class="pf-how">${tt("Right answers 10–25 · both right +5 · summit 100–350 · star 40 · map 250 · daily climb 75")}</p></div>
    <div class="gs-label">${tt("Journey")}</div><ol class="pf-journey">${maps}</ol>`;}

/* ---------- points and ranks ----------
   Points come from two places. Each question answered right is worth 5 + 5 a tier (10 at the foot of the wall, 25 on
   the summit push), and 5 more when both climbers got it; these are kept per expedition (pts[team:n] = {r, v}: the
   last round counted and the tally), so two devices merge by taking the larger tally. The rest follows from what the
   profile already holds, so it can never be counted twice: a summit is worth 100 and 50 more for each map further
   on, a star 40, a map collected 250, a daily climb finished 75. The total sets the rank. */
const RANKS=[[0,tt("Hiker")],[250,tt("Scrambler")],[750,tt("Trailblazer")],[1500,tt("Climber")],[3000,tt("Mountaineer")],[5000,tt("Alpinist")],[8000,tt("Summiteer")],[12000,tt("Legend of the Peaks")]];
const summitPts=m=>100+50*((MOUNTAINS[m]||{}).map||0);
function roundPts(t,id,o){const x=(o.pl||{})[id];if(!x||!x.ok)return 0;const q=quizById(t.round.qid),tier=(q&&q.tier)||2,ids=memberIds(t);
  return 5+5*tier+(ids.length>1&&ids.every(i=>(o.pl[i]||{}).ok)?5:0);}
function profPoints(p){const fromRounds=Object.values(p.pts).reduce((a,v)=>a+((v&&v.v)||0),0);
  const summits=Object.entries(p.runs).reduce((a,[k,r])=>a+(r.m&&MOUNTAINS[r.m]&&!String(p.seen[k]||"").startsWith("@")?summitPts(r.m):0),0);
  return fromRounds+summits+40*profStars(p)+250*Object.keys(p.maps).length+75*Object.keys(p.daily).length;}
function rankOf(pts){let i=0;while(i+1<RANKS.length&&pts>=RANKS[i+1][0])i++;const [lo,name]=RANKS[i],next=RANKS[i+1];
  return {i,name,lo,next:next?next[0]:null,nextName:next?next[1]:null,k:next?(pts-lo)/(next[0]-lo):1};}
// days on which this climber answered a question, for the streak: consecutive days up to today (or yesterday)
const dayKey=(ms=Date.now())=>new Date(ms).toISOString().slice(0,10);
function profStreak(p){let n=0,d=Date.now();if(!p.days[dayKey(d)])d-=864e5;while(p.days[dayKey(d)]){n++;d-=864e5;}return n;}
// the next map to work on and how many of its stars are won: what the title shows under Continue
function profWhere(p){let mi=0;while(mi<MAPS.length-1&&p.maps[mi])mi++;const M=MAPS[mi],ks=M.steps.flat(),st=ks.reduce((a,k)=>a+popc((p.peaks[k]||{}).g||0),0);
  return {mi,name:M.name,stars:st,of:ks.length*3,all:Object.keys(p.maps).length>=MAPS.length};}
// a round's points into the profile, once; a new rank is announced
function pointsSeen(t){const r=t.round,e=t.exp,o=r.result;if(r.phase!=="reveal"||!o||!o.pl||!o.pl[S.uid]||!e||!e.m)return;
  const key=`${t.code||S.code}:${e.n}`,p=profile(),was=p.pts[key]||{r:0,v:0};if(r.id<=was.r)return;
  const before=profPoints(p),gain=roundPts(t,S.uid,o);p.pts[key]={r:r.id,v:was.v+gain};p.days[dayKey()]=1;
  for(const k of Object.keys(p.days).sort().slice(0,-120))delete p.days[k];
  profSave(p);badgesSeen(p);const a=rankOf(before),b=rankOf(profPoints(p));
  if(b.i>a.i)setTimeout(()=>{toast(tt("New rank: {rank}!",{rank:b.name}));sfx("fanfare");if(typeof buzz==="function")buzz("arrive");},2600);}

/* ---------- badges ----------
   Earned from what the profile holds, so nothing new has to be counted; once earned a badge is kept in p.ach
   ({id: when}) even if what earned it is later pruned (the days of a streak). A profile's first check files the
   badges it already deserves quietly; after that each new one is announced. */
const BADGES=[
  {id:"summit1",icon:"flag",name:tt("First summit"),desc:tt("Reach the top of a mountain"),ok:(p,N)=>N.summits>=1},
  {id:"clean",icon:"heart",name:tt("Clean climb"),desc:tt("Summit with no falls"),ok:(p,N,R)=>R.some(r=>r.g&2)},
  {id:"free",icon:"anchor",name:tt("Free climb"),desc:tt("Summit with no hooks used"),ok:(p,N,R)=>R.some(r=>r.g&4)},
  {id:"stars3",icon:"star",name:tt("Three stars"),desc:tt("Win all three stars on a mountain"),ok:p=>Object.values(p.peaks).some(v=>popc(v.g||0)===3)},
  {id:"sharp",icon:"up",name:tt("Sharp minds"),desc:tt("Summit with 90% right (10+ questions)"),ok:(p,N,R)=>R.some(r=>r.q>=10&&r.right>=.9*r.q)},
  {id:"flawless",icon:"up",name:tt("Flawless"),desc:tt("Summit without a wrong answer (8+ questions)"),ok:(p,N,R)=>R.some(r=>r.q>=8&&r.right>=r.q)},
  {id:"swift",icon:"rope",name:tt("Swift ascent"),desc:tt("Summit in under 10 minutes"),ok:(p,N,R)=>R.some(r=>r.ms>0&&r.ms<6e5)},
  {id:"summit10",icon:"flag",name:tt("Peak bagger"),desc:tt("Reach 10 summits"),ok:(p,N)=>N.summits>=10},
  {id:"map1",icon:"mtn",name:tt("Cartographer"),desc:tt("Collect a map"),ok:(p,N)=>N.maps>=1},
  {id:"mapstars",icon:"star",name:tt("Star chart"),desc:tt("Every star on one map"),ok:p=>MAPS.some(M=>M.steps.flat().every(k=>popc((p.peaks[k]||{}).g||0)===3))},
  {id:"mapall",icon:"mtn",name:tt("Every map"),desc:tt("Collect all the maps"),ok:(p,N)=>N.maps>=MAPS.length},
  {id:"daily1",icon:"tent",name:tt("Daily climber"),desc:tt("Finish a daily climb"),ok:(p,N)=>N.daily>=1},
  {id:"daily7",icon:"tent",name:tt("Regular"),desc:tt("Finish 7 daily climbs"),ok:(p,N)=>N.daily>=7},
  {id:"streak3",icon:"rope",name:tt("On a roll"),desc:tt("Play 3 days running"),ok:p=>bestStreak(p)>=3},
  {id:"streak7",icon:"rope",name:tt("Week on the rope"),desc:tt("Play 7 days running"),ok:p=>bestStreak(p)>=7},
  {id:"streak30",icon:"rope",name:tt("Mountain life"),desc:tt("Play 30 days running"),ok:p=>bestStreak(p)>=30},
  {id:"right100",icon:"heart",name:tt("Know-it-all"),desc:tt("100 right answers on summited climbs"),ok:(p,N)=>N.rightN>=100},
  {id:"right500",icon:"heart",name:tt("Walking atlas"),desc:tt("500 right answers on summited climbs"),ok:(p,N)=>N.rightN>=500},
  {id:"alpinist",icon:"up",name:tt("Alpinist"),desc:tt("Reach the rank of Alpinist"),ok:p=>profPoints(p)>=5000},
  {id:"legend",icon:"star",name:tt("Legend"),desc:tt("Reach the highest rank"),ok:p=>profPoints(p)>=RANKS[RANKS.length-1][0]}];
// the longest run of consecutive days in the profile's days played
function bestStreak(p){const ks=Object.keys(p.days).sort();let best=0,n=0,prev=0;
  for(const k of ks){const d=Date.parse(k);n=prev&&d-prev<=864e5+36e5?n+1:1;best=Math.max(best,n);prev=d;}return best;}
function badgesOf(p){const R=Object.values(p.runs),N={summits:profSummits(p),maps:Object.keys(p.maps).length,daily:Object.keys(p.daily).length,
    rightN:R.reduce((a,r)=>a+(r.right||0),0)};
  return BADGES.filter(B=>p.ach[B.id]||(()=>{try{return B.ok(p,N,R);}catch(e){return false;}})());}
// new badges into the profile (and announced, after a moment so they don't talk over the result)
function badgesSeen(p){const was=!!p.ach._,got=badgesOf(p).filter(B=>!p.ach[B.id]);if(!got.length&&was)return;
  for(const B of got)p.ach[B.id]=Date.now();p.ach._=1;profSave(p);if(!was||!got.length)return;
  setTimeout(()=>{toast(tt("Badge earned: {name}",{name:got[0].name})+(got.length>1?" "+tt("(+{n} more)",{n:got.length-1}):""));sfx("fanfare");},4400);}
function badgesHtml(p){const have=new Set(badgesOf(p).map(B=>B.id));
  return `<div class="gs-label">${tt("Badges")} <small>${have.size}/${BADGES.length}</small></div><ul class="pf-badges">${BADGES.map(B=>{const on=have.has(B.id);
    return `<li class="${on?"on":""}" title="${esc(B.desc)}"><i aria-hidden="true">${ICON[B.icon]}</i><b>${esc(B.name)}</b><span>${esc(B.desc)}</span><em class="sr">${on?tt("Earned"):tt("Not yet earned")}</em></li>`;}).join("")}</ul>`;}

// a summit, seen by one of its climbers: into the profile, once, and onto the leaderboards
function climberSeen(t){const r=t.round,e=t.exp;if(TV()||!t.members[S.uid]||!e||!e.m)return;
  pointsSeen(t);
  // (a climb counts as played once its first question is up)
  {const k=`${t.code||S.code}:${e.n}`;if(r.phase==="answer"){const p=profile();if(!p.started[k]){p.started[k]=Date.now();profSave(p);}}}
  const top=r.phase==="summit"||(r.phase==="reveal"&&r.result?.arrived==="summit");if(!top||!e.run||e.run.g==null)return;
  const key=`${t.code||S.code}:${e.n}`,p=profile();if(p.seen[key])return;
  const run=e.run;p.started[key]=p.started[key]||Date.now();
  p.runs[key]={q:run.q||0,right:run.right||0,falls:run.falls||0,pts:run.pts??0,ms:run.ms||0,m:e.m,g:run.g,at:Date.now()};
  if(e.daily){p.seen[key]="@"+e.daily;const d=p.daily[e.daily];if(!d||(run.ms&&run.ms<d.ms))p.daily[e.daily]={ms:run.ms||0,g:run.g,right:run.right||0,q:run.q||0};}
  else{p.seen[key]=e.m;const m=p.peaks[e.m]||{g:0};p.peaks[e.m]={g:m.g|run.g,...((m.ms||run.ms)?{ms:Math.min(m.ms||Infinity,run.ms||Infinity)}:{})};
    const M=MT(e);if(M.final)p.maps[M.map]=1;}
  profSave(p);badgesSeen(p);lbSubmit(t);}

/* ---------- leaderboards ---------- */
const weekOf=(ms=Date.now())=>"w"+Math.floor((ms/864e5+3)/7); // (weeks start on Monday, UTC)
async function lbPut(path,entry){try{const old=await fb.get(path);if(old&&old.ms&&old.ms<=entry.ms)return;await fb.put(path,entry);delete LBC[path.split("/").slice(0,-1).join("/")];}catch(e){}}
function lbSubmit(t){const e=t.exp,run=e.run,code=t.code||S.code;if(!run||!run.ms||!/^[A-Z0-9]{6}$/.test(code))return;
  const entry={name:String(t.name||tt("Rope team")).slice(0,40),ms:Math.round(run.ms),at:Date.now()};
  if(e.daily){lbPut(`lbd/${e.daily}/${code}`,{...entry,right:run.right||0,q:run.q||0});return;}
  if(run.g!==7)return;
  lbPut(`lb/${e.m}/${code}`,entry);lbPut(`lbw/${weekOf()}/${e.m}/${code}`,entry);}
// the top of a board: fastest first. (A query on the real database; the test database is small, so it's sorted here)
const LBC={};
async function lbTop(path,n=10){const c=LBC[path];if(c&&Date.now()-c.at<60000)return c.rows;
  let v;if(window.TEST)v=await fb.get(path);
  else{await acctWait();const q=`orderBy=%22ms%22&limitToFirst=${n}`+(ACCT.token?`&auth=${encodeURIComponent(ACCT.token)}`:"");
    const r=await fetch(`${FB}/${path}.json?${q}`);if(!r.ok)throw new Error("lb "+r.status);v=await r.json();}
  const rows=Object.entries(v||{}).filter(([k,x])=>x&&x.ms>0).map(([k,x])=>({code:k,...x})).sort((a,b)=>a.ms-b.ms).slice(0,n);
  LBC[path]={at:Date.now(),rows};return rows;}
function lbRows(rows,empty){if(!rows)return `<p class="note">${tt("Loading…")}</p>`;if(!rows.length)return `<p class="note">${empty}</p>`;
  return `<ol class="lbl">${rows.map((x,i)=>`<li class="${x.code===S.code?"me":""}"><i>${i+1}</i><b>${esc(x.name)}</b><span>${fmtDur(x.ms)}</span></li>`).join("")}</ol>`;}
// fill a board in place: from what's known at once, then again when the fresh one arrives (if it's still on screen)
function lbFill(el,path,empty){if(!el)return;const c=LBC[path];el.innerHTML=lbRows(c&&c.rows,empty);el.dataset.path=path;
  lbTop(path,8).then(rows=>{if(el.isConnected&&el.dataset.path===path)el.innerHTML=lbRows(rows,empty);})
    .catch(()=>{if(el.isConnected&&el.dataset.path===path)el.innerHTML=`<p class="note">${tt("Couldn't load the leaderboard.")}</p>`;});}

/* ---------- the kit: rope colours, summit flags, the lucky charm ---------- */
const ROPES=[{id:"orange",name:tt("Orange"),maps:0,c:{l:"#ffc27a",m:"#e8792b",s:"#b3521a"}},{id:"blue",name:tt("Glacier blue"),maps:1,c:{l:"#a8d4ff",m:"#3c86e0",s:"#1f4f96"}},
  {id:"green",name:tt("Moss green"),maps:2,c:{l:"#bdf08e",m:"#4caf3c",s:"#2a6e22"}},{id:"violet",name:tt("Violet"),maps:4,c:{l:"#e2b6ff",m:"#9a4ee0",s:"#5c2496"}},
  {id:"gold",name:tt("Gold"),maps:6,c:{l:"#fff0a0",m:"#f2c233",s:"#a87a10"}}];
const FLAGS=[{id:"red",name:tt("Red"),stars:0,c:"#d23c2a"},{id:"blue",name:tt("Blue"),stars:12,c:"#3c78d8"},{id:"green",name:tt("Green"),stars:30,c:"#3caa5a"},{id:"gold",name:tt("Gold"),stars:60,c:"#f2b233"}];
function starsGot(t){const team=Object.keys(t.stats?.peaks||{}).reduce((a,k)=>a+starsOf(t,k),0);return Math.max(team,profStars(profile()));}
const ropeOf=t=>ROPES.find(x=>x.id===t?.look?.rope)||ROPES[0],flagOf=t=>FLAGS.find(x=>x.id===t?.look?.flag)||FLAGS[0];
async function setLook(part,val){if(TV()||!S.code)return;sfx("pop");try{await fb.patch(`teams/${S.code}/look`,{[part]:val});}catch(e){toast(tt("Couldn't save that."));}}

/* ---------- on the map: the daily climb and the kit, two buttons at the top, each opening a card ---------- */
function toolsHtml(t){if(TV())return "";const day=dayOf(),done=(t.stats?.daily||{})[day];
  return `<button class="wtool ${S.mapPop==="@daily"?"on":""}" data-k="@daily">${ICON.flag}<span>${tt("Daily climb")}</span>${done?"":`<i class="dot"></i>`}</button>
    <button class="wtool ${S.mapPop==="@kit"?"on":""}" data-k="@kit">${ICON.hook}<span>${tt("Kit")}</span></button>
    <button class="wtool" data-k="@char"><img class="wtface" src="${typeof portrait==="function"?portrait(lookOf(t,S.uid)):""}" alt=""><span>${tt("Climber")}</span></button>`;}
function wireTools(el){el.querySelectorAll(".wtool").forEach(b=>b.onclick=e=>{e.stopPropagation();sfx("pop");
  if(b.dataset.k==="@char"){S.charOpen=true;CS.view=null;S.mapPop=null;charScreen(S.team,true);return;}S.mapPop=S.mapPop===b.dataset.k?null:b.dataset.k;S.worldKey=null;renderWorld(S.team);});}
function toolPopHtml(t,k){
  if(k==="@daily"){const day=dayOf(),m=MOUNTAINS[dailyMtn(day)],done=(t.stats?.daily||{})[day],ids=memberIds(t),v=t.round.votes||{},pid=partnerId(t);
    const lead=ids.length<2||leaderOf(t)===S.uid||leaderOf(t)===SIM||(pid&&v[pid]?.mtn==="@daily"),mine=v[S.uid]?.mtn==="@daily";
    const e=Object.assign(newExp(1),{m:dailyMtn(day),daily:day,choice:DAILY.route.slice()});
    return `<div class="wphead"><b>${tt("Daily climb")}</b><button class="ibtn wpx" type="button" aria-label="${tt("Close")}">${ICON.x}</button></div>
      <small>${new Date(day+"T12:00:00Z").toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"})} · ${esc(m.name)}</small>
      <p>${tt("One short route, the same for every team today: {n} pitches, the same questions in the same order. The fastest to the top leads.",{n:total(e)})}</p>
      ${done?`<div class="result good">${ICON.flag}<div><b>${tt("Climbed today in {t}",{t:fmtDur(done.ms)})}</b><span>${tt("{r}/{q} right. A new route tomorrow.",{r:done.right,q:done.q})}</span></div></div>`
        :lead?`<button class="btn rope" id="dailyGo">${tt("Set off on the daily climb")}</button>`:mine?`<p class="note">${tt("Waiting for {name} to choose it too.",{name:esc(nameOf(pid))})}</p>`:`<button class="btn rope" id="dailyPick">${tt("Choose the daily climb")}</button>`}
      <div class="clabel">${tt("Today's fastest")}</div><div class="lbbox" id="lbDaily"></div>`;}
  if(k==="@kit"){const maps=mapsGot(t),stars=starsGot(t),rp=ropeOf(t),fl=flagOf(t);
    const sw=(list,cur,part,need,col)=>list.map(x=>{const ok=need(x)===true;return `<button class="kitsw ${x.id===cur.id?"on":""}" data-part="${part}" data-id="${x.id}" ${ok?"":"disabled"} title="${esc(x.name)}${ok?"":" · "+need(x)}" aria-label="${esc(x.name)}${ok?"":", "+need(x)}"><i style="background:${col(x)}"></i>${ok?"":ICON.lock||""}</button>`;}).join("");
    return `<div class="wphead"><b>${tt("Kit")}</b><button class="ibtn wpx" type="button" aria-label="${tt("Close")}">${ICON.x}</button></div>
      <small>${maps} of ${MAPS.length} maps · ${stars} stars</small>
      <div class="clabel">${tt("Rope")} · ${esc(rp.name)}</div><div class="kitrow">${sw(ROPES,rp,"rope",x=>maps>=x.maps||tn(x.maps,"collect {n} map","collect {n} maps"),x=>x.c.m)}</div>
      <div class="clabel">${tt("Summit flag")} · ${esc(fl.name)}</div><div class="kitrow">${sw(FLAGS,fl,"flag",x=>stars>=x.stars||tt("win {n} stars",{n:x.stars}),x=>x.c)}</div>
      <div class="clabel">${tt("Lucky charm")}</div>
      ${charmOK(t)?`<label class="kitcharm"><input type="checkbox" id="charmTgl" ${t.look?.charm?"checked":""}><span>${tt("Carry it: once a climb, a fall is forgiven.")}</span></label>`
        :`<p class="note">${tt("Collect {n} maps to win it: once a climb, it forgives a fall.",{n:CHARM_MAPS})}</p>`}`;}
  return "";}
function wireToolPop(el,k){
  el.querySelector("#dailyGo")?.addEventListener("click",()=>{S.mapPop=null;chooseDaily();});
  el.querySelector("#dailyPick")?.addEventListener("click",()=>{sfx("pop");campVote("mtn","@daily");});
  if(k==="@daily")lbFill(el.querySelector("#lbDaily"),`lbd/${dayOf()}`,tt("No one has climbed it yet today. Be the first."));
  el.querySelectorAll(".kitsw").forEach(b=>b.onclick=()=>setLook(b.dataset.part,b.dataset.id));
  el.querySelector("#charmTgl")?.addEventListener("change",e=>setLook("charm",e.target.checked));}

/* ---------- the profile, on the title screen ---------- */
function profileHtml(){const p=profile(),n=profSummits(p),st=profStars(p),best=Object.entries(p.peaks).filter(([k,v])=>MOUNTAINS[k]&&v.ms&&popc(v.g)===3).sort((a,b)=>a[1].ms-b[1].ms).slice(0,5);
  const days=Object.keys(p.daily).length,cell=(k,v)=>`<div class="scell"><b>${v}</b><span>${k}</span></div>`;
  return `<div class="sgrid p4">${cell(tt("Summits"),n)}${cell(tt("Stars"),`${st}/${Object.keys(MOUNTAINS).length*3}`)}${cell(tt("Maps"),`${Object.keys(p.maps).length}/${MAPS.length}`)}${cell(tt("Daily climbs"),days)}</div>
    <div class="clabel">${tt("Maps collected")}</div><div class="pmaps">${MAPS.map((M,i)=>`<span class="${p.maps[i]?"on":""}">${ICON.flag}<b lang="en">${esc(M.name)}</b></span>`).join("")}</div>
    <div class="clabel">${tt("Best three-star ascents")}</div>
    ${best.length?`<ol class="lbl">${best.map(([k,v],i)=>`<li><i>${i+1}</i><b>${esc(MOUNTAINS[k].name)}</b><span>${fmtDur(v.ms)}</span></li>`).join("")}</ol>`:`<p class="note">${tt("Climb a mountain with no falls and no hooks to set one.")}</p>`}
    <p class="note">${typeof acctNamed==="function"&&acctNamed()?tt("Saved to your account."):tt("Kept on this device. Sign in to keep it on every device.")}</p>`;}

/* ---------- choosing your climber ----------
   Each climber picks who they climb as (members[id].char); two on a rope can't both be the same one. Until they
   choose, player one is the lumberjack and player two the explorer. The choice shows on the map (a button at the top)
   and opens by itself the first time a climber reaches the map without having chosen. */
// (the two new ones are drawn over the first two's frames, in the same poses: js/scene.js gives them those two's measurements)
const CHARS=[{id:"lumberjack",name:"Birch",desc:tt("Red beanie, plaid shirt and a beard you could get lost in.")},
  {id:"woman",name:"Juniper",desc:tt("Bobble hat, orange jacket and a scarf against the wind.")},
  {id:"modcut",name:"Onyx",base:"lumberjack",desc:tt("A pitch-black mod cut and his navy track jacket.")},
  {id:"redcat",name:"Ember",base:"woman",desc:tt("Fiery red hair and bangs, with Ash, her grey cat, on her shoulder.")}];
const CHAR_DEFAULT=["lumberjack","woman"];
function charOf(t,id){const ids=memberIds(t),i=Math.max(0,ids.indexOf(id)),m=t.members[id]||{},o=ids.find(x=>x!==id),om=o&&t.members[o]?.char;
  let c=CHARS.some(x=>x.id===m.char&&!x.soon)?m.char:CHAR_DEFAULT[i]||CHAR_DEFAULT[0];
  // (if both ended up the same, the second in the team takes the first one free)
  if(o&&i>0&&c===(CHARS.some(x=>x.id===om)?om:CHAR_DEFAULT[1-i]))c=CHARS.find(x=>!x.soon&&x.id!==c&&x.id!==(om||CHAR_DEFAULT[0]))?.id||c;
  return c;}
// (on the title screen, with no team yet: a rope team of one, so the same screen can show; the pick is kept on the
// device and taken into the next team joined or made)
function soloTeam(){const c=LS.get("char",null);return {members:{[S.uid||"me"]:{name:S.myName||tt("You"),joined:1,...(CHARS.some(x=>x.id===c&&!x.soon)?{char:c}:{})}},exp:{},round:{phase:"map"}};}
const csTeam=()=>S.team||soloTeam();
function openCharTitle(){S.charOpen=true;CS.view=null;charScreen(soloTeam(),true);}
// (a pick shows at once, before the server answers: CS.want is the climber chosen here, saved one at a time, and the
// last one wins even when taps come quicker than the saves)
async function pickChar(id){if(TV())return;LS.set("char",id);if(!S.code){sfx("pop");charScreen(soloTeam(),true);if(typeof acctRender==="function")acctRender();return;}
  sfx("pop");CS.want=id;CS.wantAt=Date.now();if(CS.saving)return;CS.saving=true;
  try{let sent=null;while(CS.want&&CS.want!==sent){sent=CS.want;await fb.patch(`teams/${S.code}/members/${S.uid}`,{char:sent});}}
  catch(e){toast(tt("Couldn't save your climber."));CS.want=null;}
  CS.saving=false;}
// (my climber as shown: the pick still on its way to the server, else the team's record)
function shownChar(t,id){const m=t.members[id];if(CS.want&&id===S.uid){if(m&&m.char===CS.want&&!CS.saving)CS.want=null;else if(Date.now()-CS.wantAt<15000)return CS.want;}return charOf(t,id);}
/* the climber select: one climber at a time on a lit stage (breathing, in their own idle frames), arrows and a swipe
   to go through them, the roster below (faces), and the partner's pick marked and locked. A pick is saved at once. */
const CS={view:null,frame:0,timer:0,want:null,wantAt:0,saving:false};
function charFace(id){return asset(`assets/climbers/${id}/south.png`);}
/* a full-screen sheet (the climber select, the profile) over the title: the menu goes first (its quick fade), then the
   sheet comes in; leaving, the sheet goes all the way out (its whole fade) before it is taken away, and only then
   does the menu come back. So the two are never on screen at once, and nothing is removed while still visible.
   (the times are the motion system's: --t-quick for the menu, --t-panel for the sheet) */
const GS_AWAY=140,GS_FADE=240; // (leaving is quicker than arriving, as everywhere: see .gscreen:not(.in) in the css)
function gsOpen(el){document.body.appendChild(el);const wait=typeof homeAside==="function"&&homeAside(true)&&!RM.matches;
  const go=()=>requestAnimationFrame(()=>{if(!el.dataset.closing)el.classList.add("in");});if(wait)setTimeout(go,GS_AWAY);else go();}
function gsClose(el,done){if(el.dataset.closing)return;el.dataset.closing="1";el.classList.remove("in");
  // (the menu is asked back a moment early: it waits its own 60 ms before fading in, so it starts as the sheet ends)
  const back=()=>{if(typeof homeAside==="function"&&!document.querySelector(".gscreen:not([data-closing])"))homeAside(false);};
  if(RM.matches){done();back();return;}setTimeout(back,GS_FADE-60);setTimeout(done,GS_FADE);}
function charScreen(t,open){let el=$("#charPick");
  // (closing always fades it out, whoever closes it; a sheet still fading out is replaced by a fresh one on reopening)
  if(!open||!t||TV()){clearInterval(CS.timer);CS.timer=0;S.charOpen=false;if(el&&!el.dataset.closing)gsClose(el,()=>el.remove());return;}
  if(el&&el.dataset.closing){el.remove();el=null;}
  const me0=t.members[S.uid]?S.uid:Object.keys(t.members)[0],mine=shownChar(t,me0),pid=S.team?partnerId(t):null,theirs=pid&&charOf(t,pid),list=CHARS.filter(c=>!c.soon);
  // (the climber on show is always my pick: choosing here picks at once, and a pick still on its way counts)
  CS.view=mine;
  const v=list.find(c=>c.id===CS.view)||list[0],taken=c=>pid&&c.id===theirs,key=[mine,theirs,pid&&nameOf(pid),v.id].join("|");
  if(!el){el=document.createElement("div");el.id="charPick";el.className="gscreen charpick";el.setAttribute("role","dialog");el.setAttribute("aria-label",tt("Choose your climber"));
    el.innerHTML=`<div class="gs-sky" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <div class="cs-wrap"><div class="gs-eyebrow">${tt("Choose your climber")}</div>
        <div class="cs-stage"><button class="cs-arrow l" type="button" aria-label="${tt("Previous climber")}">◀</button>
          <div class="cs-hero"><div class="cs-glow" aria-hidden="true"></div><div class="cs-ped" aria-hidden="true"></div><img class="cs-fig" alt=""><div class="cs-burst" aria-hidden="true"></div></div>
          <button class="cs-arrow r" type="button" aria-label="${tt("Next climber")}">▶</button></div>
        <div class="cs-name" lang="en"></div><div class="cs-sub"></div>
        <div class="cs-roster" role="listbox" aria-label="${tt("Climbers")}"></div>
        <button class="btn rope cs-go" id="cpDone">${tt("Let's climb")}</button></div>`;
    gsOpen(el);
    const step=d=>{const L=CHARS.filter(c=>!c.soon),T=csTeam(),P=S.team?partnerId(T):null;let k=L.findIndex(c=>c.id===CS.view);for(let n=0;n<L.length;n++){k=(k+d+L.length)%L.length;if(!(P&&L[k].id===charOf(T,P)))break;}
      CS.view=L[k].id;pickChar(CS.view);el.dataset.dir=d>0?"r":"l";charScreen(csTeam(),true);};
    el.querySelector(".cs-arrow.l").onclick=()=>step(-1);el.querySelector(".cs-arrow.r").onclick=()=>step(1);
    el.querySelector("#cpDone").onclick=()=>{sfx("pop");S.charOpen=false;S.charSeen=true;
      // (keeping the climber they were given counts as choosing it, so the picker doesn't come back every visit)
      const T=S.team,m=T&&T.members[S.uid];if(m&&!m.char&&!CS.want&&S.code)pickChar(shownChar(T,S.uid));
      charScreen(null,false);};
    el.onkeydown=e=>{if(e.key==="ArrowLeft")step(-1);else if(e.key==="ArrowRight")step(1);else if(e.key==="Escape"||e.key==="Enter")el.querySelector("#cpDone").click();};
    let sx=null;el.querySelector(".cs-stage").addEventListener("pointerdown",e=>{sx=e.clientX;});
    el.querySelector(".cs-stage").addEventListener("pointerup",e=>{if(sx!=null&&Math.abs(e.clientX-sx)>40)step(e.clientX<sx?1:-1);sx=null;});
    // (the climber on show breathes: their own idle frames, over and over)
    CS.timer=setInterval(()=>{const f=el.querySelector(".cs-fig");if(!f||!CS.view)return;CS.frame=(CS.frame+1)%4;f.src=asset(`assets/climbers/${CS.view}/idle/${CS.frame}.png`);},260);
    setTimeout(()=>el.querySelector("#cpDone")?.focus({preventScroll:true}),60);}
  if(el.dataset.key===key)return;const was=el.dataset.view;el.dataset.key=key;el.dataset.view=v.id;el.dataset.mine=mine;
  const fig=el.querySelector(".cs-fig");fig.src=asset(`assets/climbers/${v.id}/idle/${CS.frame}.png`);fig.alt=v.name;
  if(was&&was!==v.id){const h=el.querySelector(".cs-hero");h.classList.remove("swap","l","r");void h.offsetWidth;h.classList.add("swap",el.dataset.dir||"r");}
  el.querySelector(".cs-name").textContent=v.name;
  el.querySelector(".cs-sub").innerHTML=v.id===mine?`<span class="me">${tt("You")}</span>`:"";
  // (the cards are made once and then only updated, so a pick doesn't replay their entrance or reload the faces)
  const ro=el.querySelector(".cs-roster");
  if(ro.dataset.ids!==list.map(c=>c.id).join()){ro.dataset.ids=list.map(c=>c.id).join();
    ro.innerHTML=list.map(c=>`<button class="cs-tile" role="option" data-id="${c.id}"><span class="cs-face" style="background-image:url('${charFace(c.id)}')"></span><b lang="en">${esc(c.name)}</b><em hidden></em></button>`).join("");
    ro.querySelectorAll(".cs-tile").forEach(b=>b.onclick=()=>{if(b.disabled||b.dataset.id===CS.view&&b.dataset.id===el.dataset.mine)return;
      const L=CHARS.filter(c=>!c.soon);el.dataset.dir=L.findIndex(c=>c.id===b.dataset.id)>L.findIndex(c=>c.id===CS.view)?"r":"l";CS.view=b.dataset.id;pickChar(CS.view);charScreen(csTeam(),true);});}
  ro.querySelectorAll(".cs-tile").forEach(b=>{const c=list.find(x=>x.id===b.dataset.id),tk=taken(c),on=c.id===mine,em=b.querySelector("em");
    b.classList.toggle("on",on);b.classList.toggle("taken",!!tk);b.disabled=!!tk;b.setAttribute("aria-selected",String(on));
    b.setAttribute("aria-label",c.name+(tk?`, ${nameOf(pid)}'s pick`:""));
    const tag=tk?ptag(t,pid):on?(S.team?ptag(t,S.uid):tt("You")):"";em.hidden=!tag;em.textContent=tag;em.className=on&&!tk?"me":"";});
  if(was!==v.id){const bu=el.querySelector(".cs-burst");bu.classList.remove("go");void bu.offsetWidth;bu.classList.add("go");}}
// (called on every render: open it the first time a climber without a choice reaches the map; keep it up to date)
function charCheck(t){const me=t.members[S.uid];if(!me||TV()){charScreen(null,false);return;}
  // (a choice made on this device before joins a new team with it)
  if(!me.char&&!CS.want){const was=LS.get("char",null),pid=partnerId(t);if(was&&CHARS.some(c=>c.id===was&&!c.soon)&&!(pid&&charOf(t,pid)===was))pickChar(was);}
  if(t.round.phase==="map"&&!me.char&&!CS.want&&!S.charSeen&&!S.charOpen){S.charOpen=true;CS.view=null;}
  if(S.charOpen&&t.round.phase!=="map")S.charOpen=false;
  charScreen(t,S.charOpen);}

/* ---------- the profile panel: the account and the climber's numbers ----------
   Opened from the account button in the corner (and Profile in the menu). Same stage as the climber select: the
   climber they last chose as the avatar, their name and account, and tiles of numbers. A climb played is one whose
   first question came up; a summit is a win; one not (yet) finished counts as unfinished. */
// (a time as a clock: 5:12, or 1:02:09 past an hour)
const clockOf=ms=>{const t=Math.round(ms/1000),h=Math.floor(t/3600),m=Math.floor(t/60)%60,x=String(t%60).padStart(2,"0");return h?`${h}:${String(m).padStart(2,"0")}:${x}`:`${m}:${x}`;};
function myChar(){const t=S.team;if(t&&t.members[S.uid])return shownChar(t,S.uid);const c=LS.get("char",null);return CHARS.some(x=>x.id===c&&!x.soon)?c:"lumberjack";}
function openProfile(){let el=$("#profPanel");
  // (already open: it stays as it is; one still fading out is replaced by a fresh one)
  if(el&&!el.dataset.closing){el.querySelector("#pfClose")?.focus({preventScroll:true});return;}sfx("pop");if(el)el.remove();
  const p=profile(),N=profNumbers(p),named=typeof acctNamed==="function"&&acctNamed(),u=named?ACCT.user:null,ch=CHARS.find(c=>c.id===myChar());
  const via=u?({"google.com":"Google","password":tt("email")})[(u.providerData||[]).map(x=>x&&x.providerId).find(Boolean)]||"":"";
  const since=u&&u.metadata&&u.metadata.creationTime?new Date(u.metadata.creationTime).toLocaleDateString(LANG==="tr"?"tr-TR":"en-GB",{day:"numeric",month:"short",year:"numeric"}):"";
  const best=Object.entries(p.peaks).filter(([k,v])=>MOUNTAINS[k]&&v.ms&&popc(v.g)===3).sort((a,b)=>a[1].ms-b[1].ms).slice(0,5);
  let tk=0;const tile=(lab,val,cls="")=>`<div class="pf-tile ${cls}" style="--k:${tk++}"><b>${val}</b><span>${lab}</span></div>`;
  el=document.createElement("div");el.id="profPanel";el.className="gscreen profpanel";el.setAttribute("role","dialog");el.setAttribute("aria-label",tt("Your profile"));
  el.innerHTML=`<div class="gs-sky" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
   <div class="pf-wrap"><button class="ibtn pf-x" type="button" aria-label="${tt("Close")}">${ICON.x}</button>
    <div class="gs-eyebrow">${named?tt("Your profile"):tt("Guest climber")}</div>
    <div class="pf-head"><div class="pf-av"><div class="cs-glow" aria-hidden="true"></div><img src="${avatarSrc(avatarOf())}" alt="${tt("Your avatar")}">${named?`<i class="pf-dot" title="${tt("Signed in")}"></i>`:""}</div>
      <div class="pf-id"><div class="pf-name">${esc(S.myName||(u&&u.displayName)||tt("Climber"))}</div>
        <div class="pf-meta">${named?`<span class="pf-in">${via?tt("Signed in with {via}",{via}):tt("Signed in")}</span> ${esc(u.email||"")}${since?" · "+tt("since {d}",{d:esc(since)}):""}`:tt("Playing as a guest on this device")}</div>
        <div class="pf-meta">${tt("Climbs as <b>{name}</b>",{name:esc(ch.name)})} · <button class="linkbtn pf-chg" id="pfChar" type="button">${tt("Change climber")}</button></div></div></div>
    ${progressHtml(p)}
    ${badgesHtml(p)}
    <div class="gs-label">${tt("Avatar")}</div>
    <div class="pf-avs" role="radiogroup" aria-label="${tt("Avatar")}">${AVATARS.map(a=>`<button type="button" class="pf-avo ${a.id===avatarOf()?"on":""}" role="radio" aria-checked="${a.id===avatarOf()}" data-av="${a.id}" title="${esc(a.name)}"><img src="${avatarSrc(a.id)}" alt="${esc(a.name)}"></button>`).join("")}</div>
    <div class="pf-grid">
      ${tile(tt("Climbs played"),N.played)}${tile(tt("Summits"),N.summits,"good")}${tile(tt("Unfinished"),N.unfinished)}
      ${tile(tt("Summit rate"),N.played?N.rate+"%":"–")}${tile(tt("Best score"),N.best!=null?N.best:"–","gold")}${tile(tt("Fastest summit"),N.fastest?clockOf(N.fastest):"–")}
      ${tile(tt("Stars"),`${N.stars}<small>/${Object.keys(MOUNTAINS).length*3}</small>`,"gold")}${tile(tt("Maps"),`${N.maps}<small>/${MAPS.length}</small>`)}${tile(tt("Daily climbs"),N.daily)}
      ${tile(tt("Questions"),N.q)}${tile(tt("Right"),N.acc!=null?N.acc+"%":"–","good")}${tile(tt("Falls"),N.falls)}</div>
    <div class="gs-label">${tt("Best three-star ascents")}</div>
    ${best.length?`<ol class="lbl">${best.map(([k,v],i)=>`<li><i>${i+1}</i><b>${esc(MOUNTAINS[k].name)}</b><span>${fmtDur(v.ms)}</span></li>`).join("")}</ol>`:`<p class="note">${tt("Climb a mountain with no falls and no hooks to set one.")}</p>`}
    <div class="pf-acts">${named?`<button class="btn ghost" id="pfOut">${tt("Sign out")}</button>`:`<button class="btn rope" id="pfIn">${tt("Sign in")}</button>`}<button class="btn" id="pfClose">${tt("Close")}</button></div>
    <p class="note pf-foot">${named?tt("Saved to your account, on every device."):tt("Kept on this device only until you sign in.")}</p></div>`;
  el.dataset.named=String(named);
  el.querySelectorAll(".pf-avo").forEach(b=>b.onclick=()=>{sfx("pop");setAvatar(b.dataset.av);
    el.querySelectorAll(".pf-avo").forEach(x=>{const on=x===b;x.classList.toggle("on",on);x.setAttribute("aria-checked",String(on));});
    const im=el.querySelector(".pf-av img");im.src=avatarSrc(b.dataset.av);});
  gsOpen(el);
  const close=()=>gsClose(el,()=>el.remove());
  el.querySelector(".pf-x").onclick=close;el.querySelector("#pfClose").onclick=close;el.onclick=e=>{if(e.target===el)close();};
  // (Escape closes it even before focus has moved into it)
  const onEsc=e=>{if(!el.isConnected){removeEventListener("keydown",onEsc,true);return;}if(e.key==="Escape"&&!el.dataset.closing){e.stopPropagation();close();}};addEventListener("keydown",onEsc,true);setTimeout(()=>el.querySelector("#pfClose")?.focus({preventScroll:true}),60);
  el.querySelector("#pfOut")?.addEventListener("click",()=>{close();acctSignOut();});
  el.querySelector("#pfIn")?.addEventListener("click",()=>{close();if(S.code&&typeof goLobby==="function")goLobby();setTimeout(()=>S.openSec&&S.openSec("secAcct"),S.code?300:0);});
  el.querySelector("#pfChar")?.addEventListener("click",()=>{close();if(S.team&&S.team.members[S.uid]){S.charOpen=true;CS.view=null;charScreen(S.team,true);}else openCharTitle();});}
