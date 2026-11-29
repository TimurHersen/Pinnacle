/* Shared storage: Pinnacle's own Firebase Realtime Database (access rules live in database.rules.json). */
const FB="https://pinnacle-5f36a-default-rtdb.europe-west1.firebasedatabase.app";
const S={uid:null,myName:"",code:null,team:null,answers:{},names:{},online:new Set(),pres:{},local:{},
  unsubTeam:null,unsubAns:null,unsubPres:null,presTimer:null,ansRound:null,resolving:false,acting:false,
  myTeams:[],panelKey:null,sample:null};
const $=s=>document.querySelector(s);
// the two players' clocks can be seconds apart, so shared times (when a question starts, who is online) are kept on
// the database's clock: each heartbeat has the server write its own time, and what comes back shows how far this
// device is off (see beat)
let SKEW=0;const now=()=>Date.now()+SKEW;
// a pitch opens with a short count before its clock starts, and its result waits a beat before it shows
const LEAD_MS=2200,SUSPENSE_MS=1400;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const fmt=n=>Math.round(n).toLocaleString("en-US").replace(/,/g,LANG==="tr"?".":" ");
// an art file's address at the art's version (see index.html), so a changed picture is fetched fresh
const asset=p=>window.AV?`${p}?${window.AV}`:p;
// a line for screen readers (the live region #sr), said once per key so a re-render never repeats it
// (html: the line is markup from the panels, read as plain text through DOMParser, which never runs anything in it)
function say(text,key,html){if(key!=null){if(say._k===key)return;say._k=key;}const el=$("#sr");if(!el)return;
  if(html)text=new DOMParser().parseFromString(text,"text/html").body.textContent.replace(/\s+/g," ").trim();
  el.textContent="";setTimeout(()=>{el.textContent=text;},50);}
function toast(msg){const t=$("#toast");t.textContent=msg;t.hidden=false;clearTimeout(toast._t);toast._t=setTimeout(()=>t.hidden=true,2600);}
// in the order they joined, so whoever made the team is player 1
const memberIds=t=>{const m=t.members||{};return Object.keys(m).sort((a,b)=>(m[a].joined||0)-(m[b].joined||0)||(a<b?-1:a>b?1:0));};
function nameOf(id){if(id===S.uid)return tt("You");return S.names[id]||tt("Partner");}
function partnerId(t){return memberIds(t).find(i=>i!==S.uid);}
// in test mode each test player keeps its own settings, apart from the real game's
const LS_PRE=window.TEST?`pinnacle.test.${TEST.as}.`:"pinnacle.";
const LS={get(k,d){try{const v=localStorage.getItem(LS_PRE+k);return v==null?d:JSON.parse(v);}catch(e){return d;}},
  set(k,v){try{localStorage.setItem(LS_PRE+k,JSON.stringify(v));}catch(e){}}};

/* Firebase REST + streaming (EventSource) — no SDK needed */
// (database calls wait for the first sign-in, if accounts are on, so they carry a token; js/account.js)
const acctWait=()=>typeof acctReady==="function"?acctReady():Promise.resolve();
const fb={
  url:p=>`${FB}/${p}.json`+(typeof ACCT!=="undefined"&&ACCT.token?`?auth=${encodeURIComponent(ACCT.token)}`:""),
  async get(p){await acctWait();const r=await fetch(fb.url(p));if(!r.ok)throw new Error("get "+r.status);return r.json();},
  async getTagged(p){
    await acctWait();try{const r=await fetch(fb.url(p),{headers:{"X-Firebase-ETag":"true"}});if(!r.ok)throw 0;return {val:await r.json(),etag:r.headers.get("ETag")};}
    catch(e){return {val:await fb.get(p),etag:null};}},
  async put(p,v,etag){await acctWait();const h={"Content-Type":"application/json"};if(etag)h["if-match"]=etag;
    const r=await fetch(fb.url(p),{method:"PUT",headers:h,body:JSON.stringify(v)});
    if(r.status===412)return false;if(!r.ok)throw new Error("put "+r.status);return true;},
  async patch(p,v){await acctWait();const r=await fetch(fb.url(p),{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(v)});if(!r.ok)throw new Error("patch "+r.status);},
  // (keepalive lets a delete sent as the page closes still go through)
  del(p,keepalive){return fetch(fb.url(p),{method:"DELETE",keepalive:!!keepalive}).catch(()=>{});},
  listen(p,cb){
    let tree=null,es=null,closed=false;
    const isObj=x=>x&&typeof x==="object";
    const apply=(ev,isPatch)=>{let d;try{d=JSON.parse(ev.data);}catch(e){return;}if(!d||typeof d.path!=="string")return;
      const parts=d.path.split("/").filter(Boolean);
      if(!parts.length&&!isPatch){tree=d.data;}
      else{
        if(!isObj(tree))tree={};let o=tree;
        const keys=isPatch?parts:parts.slice(0,-1);
        for(const k of keys){if(!isObj(o[k]))o[k]={};o=o[k];}
        if(isPatch){for(const [k,v] of Object.entries(d.data||{})){if(v===null)delete o[k];else o[k]=v;}}
        else{const k=parts[parts.length-1];if(d.data===null)delete o[k];else o[k]=d.data;}
      }
      cb(tree==null?null:clone(tree));};
    const open=()=>{if(closed)return;es=new EventSource(fb.url(p));
      es.addEventListener("put",e=>apply(e,false));
      es.addEventListener("patch",e=>apply(e,true));
      es.addEventListener("auth_revoked",()=>{es.close();setTimeout(open,300);});
      es.addEventListener("cancel",()=>{es.close();setTimeout(open,2000);});
      es.onopen=()=>conn(es,true);es.onerror=()=>conn(es,false);};
    acctWait().then(open);
    return ()=>{closed=true;if(es){es.close();conn(es,true);}};}
};
// the connection: when a live link to the database drops (the browser keeps retrying by itself), a note says so
// until it is back; a blip shorter than a second and a half never shows
const CONN={bad:new Set(),timer:null};
function conn(src,ok){if(ok)CONN.bad.delete(src);else CONN.bad.add(src);
  const off=()=>CONN.bad.size>0||navigator.onLine===false,el=$("#conn");if(!el)return;
  clearTimeout(CONN.timer);if(!off())el.hidden=true;else CONN.timer=setTimeout(()=>{el.hidden=!off();},1500);}
addEventListener("offline",()=>conn(null,true));addEventListener("online",()=>conn(null,true));
// test mode (js/testdb.js): the same calls, answered by an in-memory database
if(window.TESTFB)Object.assign(fb,window.TESTFB);
/* Firebase drops empty arrays/objects and nulls; restore the shape the game expects */
function fixTeam(t){
  if(!t||typeof t!=="object")return null;t=clone(t);
  t.members=t.members||{};t.log=Object.values(t.log||{});t.stats=t.stats||{};
  // a team saved under the old pitch types starts this quiz climb fresh at base camp
  if(!t.exp||t.exp.v!==2){t.exp=newExp((t.exp?.n||0)+1);t.round={id:(t.round?.id||0)+1,phase:"ready"};}
  const e=t.exp;const c=e.choice||{};e.choice=[0,1].map(i=>FORKS[i]?.[c[i]]?.tiers?c[i]:c[i]==="B"?"A":null);   // (only real routes; the old second route is the one route now)
  e.used=Object.values(e.used||{});e.up=e.up&&typeof e.up==="object"?e.up:{};
  for(const k of ["pitch","anchor","rope","chalk","scout","anchors"])e[k]=e[k]||0;
  e.hooks=Object.values(e.hooks||{}).filter(n=>typeof n==="number").sort((a,b)=>a-b);
  t.round=t.round||{id:0,phase:"ready"};t.round.id=t.round.id||0;t.round.votes=t.round.votes||{};
  // a team that finished the stage-one prototype picks its route at Camp I; a camp vote is {route, bonus}
  if(t.round.phase==="stage")t.round={id:t.round.id+1,phase:"camp",stage:0,votes:{}};
  // (an expedition starts on the map; one saved before there was a map climbs the first mountain on the second step)
  if(t.round.phase==="ready")t.round={id:t.round.id,phase:"map",votes:t.round.votes};
  if(OLD_MOUNTAIN[e.m])e.m=OLD_MOUNTAIN[e.m];
  if(!MOUNTAINS[e.m])e.m=t.round.phase==="map"?null:"fernhill";
  // (a team's record from before the maps keeps its climbs, under the mountains' names now)
  if(t.stats.peaks)for(const [k,v] of Object.entries(t.stats.peaks))if(OLD_MOUNTAIN[k]&&!t.stats.peaks[OLD_MOUNTAIN[k]]){t.stats.peaks[OLD_MOUNTAIN[k]]=v;delete t.stats.peaks[k];}
  if(t.stats.best&&OLD_MOUNTAIN[t.stats.best.m])t.stats.best.m=OLD_MOUNTAIN[t.stats.best.m];
  for(const [k,v] of Object.entries(t.round.votes))if(!v||typeof v!=="object")delete t.round.votes[k];
  for(const k of ["order","cut"])if(t.round[k])t.round[k]=Object.values(t.round[k]);
  return t;
}

/* ============================== ROUTE MATH ============================== */
/* each stage's pitches (their question tiers) on this mountain: the route's own, shortened on the first maps, so a
   new team reaches a summit quickly (len: the share kept; the pitches kept are spread out and include the last) */
function trimTiers(T,len){if(!len||len>=1)return T;const n=Math.max(2,Math.round(T.length*len));return Array.from({length:n},(_,i)=>T[Math.round(i*(T.length-1)/(n-1))]);}
function stageTiers(exp,s,choice){const len=exp.daily?DAILY.len:MT(exp).len,c=choice??(s?exp.choice[s-1]:null);
  if(s===0)return trimTiers(SEG0_TIERS,len);return c?trimTiers(FORKS[s-1][c].tiers,len):null;}
function lens(exp){return [stageTiers(exp,0).length, exp.choice[0]?stageTiers(exp,1).length:null, exp.choice[1]?stageTiers(exp,2).length:null];}
function total(exp){const L=lens(exp);return L[0]+(L[1]||0)+(L[2]||0);}
function campStops(exp){const L=lens(exp);const s=[L[0]];if(L[1])s.push(L[0]+L[1]);if(L[1]&&L[2])s.push(L[0]+L[1]+L[2]);return s;}
// the mountain an expedition is on (Kebne Wall until one is picked)
const MT=e=>MOUNTAINS[e&&e.m]||MOUNTAINS.moss;
/* the maps' progress. The team travels each map's trail: it stands at the last mountain it climbed there (trail, or
   for teams from before it was kept, the furthest one climbed), and the next step's mountains are where it can go:
   one, or a fork of two. A map is done once its summit is climbed; then the next map opens, and every mountain on a
   done map can be climbed again. */
const climbed=(t,id)=>!!(t.stats?.peaks||{})[id];
// a mountain's star rating: the best ascent of it (0 if never climbed), and a row of three stars to show it
// (the goals a mountain's ascents have met between them: each one, once won, stays won)
const starsOf=(t,id)=>{const r=(t.stats?.peaks||{})[id];return !r?0:r.g!=null?popc(r.g):ascentStars({pts:r.pts||0});};
const goalsWon=(t,id)=>{const r=(t.stats?.peaks||{})[id];return !r?0:r.g!=null?r.g:[0,1,3,7][ascentStars({pts:r.pts||0})];};
const starRow=n=>`<span class="srow" role="img" aria-label="${tt("{n} of 3 stars",{n})}">${[0,1,2].map(i=>i<n?ICON.star:ICON.starOff).join("")}</span>`;
const mapDone=(t,mi)=>MAPS[mi].steps[MAPS[mi].steps.length-1].some(id=>climbed(t,id));
// (a map opens once the one before is done; one a team was already on before the maps changed stays open)
const mapOpen=(t,mi)=>mi===0||mapDone(t,mi-1)||MAPS[mi].steps.flat().some(k=>climbed(t,k));
function posOn(t,mi){const tr=(t.stats?.trail||{})["m"+mi];if(MOUNTAINS[tr]&&MOUNTAINS[tr].map===mi&&climbed(t,tr))return tr;
  let best=null;for(const step of MAPS[mi].steps)for(const k of step)if(climbed(t,k))best=k;return best;}
function nextOn(t,mi){const p=posOn(t,mi);return p?MAPS[mi].steps[MOUNTAINS[p].step+1]||[]:MAPS[mi].steps[0];}
function isOpen(t,id){const m=MOUNTAINS[id];if(!m||!mapOpen(t,m.map))return false;if(mapDone(t,m.map))return true;
  return nextOn(t,m.map).includes(id);}
// the map the team is on now: the furthest one open
const currentMap=t=>{let mi=0;while(mi<MAPS.length-1&&mapOpen(t,mi+1))mi++;return mi;};
// a height on the drawn wall, as that mountain's own height in metres (the wall is drawn the same for all three)
const mAlt=(e,a)=>{const m=MT(e).alt;return Math.round((m.base+(a-ALT.base)*(m.top-m.base)/(ALT.top-ALT.base))/10)*10;};
function altOf(exp,p){return mAlt(exp,geoAlt(exp,p));}
function geoAlt(exp,p){const L=lens(exp);
  if(p<=L[0])return ALT.base+(ALT.c1-ALT.base)*p/L[0];
  if(L[1]&&p<=L[0]+L[1])return ALT.c1+(ALT.c2-ALT.c1)*(p-L[0])/L[1];
  if(L[2])return ALT.c2+(ALT.top-ALT.c2)*(p-L[0]-L[1])/L[2];
  return ALT.c2;}
function needsChoice(exp){const L=lens(exp);
  if(exp.pitch===L[0]&&!exp.choice[0])return 0;
  if(L[1]&&exp.pitch===L[0]+L[1]&&!exp.choice[1])return 1;
  return -1;}
// where a pitch sits: its stage (0 up to Camp I, 1 up to Camp II, 2 up to the summit), its place in it and the
// stage's length
function stageOf(exp,p){const L=lens(exp);if(p<L[0]||!L[1])return {s:0,i:p,n:L[0]};
  if(p<L[0]+L[1]||!L[2])return {s:1,i:p-L[0],n:L[1]};return {s:2,i:p-L[0]-L[1],n:L[2]};}
const STAGE_TO=["Camp I","Camp II","the summit"];
function nextStop(exp){const L=lens(exp);if(exp.pitch<L[0])return L[0];
  if(L[1]&&exp.pitch<L[0]+L[1])return L[0]+L[1];return total(exp);}
/* Each climber has their own place on the route. exp.pitch is the pitch both have reached (the lower climber's);
   exp.up says how many pitches above it each one is. The rope lets them get MAX_GAP pitches apart and no more, and
   nobody climbs past a camp (or the top) until both are there. */
const MAX_GAP=2; // (was 3 until 2026-11-29: the owner wants the two kept closer together)
const capOf=exp=>needsChoice(exp)>=0?exp.pitch:Math.max(exp.pitch,nextStop(exp));
const posOf=(exp,id)=>Math.min(exp.pitch+Math.min(MAX_GAP,Math.max(0,(exp.up||{})[id]|0)),capOf(exp));
// an expedition: the pitch reached, the last camp (anchor: no fall goes below it), the hooks clipped into the wall
// (hooks: the pitch each one is at) and the team's gear (rope = hooks left to clip)
// where a fall from pitch `from` stops: the highest hook at or below it, or the last camp (base camp at the start)
const fallTo=(exp,from)=>Math.max(exp.anchor||0,...(exp.hooks||[]).filter(h=>h<=from));
function newExp(n,prev){return {v:2,n,m:null,choice:[null,null],pitch:0,anchor:0,hooks:[],rope:3,chalk:1,scout:1,anchors:1,used:prev?prev.used.slice(-80):[]};}
// an ascent's score out of 100: the share of questions answered right, less a little for every fall and rope jerk
const ascentScore=run=>Math.max(0,Math.round(100*(run.right||0)/Math.max(1,run.q||0))-5*(run.falls||0)-2*(run.jerks||0));
/* an ascent's three goals, a star each: reach the top (1), no falls (2), no hooks used (4); an ascent from before the
   goals is rated by its score */
const GOALS=[{b:1,name:tt("Reach the top")},{b:2,name:tt("No falls")},{b:4,name:tt("No hooks used")}];
const goalsOf=run=>1|(run.falls>0?0:2)|(run.hu>0?0:4);
const popc=g=>(g&1)+(g>>1&1)+(g>>2&1);
const ascentStars=run=>{if(run.g!=null)return popc(run.g);if(run.hu!=null)return popc(goalsOf(run));const p=run.pts??ascentScore(run);return p>=85?3:p>=60?2:1;};
const fmtDur=ms=>{const s=Math.round(ms/1000),H=tt("h"),M=tt("min"),X=tt("s");return s>=3600?`${Math.floor(s/3600)} ${H} ${Math.round(s%3600/60)} ${M}`:s>=60?`${Math.floor(s/60)} ${M} ${s%60} ${X}`:`${s} ${X}`;};

/* ============================== QUESTION PICK ============================== */
// the pitch's question: from this mountain's pool at the pitch's difficulty (set by the route: easy at the foot of
// the wall, hardest on the summit push), one the team hasn't had lately
function tierAt(exp,p){const T=[...stageTiers(exp,0),...(stageTiers(exp,1)||[]),...(stageTiers(exp,2)||[])];return clamp((T[p]||3)+MT(exp).tier,1,4);}
/* a question of the pitch's tier, one the team hasn't had lately. Each map leans on its own theme (Greenvale on nature,
   Jade Peaks on animals…): about half the questions come from it, while there are fresh ones */
const THEME_SHARE=.5;
function pickQuiz(tier,used,theme){const pool=QUIZ.filter(q=>q.tier===tier);let fresh=pool.filter(q=>!used.includes(q.id));
  if(!fresh.length)fresh=pool;
  if(theme&&Math.random()<THEME_SHARE){const th=fresh.filter(q=>q.cat===theme);if(th.length)fresh=th;}
  return fresh[Math.floor(Math.random()*fresh.length)];}
const themeOf=exp=>exp.daily?"":(MAPS[MT(exp).map]||{}).theme||"";
const quizById=id=>typeof id==="string"&&id.startsWith("gen:")?genById(id):QUIZ.find(q=>q.id===id);
/* the daily climb: one short route a day, the same for every team: the same mountain, the same way up (no route to
   choose at the camps) and the same questions in the same order (the nth question of a tier is the same for all).
   The day is the UTC date, so it changes at the same moment everywhere. */
const DAILY={len:.4,route:["A","A"]};
const dayOf=(ms=Date.now())=>new Date(ms).toISOString().slice(0,10);
function seedOf(str){let h=2166136261;for(const c of str){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function seeded(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
// (a medium mountain from the second to the fourth map, so it's a fair test whoever climbs it)
function dailyMtn(day){const ks=Object.keys(MOUNTAINS).filter(k=>MOUNTAINS[k].map>=1&&MOUNTAINS[k].map<=3);return ks[seedOf("m"+day)%ks.length];}
function dailyQuiz(day,tier,k){const pool=QUIZ.filter(q=>q.tier===tier),R=seeded(seedOf(day+":"+tier)),a=pool.slice();
  for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a[k%a.length];}
/* wall events: now and then a pitch comes with something on the wall, the same for both climbers
     storm  less time on the clock
     loose  loose rock: hooks clipped within two pitches below won't hold, so a fall goes further
     calm   a calm spell: the hint is shown for free
   Never on a climb's very first pitch, nor on a daily climb */
const EVENTS={storm:{name:tt("Storm"),text:tt("A storm rolls in: less time on the clock."),cut:.6},
  loose:{name:tt("Loose rock"),text:tt("Loose rock: hooks in the last two pitches won't hold a fall.")},
  calm:{name:tt("Calm spell"),text:tt("A calm spell: the hint is free.")}};
const EVENT_SHARE=.15;
function rollEvent(exp){if(!exp.pitch||exp.daily||Math.random()>=EVENT_SHARE)return null;const k=Object.keys(EVENTS);return k[Math.floor(Math.random()*k.length)];}
// about one pitch in five gets a question made from real peaks' heights (see genQuiz)
const GEN_SHARE=.2;
// the four options in a fresh order for a round: order[i] is the option shown in slot i (option 0 is the right one)
function shuffled4(n=4){const a=[...Array(n).keys()];for(let i=n-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const LETTERS="ABCD";

/* ============================== JUDGING ==============================
   Both climbers lock an answer in secret, and the two are shown together. Each climbs on their own answer: right,
   and they go up a pitch; wrong (or no answer), and they fall, as far as the highest hook below them (a hook stays
   in the wall where it was clipped, and catches either climber), or to the last camp if there is none. A hook
   clipped where they hang keeps them where they are.
   The rope ties the two together: they can be MAX_GAP pitches apart and no more. A climber who would go further
   ahead than that is held back by the rope (a rope jerk: they stay where they are until their partner catches up),
   and one who falls is caught by it MAX_GAP pitches below their partner. */
function judge(t,ans){const r=t.round,right=r.order.indexOf(0),picks={};
  for(const id of memberIds(t)){const c=ans[id]?.choice;if(typeof c==="number"&&c>=0&&c<r.order.length)picks[id]=c;}
  return {right,picks};}
function applyOutcome(t,o){
  const exp=clone(t.exp),r=t.round,ids=memberIds(t),q=quizById(r.qid),cap=capOf(exp),before=exp.pitch,pl={};
  for(const id of ids){const from=posOf(exp,id),ok=o.picks[id]===o.right,x=pl[id]={from,to:from,ok,none:o.picks[id]==null};
    if(ok)x.to=Math.min(from+1,cap);
    else{x.fall=true;const f=Math.min(from,fallTo(exp,r.ev==="loose"?from-2:from)),onHook=(exp.hooks||[]).includes(f);if(f<Math.min(from,fallTo(exp,from)))x.loose=true;
      if(f===from&&onHook)x.caught=true;else{x.to=f;if(onHook&&f<from)x.hooked=true;}}}
  // the lucky charm: the first fall of the climb is forgiven (they stay where they were)
  if(exp.charm>0)for(const id of ids){const x=pl[id];if(x.fall&&x.to<x.from&&exp.charm>0){x.to=x.from;x.caught=true;x.charm=true;exp.charm--;}}
  // the rope: the one who would get too far ahead is held where they were; one who falls too far is caught by it
  if(ids.length>1)for(const [hi,lo] of [[ids[0],ids[1]],[ids[1],ids[0]]]){const H=pl[hi],L=pl[lo];
    if(H.to-L.to>MAX_GAP&&H.to>H.from){H.to=H.from;H.held=true;}
    if(H.to-L.to>MAX_GAP){L.to=H.to-MAX_GAP;L.roped=true;}}
  exp.pitch=Math.min(...ids.map(id=>pl[id].to));exp.up={};for(const id of ids)exp.up[id]=pl[id].to-exp.pitch;
  // reaching a camp or the top (both of them): a camp also becomes the anchor, so no fall ever drops them below it
  let arrived=null;if(exp.pitch>before){const L=lens(exp);
    arrived=exp.pitch===L[0]?"Camp I":L[1]&&exp.pitch===L[0]+L[1]?"Camp II":exp.choice[1]&&exp.pitch>=total(exp)?"summit":null;
    if(arrived)exp.anchor=exp.pitch;}
  const all=ids.map(id=>pl[id]),n=f=>all.filter(f).length,jerk=n(x=>x.held)>0;
  const stats=clone(t.stats||{});stats.rounds=(stats.rounds||0)+1;stats.jerks=(stats.jerks||0)+n(x=>x.held);
  if(ids.length>1&&all.every(x=>x.ok))stats.synced=(stats.synced||0)+1;stats.falls=(stats.falls||0)+n(x=>x.fall&&!x.caught);
  // this expedition's own tally, for the end of the climb
  const run=exp.run={...(exp.run||{})};run.q=(run.q||0)+ids.length;run.right=(run.right||0)+n(x=>x.ok);run.jerks=(run.jerks||0)+n(x=>x.held);
  if(ids.length>1&&all.every(x=>x.ok))run.synced=(run.synced||0)+1;run.slips=(run.slips||0)+n(x=>x.caught&&!x.charm);run.falls=(run.falls||0)+n(x=>x.fall&&!x.caught);
  // the summit: the ascent is timed and scored, and goes down as the team's best if it is
  if(arrived==="summit"){if(exp.t0)run.ms=Math.max(0,now()-exp.t0);run.pts=ascentScore(run);run.hu=run.hu||0;run.g=goalsOf(run);stats.summits=(stats.summits||0)+1;
    if(exp.daily){const dd=stats.daily=clone(stats.daily||{});dd[exp.daily]={ms:run.ms||0,g:run.g,right:run.right||0,q:run.q||0};
      for(const k of Object.keys(dd).sort().slice(0,-14))delete dd[k];}
    else{
    if(!stats.best||run.pts>stats.best.pts){run.best=!!stats.best;stats.best={pts:run.pts,right:run.right||0,q:run.q||0,falls:run.falls||0,jerks:run.jerks||0,ms:run.ms||0,n:exp.n,m:exp.m};}
    // (and on the mountain's own record, which the map shows)
    const pk=stats.peaks=clone(stats.peaks||{}),mine=pk[exp.m]||{n:0,pts:0},was=mine.g!=null?mine.g:mine.n?[0,1,3,7][ascentStars({pts:mine.pts||0})]:0;
    pk[exp.m]={n:mine.n+1,pts:Math.max(mine.pts,run.pts),g:was|run.g};const ms=Math.min(mine.ms||Infinity,run.ms||Infinity);if(ms<Infinity)pk[exp.m].ms=ms;run.newStars=popc(was|run.g)-popc(was);
    // (the first time a map's own summit is climbed, the map is collected and the next one opens)
    const M=MT(exp);if(M.final&&!mine.n)run.mapDone=M.map;
    // (and the team moves along the map's trail to it, unless it was a mountain behind them, climbed again)
    const tr=stats.trail=clone(stats.trail||{}),at=MOUNTAINS[tr["m"+M.map]];if(!at||M.step>=at.step)tr["m"+M.map]=exp.m;}}
  const word=x=>x.charm?"was saved by the lucky charm":x.held?"held by the rope":x.loose&&!x.roped?"fell when the loose rock gave way":x.ok?(x.to>x.from?"climbed":"waited at the ledge"):x.caught?"slipped onto the hook":x.hooked?"fell to the hook":x.roped?"fell onto the rope":x.to<x.from?"fell":"came off";
  const headline=ids.map(id=>`${t.members[id]?.name||"Climber"} ${word(pl[id])}`).join(", ")+".";
  const log=(t.log||[]).slice(-39);
  // (with each climber's name and what they did, so each phone can tell it in its own language)
  log.push({at:Date.now(),text:`${q.cat}: ${headline}`,k:"@round",cat:q.cat,parts:ids.map(id=>[t.members[id]?.name||"Climber",word(pl[id])])});
  if(arrived)log.push(arrived==="summit"?logLine("Stood on top of {m}, {alt} m!",{m:MT(exp).name,alt:fmt(mAlt(exp,ALT.top))}):logLine("Reached {camp}.",{camp:arrived}));
  return {...t,exp,stats,log,round:{...r,phase:"reveal",result:{right:o.right,picks:o.picks,pl,jerk,headline,arrived,from:before,to:exp.pitch},resolvedAt:now()}};}


/* ============================== ACTIONS ============================== */
async function guarded(fn){
  if(S.acting)return;S.acting=true;
  try{
    for(let attempt=0;attempt<3;attempt++){
      const {val,etag}=await fb.getTagged("teams/"+S.code);const t=fixTeam(val);if(!t)return;
      const next=await fn(t);if(!next)return;
      if(await fb.put("teams/"+S.code,next,etag))return;
    }
  }catch(e){console.error(e);toast(tt("Couldn't save that move. Check your connection and try again."));}
  finally{S.acting=false;}
}
// the next pitch: its question is drawn, and after a short count (so both are ready) its clock starts. At the top of
// a stage the team makes camp and picks the route on; at the top of the last one they're on the summit.
function startPitch(t){
  const ids=memberIds(t),id=(t.round?.id||0)+1,exp=t.exp,nc=needsChoice(exp);
  if(nc>=0)return {...t,round:{id,phase:"camp",stage:nc,votes:{}}};
  if(exp.pitch>=total(exp))return {...t,round:{id,phase:"summit"}};
  const tier=tierAt(exp,exp.pitch);let q;
  if(exp.daily){const k=(exp.dq||{})[tier]||0;exp.dq={...(exp.dq||{}),[tier]:k+1};q=dailyQuiz(exp.daily,tier,k);}
  else{const gq=Math.random()<GEN_SHARE?genQuiz(tier):null;q=gq?{...gq,id:gq.id+":"+tier}:pickQuiz(tier,exp.used,themeOf(exp));}exp.used=[...exp.used,q.id].slice(-100);if(!exp.t0)exp.t0=now();
  const ev=rollEvent(exp),dur=window.TEST?.secs()||MT(exp).secs;
  return {...t,exp,round:{id,phase:"answer",qid:q.id,leader:ids[id%ids.length],order:shuffled4(q.o.length),startedAt:now()+LEAD_MS,
    dur:ev==="storm"?Math.max(12,Math.round(dur*EVENTS.storm.cut)):dur,...(ev?{ev}:{}),...(ev==="calm"?{scout:true,free:true}:{})}};}
function advance(withAnchor){
  const rid=S.team.round.id;
  guarded(t=>{
    if(t.round.id!==rid)return null;
    return startPitch(t);});
}
// a hook: either climber can clip one while the question is open, into the wall where they hang. It stays there for
// the rest of the climb: a fall (theirs or their partner's) from there or above stops at it
const canHook=(exp,id)=>{const p=posOf(exp,id);return exp.rope>0&&p>(exp.anchor||0)&&!(exp.hooks||[]).includes(p);};
function useHook(){
  const rid=S.team.round.id;
  guarded(t=>{const r=t.round;if(r.id!==rid||r.phase!=="answer"||!t.members[S.uid]||!canHook(t.exp,S.uid))return null;
    const at=posOf(t.exp,S.uid);t.exp.rope--;t.exp.hooks=[...t.exp.hooks,at].sort((a,b)=>a-b);t.exp.run={...(t.exp.run||{}),hu:((t.exp.run||{}).hu||0)+1};
    return {...t,round:{...r,hook:true,hookBy:S.uid,hookAt:at}};});
}
// (a team saved while the game still asked about the hook before each question goes straight on to the question)
function climbOn(){
  const rid=S.team.round.id;
  guarded(t=>{if(t.round.id!==rid||t.round.phase!=="pre")return null;
    return {...t,round:{...t.round,phase:"answer",order:shuffled4((quizById(t.round.qid)?.o||[0,0,0,0]).length),startedAt:now()+LEAD_MS,dur:window.TEST?.secs()||MT(t.exp).secs}};});
}
// chalk: two wrong options crumble away, for both climbers
function useChalk(){
  const rid=S.team.round.id;
  guarded(t=>{const r=t.round;if(r.id!==rid||r.phase!=="answer"||r.cut||t.exp.chalk<=0||r.order.length<4)return null;
    const wrong=[0,1,2,3].filter(i=>r.order[i]!==0).sort(()=>Math.random()-.5).slice(0,2);
    t.exp.chalk--;return {...t,round:{...r,cut:wrong}};});
}
// the route scout: a hint for the question, shown to both
function useScout(){
  const rid=S.team.round.id;
  guarded(t=>{const r=t.round;if(r.id!==rid||r.phase!=="answer"||r.scout||t.exp.scout<=0)return null;
    t.exp.scout--;return {...t,round:{...r,scout:true}};});
}
// at camp: everything is restocked and the team picks one extra piece of gear (each votes, the leader confirms);
// then the next stage, on the one route up from that camp, starts straight away
const BONUS={hook:{name:tt("Extra hook"),en:"extra hook",desc:tt("One more hook for the next stage.")},chalk:{name:tt("Extra chalk"),en:"extra chalk",desc:tt("Wipe out two wrong answers once more.")},scout:{name:tt("Extra hint"),en:"extra hint",desc:tt("A second hint.")}};
function campPick(k){
  const rid=S.team.round.id,route="A";
  guarded(t=>{const s=t.round.stage??needsChoice(t.exp);
    if(t.round.id!==rid||t.round.phase!=="camp"||!BONUS[k]||!FORKS[s]?.[route]?.tiers)return null;
    Object.assign(t.exp,{rope:MT(t.exp).hooks,chalk:1,scout:1,anchors:1});
    if(k==="hook")t.exp.rope++;else t.exp[k]++;
    t.exp.choice[s]=route;
    t.log=t.log.slice(-39);t.log.push(logLine("Rested at {camp}. Gear restocked, plus {gear}.",{camp:FORKS[s].camp,gear:BONUS[k].en}));
    return startPitch(t);});
}
// a camp vote is the bonus gear
async function campVote(part,val){if(TV())return;
  try{await fb.patch(`teams/${S.code}/round/votes/${S.uid}`,{[part]:val});}catch(e){toast(tt("Couldn't save your vote."));}
}
// on the map: each climber taps a mountain (their pick shows to both); the leader of the first pitch sets off, or
// either of them once both picked the same one. Setting off fits the team out for it and starts the first pitch
function pickMountain(id){if(!MOUNTAINS[id]||!S.team||!isOpen(S.team,id))return;sfx("pop");campVote("mtn",id);}
function mapPick(t){const v=t.round.votes||{},ids=memberIds(t),mine=v[S.uid]?.mtn,all=ids.map(i=>v[i]?.mtn);
  return mine||(all.length&&all.every(x=>x&&x===all[0])?all[0]:null);}
function chooseMountain(id){const rid=S.team.round.id;
  guarded(t=>{if(t.round.id!==rid||t.round.phase!=="map"||!MOUNTAINS[id]||!isOpen(t,id))return null;const m=MOUNTAINS[id];
    t.exp.m=id;t.exp.rope=m.hooks;if(t.look?.charm&&charmOK(t))t.exp.charm=1;t.log=t.log.slice(-39);t.log.push(logLine("Set off for {m} ({label}), {alt} m.",{m:m.name,label:m.labelEn.toLowerCase(),alt:fmt(m.alt.top)}));
    return startPitch(t);});}
// the daily climb, set off from the map like a mountain (once a day per team)
function chooseDaily(){const rid=S.team.round.id,day=dayOf();
  guarded(t=>{if(t.round.id!==rid||t.round.phase!=="map"||(t.stats?.daily||{})[day])return null;const id=dailyMtn(day),m=MOUNTAINS[id];
    Object.assign(t.exp,{m:id,daily:day,choice:DAILY.route.slice(),rope:m.hooks});t.log=t.log.slice(-39);t.log.push(logLine("Set off on the daily climb: {m}.",{m:m.name}));
    return startPitch(t);});}
// (the lucky charm: once the team (or the climber) has collected three maps; it forgives one fall a climb)
const CHARM_MAPS=3;
function charmOK(t){return mapsGot(t)>=CHARM_MAPS;}
function mapsGot(t){const mine=typeof profile==="function"?Object.keys(profile().maps).length:0;return Math.max(mine,MAPS.filter((M,i)=>mapDone(t,i)).length);}
function newExpedition(){
  const rid=S.team.round.id;
  guarded(t=>{if(t.round.id!==rid)return null;
    t.exp=newExp((t.exp?.n||1)+1,t.exp);t.log=t.log.slice(-39);t.log.push({at:Date.now(),text:`Expedition ${t.exp.n} begins at base camp.`});
    return {...t,round:{id:rid+1,phase:"map",votes:{}}};});
}
async function submit(payload){
  const r=S.team.round;if(r.phase!=="answer")return;
  try{await fb.put(`answers/${S.code}/${r.id}/${S.uid}`,{roundId:r.id,uid:S.uid,at:Date.now(),...payload});}
  catch(e){toast(tt("Couldn't send your answer. Check your connection."));}
}
async function tryResolve(){
  if(S.resolving||!S.team)return;const rid=S.team.round.id;S.resolving=true;
  try{
    const {val,etag}=await fb.getTagged("teams/"+S.code);const t=fixTeam(val);
    if(!t||t.round.id!==rid||t.round.phase!=="answer")return;
    const ans=(await fb.get(`answers/${S.code}/${rid}`))||{};
    const ok=await fb.put("teams/"+S.code,applyOutcome(t,judge(t,ans)),etag);
    // (rounds without a question, at camp or on the map, keep radio messages too, so the ten rounds below the last
    // two are cleared in one go)
    if(ok){const old={};for(let i=rid-12;i<=rid-3;i++)if(i>=0)old[i]=null;if(Object.keys(old).length)fb.patch(`answers/${S.code}`,old).catch(()=>{});}
  }catch(e){console.error(e);}
  finally{S.resolving=false;}
}


/* ============================== LOBBY ============================== */
// the settings rows (title screen and the climb's menu): each button mirrors its switch and flips it on a click
/* ---------- getting the app: Pinnacle installs from the browser (manifest + sw.js). Chrome, Edge and Android offer an
   install prompt, kept here until the player asks for it; Safari on iPhone and iPad has none, so the card shows its two
   steps instead. Once it's installed (or opened from the home screen) the menu item goes. ---------- */
const APP={evt:null,
  installed:()=>LS.get("installed",0)===1||["standalone","fullscreen"].some(m=>matchMedia(`(display-mode: ${m})`).matches)||navigator.standalone===true,
  ios:()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)};
addEventListener("beforeinstallprompt",e=>{e.preventDefault();APP.evt=e;appSync();});
addEventListener("appinstalled",()=>{APP.evt=null;LS.set("installed",1);appSync();toast(tt("Pinnacle is on your home screen."));});
const SHARE_ICON=`<svg class="shareic" viewBox="0 0 16 18" aria-hidden="true"><path d="M8 1v10M4.5 4.5 8 1l3.5 3.5M5 7H2v10h12V7h-3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;
function appHtml(){
  if(APP.installed())return `<p class="note">${tt("Pinnacle is installed. Open it from your home screen for the full-screen game.")}</p>`;
  const why=`<p class="note">${tt("Put Pinnacle on your home screen: it opens full screen like any other app, starts faster and copes with a weak connection. Nothing to download from a store.")}</p>`;
  if(APP.evt)return why+`<button class="btn rope" id="appInstall" type="button">${tt("Install Pinnacle")}</button>`;
  if(APP.ios())return why+`<ol class="appsteps"><li>${tt("Tap <b>Share</b> {icon} in Safari's toolbar.",{icon:SHARE_ICON})}</li><li>${tt("Choose <b>Add to Home Screen</b>, then <b>Add</b>.")}</li></ol>
    <p class="note">${tt("On iPhone this works in Safari: open the game there first if you're in another browser.")}</p>`;
  return why+`<ol class="appsteps"><li>${tt("Open your browser's menu (<b>⋮</b> or <b>⋯</b>).")}</li><li>${tt("Choose <b>Install app</b> or <b>Add to Home screen</b>.")}</li></ol>`;}
function appSync(){const b=$("#appBody");if(b)b.innerHTML=appHtml();}
document.addEventListener("click",async e=>{if(!e.target.closest||!e.target.closest("#appInstall")||!APP.evt)return;sfx("pop");
  const ev=APP.evt;APP.evt=null;try{await ev.prompt();const c=await ev.userChoice;if(c&&c.outcome==="accepted")LS.set("installed",1);}catch(err){}appSync();});

function settingsHtml(){return `<div class="setrow"><label for="langSel">${tt("Language")}</label><select id="langSel" class="langsel">${LANGS.map(l=>`<option value="${l.id}" ${l.id===LANG?"selected":""}>${l.name}</option>`).join("")}</select></div>
  <div class="setrow">${tt("Tips")} <button class="btn ghost" data-set="tips">${tt("Show again")}</button></div>
  <div class="setrow">${tt("Sound")} <button class="btn ghost" data-set="snd"></button></div>
  <div class="setrow">${tt("Music")} <button class="btn ghost" data-set="mus"></button></div>
  <div class="setrow vol"><label for="volFx">${tt("Effects volume")}</label><input type="range" id="volFx" min="0" max="100" step="5" value="${Math.round(LS.get("sfxVol",1)*100)}"></div>
  <div class="setrow vol"><label for="volMu">${tt("Music volume")}</label><input type="range" id="volMu" min="0" max="100" step="5" value="${Math.round(LS.get("musicVol",1)*100)}"></div>
  ${document.documentElement.requestFullscreen?`<div class="setrow">${tt("Fullscreen")} <button class="btn ghost" data-set="fs"></button></div>`:""}
  <div class="setrow">${tt("Privacy")} <a class="btn ghost" href="privacy.html" target="_blank" rel="noopener">${tt("Read")}</a></div>`;}
// (changing the language reloads the game in it; the climb carries on where it was)
document.addEventListener("change",e=>{if(e.target&&e.target.id==="langSel")setLang(e.target.value);});
// a line of the expedition log: kept in English in the team, which both phones read, with the phrase and its parts,
// so each phone can show it in its own language (older lines have only the English text)
const logLine=(k,v)=>({at:Date.now(),text:k.replace(/\{(\w+)\}/g,(m,x)=>v[x]),k,v});
const logText=l=>{if(l.k==="@round"&&l.parts)return tt(l.cat)+": "+l.parts.map(([n,w])=>tt("{name} "+w,{name:n})).join(", ")+".";if(!l.k)return l.text;const v={...l.v};if(v.camp)v.camp=tt(v.camp);if(v.gear)v.gear=tt(v.gear);if(v.label)v.label=tt(v.label);return tt(l.k,v);};
function syncSettings(){document.querySelectorAll("[data-set]").forEach(b=>{const k=b.dataset.set;if(k==="tips")return;
  b.textContent=(k==="snd"?SND.on:k==="mus"?MUSIC.on:!!document.fullscreenElement)?tt("On"):tt("Off");});}
// (the volume sliders: saved, and heard at once; a tick of the effects while sliding so the level can be judged)
document.addEventListener("input",e=>{const id=e.target&&e.target.id;if(id!=="volFx"&&id!=="volMu")return;const v=Math.max(0,Math.min(1,e.target.value/100));
  LS.set(id==="volFx"?"sfxVol":"musicVol",v);if(typeof sndVolumes==="function")sndVolumes();if(id==="volFx")sfx("pop");});
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-set]");if(!b)return;const k=b.dataset.set;
  if(k==="tips"){resetTips();return;}
  if(k==="snd")$("#sndBtn").click();else if(k==="mus")MUSIC.toggle();else $("#fsBtn").click();syncSettings();});
document.addEventListener("fullscreenchange",syncSettings);
function rememberTeam(code,name){
  S.myTeams=[{code,name},...S.myTeams.filter(x=>x.code!==code)].slice(0,12);LS.set("teams",S.myTeams);if(typeof acctSaveTeams==="function")acctSaveTeams();
}
function readName(){const el=$("#myname");const v=((el?el.value:S.myName)||"").trim().slice(0,24);if(v){S.myName=v;LS.set("name",v);}return v;}
function randCode(){const a="ABCDEFGHJKMNPQRSTUVWXYZ23456789";let s="";for(let i=0;i<6;i++)s+=a[Math.floor(Math.random()*a.length)];return s;}
const inviteLink=code=>location.origin+location.pathname+"#t-"+code;
/* Two ways to play. On your own device: the whole game on each climber's screen. On a big screen: one screen (a TV,
   a laptop) shows the climb and the questions and a QR code; each climber scans it and their phone becomes the
   controller, with only the question and the buttons on it. The big screen is not a climber: it only watches the
   team (S.mode "tv"); a phone that joined by the code is a climber like any other, laid out as a controller ("pad"). */
const TV=()=>S.mode==="tv",PAD=()=>S.mode==="pad";
const padLink=code=>location.origin+location.pathname+"#pad-"+code;
const setMode=m=>{S.mode=m||null;document.body.classList.toggle("tv",m==="tv");document.body.classList.toggle("pad",m==="pad");
  if(typeof FX!=="undefined"&&FX.fit)requestAnimationFrame(()=>FX.fit&&FX.fit());}; // (the big screen lays the climb out differently)
const qrHtml=code=>typeof QR!=="undefined"?QR.svg(padLink(code),{label:tt("QR code to join with your phone")}):"";
function renderLobby(invite){
  if(typeof MUSIC!=="undefined")MUSIC.want(true,"home"); // the full theme on the home screen (js/music.js)
  $("#teambar").innerHTML="";$("#homeBtn").hidden=true;$("#hud").hidden=true;
  const main=$("#main");main.className="lobby";main.scrollTop=0;main.hidden=true;
  // the title screen (js/title.js) holds the menu; each menu item opens its own panel here, over the painting.
  // The name card shows with every panel that needs it (data-for)
  main.innerHTML=`
    <button class="linkbtn back" id="backBtn">◀ ${tt("Back")}</button>
    ${invite?(invite.pad?`<div class="card" data-for="secJoin"><h3>${tt("Your phone is the controller")}</h3><p class="note">${tt("The climb plays on the big screen. Add your name below, then press Join.")}</p></div>`
      :`<div class="card invite" id="secInv">${invite.char&&typeof avatarSrc==="function"?`<img class="invav" src="${avatarSrc(invite.char)}" alt="">`:""}<h3>${invite.by?tt("{name} is waiting on the rope",{name:esc(invite.by)}):tt("You're invited")}</h3>
        <p class="note">${tt("Join <strong>{team}</strong> and climb together.",{team:esc(invite.name)})}</p>
        <input type="text" id="invName" maxlength="24" placeholder="${tt("Your name")}" value="${esc(S.myName)}" autocomplete="nickname" aria-label="${tt("Your name")}"><button class="btn rope invgo" id="invJoin">${invite.by?tt("Join {name}",{name:esc(invite.by)}):tt("Join the rope team")}</button><div class="err" id="invErr"></div></div>`):""}
    <div class="card" data-for="secNew secJoin secCont"><h3>${tt("Your name")}</h3>
      <input type="text" id="myname" maxlength="24" placeholder="${tt("What your partner sees")}" value="${esc(S.myName)}" autocomplete="nickname">
    </div>
    ${S.myTeams.length?`<div class="card" id="secCont"><h3>${tt("Continue expedition")}</h3><div class="teams">${S.myTeams.map(x=>`<button class="teamrow" data-code="${esc(x.code)}"><b>${esc(x.name)}</b><span>${esc(x.code)}</span></button>`).join("")}</div></div>`:""}
    <div class="card" id="secJoin"><h3>${tt("Join team")}</h3>
      <div class="row"><input type="text" id="jcode" maxlength="6" placeholder="${tt("Team code")}" autocomplete="off" style="text-transform:uppercase" value="${invite?esc(invite.code):""}"><button class="btn ${invite?"rope":""}" id="joinBtn">${tt("Join")}</button></div>
      <div class="err" id="joinErr"></div><div id="seats"></div>
    </div>
    <div class="card" id="secNew"><h3>${tt("New expedition")}</h3>
      <label class="note" for="tname">${tt("Rope team name")}</label>
      <input type="text" id="tname" maxlength="32" placeholder="${tt("e.g. Summit Seekers")}">
      <button class="btn ${invite?"":"rope"}" id="createBtn">${tt("Create rope team")}</button>
      <div class="err" id="createErr"></div>
    </div>
    <div class="card" id="secTv"><h3>${tt("Play on a big screen")}</h3>
      <p class="note">${tt("This screen shows the climb and the questions. Each climber scans a QR code with their phone, and the phone becomes the controller.")}</p>
      <button class="btn rope" id="tvBtn">${tt("Show the QR code")}</button>
      <p class="note" style="margin-top:14px">${tt("Already climbing? Put a team on this screen with its code:")}</p>
      <div class="row"><input type="text" id="tvcode" maxlength="6" placeholder="${tt("Team code")}" autocomplete="off" style="text-transform:uppercase"><button class="btn" id="tvOpenBtn">${tt("Show team")}</button></div>
      <div class="err" id="tvErr"></div>
    </div>
    <div class="card" id="secHow"><h3>${tt("How to play")}</h3>
      <p class="note">${tt("You and your partner pick a mountain on the map and climb it together, one question per pitch, from base camp to the summit.")}</p>
      <ul class="qrules">
        <li>${tt("<b>Your own climb.</b> Every question has four answers. You both lock one in, in secret. Answer right and you climb a pitch; wrong, and you fall.")}</li>
        <li>${tt("<b>The rope.</b> You're tied together and can be at most {n} pitches apart. Get further ahead and the rope jerks and holds you until your partner catches up, so help each other.",{n:MAX_GAP})}</li>
        <li>${tt("<b>Hooks.</b> During a question, clip a hook into the wall where you hang. It stays there: a fall, yours or your partner's, stops at the highest hook below. With no hook below, you fall back to the last camp (the rope catches you {n} pitches below your partner).",{n:MAX_GAP})}</li>
        <li>${tt("<b>Gear.</b> Chalk wipes out two wrong answers. A hint gives you a clue.")}</li>
        <li>${tt("<b>Maps.</b> {maps}: six mountains each, along a trail. Climb one to open the next step, sometimes one mountain, sometimes a choice of two. Climb a map's summit to collect it and open the next. The further you go, the harder the questions, the less time you get and the fewer hooks you carry.",{maps:MAPS.map(M=>esc(M.name)).join(", ")})}</li>
        <li>${tt("<b>Camps</b> restock your gear, and you pick one extra piece of gear for the climb on.")}</li>
        <li>${tt("<b>The rope radio</b> lets you talk when you're apart. Side by side, just talk.")}</li></ul></div>
    <div class="card" id="secProf"><h3>${tt("Climber profile")}</h3><div id="profBody">${typeof profileHtml==="function"?profileHtml():""}</div></div>
    <div class="card" id="secAcct"><h3>${tt("Account")}</h3><div id="acctBody" class="acct"></div></div>
    <div class="card" id="secApp"><h3>${tt("Get the app")}</h3><div id="appBody">${appHtml()}</div></div>
    <div class="card" id="secSet"><h3>${tt("Settings")}</h3>
      ${settingsHtml()}
    </div>`;
  drawTopo(null);
  $("#myname").onchange=readName;
  $("#createBtn").onclick=createTeam;
  $("#tvBtn").onclick=()=>openScreen(randCode());
  const tvOpen=()=>{const c=($("#tvcode").value||"").trim().toUpperCase();if(!/^[A-Z0-9]{6}$/.test(c)){$("#tvErr").textContent=tt("Team codes are 6 letters and digits.");return;}openScreen(c);};
  $("#tvOpenBtn").onclick=tvOpen;$("#tvcode").onkeydown=e=>{if(e.key==="Enter")tvOpen();};
  $("#joinBtn").onclick=()=>joinTeam();
  $("#jcode").onkeydown=e=>{if(e.key==="Enter")joinTeam();};
  main.querySelectorAll(".teamrow").forEach(b=>b.onclick=()=>openTeam(b.dataset.code));
  // (the corner account button opens the profile, and from there sign-in and the climber: S.openSec opens a card)
  S.openSec=id=>open(id);
  const open=id=>{if(id==="secProf"&&typeof openProfile==="function"){openProfile();return;}if(id==="secChar"&&typeof openCharTitle==="function"){openCharTitle();return;}main.querySelectorAll(".card").forEach(c=>c.hidden=!(c.id===id||(c.dataset.for||"").split(" ").includes(id)));
    clearTimeout(S.lobbyT);main.classList.remove("leaving");main.hidden=false;main.scrollTop=0;homeMenu(false);
    main.classList.remove("arrive");void main.offsetWidth;main.classList.add("arrive");
    const f={secNew:"tname",secJoin:"jcode"}[id];if(f)setTimeout(()=>$("#"+f)?.focus({preventScroll:true}),60);};
  // (the panel slips away first; the menu comes back as it goes. A quick second tap never leaves it half gone)
  const close=()=>{if(main.hidden||main.classList.contains("leaving"))return;main.classList.add("leaving");
    clearTimeout(S.lobbyT);S.lobbyT=setTimeout(()=>{main.hidden=true;main.classList.remove("leaving","arrive");},RM.matches?0:170);homeMenu(true);};
  $("#backBtn").onclick=()=>{sfx("pop");close();};
  main.onkeydown=e=>{if(e.key==="Escape")close();};
  // (Continue says where the climber is: the next map to work on and the stars won there)
  const where=typeof profWhere==="function"?profWhere(profile()):null,wsub=where?(where.all?tt("All maps collected · {s} of {of} stars",{s:where.stars,of:where.of}):tt("Next: {map} · {s} of {of} stars",{map:where.name,s:where.stars,of:where.of})):"";
  showHome([...(S.myTeams.length?[{id:"secCont",label:tt("Continue"),sub:wsub}]:[]),{id:"secNew",label:tt("New expedition")},{id:"secTv",label:tt("Big screen")},{id:"secJoin",label:tt("Join team")},
    {id:"secHow",label:tt("How to play")},...(APP.installed()?[]:[{id:"secApp",label:tt("Get the app")}]),{id:"secSet",label:tt("Settings")}],open);
  // (the title is rebuilt with no panel open, as when a sign-in completes and the account's teams come in: its logo and
  // menu come back, unless a sheet such as the profile is still open over it; left stepped aside, the title was empty)
  if(!invite&&!document.querySelector(".gscreen:not([data-closing])"))homeMenu(true);
  if(typeof acctRender==="function")acctRender();
  if(invite){open(invite.pad?"secJoin":"secInv");const ij=$("#invJoin");
    // (joining from the invite: any problem shows on the invite; one that needs a choice of seat opens the full card)
    // (the invite has its own name field, kept in step with the name card that joining reads)
    const iN=$("#invName");if(iN){iN.oninput=()=>{$("#myname").value=iN.value;};iN.onkeydown=e=>{if(e.key==="Enter")ij.click();};}
    if(ij)ij.onclick=async()=>{sfx("pop");if(iN)$("#myname").value=iN.value;await joinTeam();const e=$("#joinErr"),ie=$("#invErr");if(ie&&e)ie.textContent=e.textContent;if($("#seats")&&$("#seats").innerHTML)open("secJoin");};}
  syncSettings();
}
async function createTeam(){
  const err=$("#createErr");const me=readName();if(!me){err.textContent=tt("Add your name first.");$("#myname").focus();return;}
  const name=($("#tname").value||"").trim()||tt("Rope Team");const code=randCode();
  const btn=$("#createBtn");btn.disabled=true;
  const t={name,code,createdAt:Date.now(),createdBy:S.uid,members:{[S.uid]:{name:me,joined:Date.now()}},
    exp:newExp(1),round:{id:0,phase:"map",votes:{}},log:[{at:Date.now(),text:`${name} roped up and opened the map.`}],stats:{rounds:0,summits:0,falls:0}};
  try{await fb.put("teams/"+code,t);rememberTeam(code,name);openTeam(code);}
  catch(e){err.textContent=tt("Couldn't create the team. Check your connection and try again.");btn.disabled=false;}
}
async function joinTeam(){
  const code=($("#jcode").value||"").trim().toUpperCase();const err=$("#joinErr");err.textContent="";$("#seats").innerHTML="";
  if(!/^[A-Z0-9]{6}$/.test(code)){err.textContent=tt("Team codes are 6 letters and digits.");return;}
  const me=readName();if(!me){err.textContent=tt("Add your name first.");$("#myname").focus();return;}
  try{
    const {val,etag}=await fb.getTagged("teams/"+code);const t=fixTeam(val);
    if(!t&&S.wantPad===code){ // (the big screen only shows the code: the first phone to scan it makes the team)
      const nt={name:tt("Rope Team"),code,createdAt:Date.now(),createdBy:S.uid,members:{[S.uid]:{name:me,joined:Date.now()}},
        exp:newExp(1),round:{id:0,phase:"map",votes:{}},log:[{at:Date.now(),text:`${me} roped up and opened the map.`}],stats:{rounds:0,summits:0,falls:0}};
      if(!(await fb.put("teams/"+code,nt,etag))){err.textContent=tt("Someone else just joined. Press Join again.");return;}
      rememberTeam(code,nt.name);openTeam(code);return;}
    if(!t){err.textContent=tt("No rope team with that code.");return;}
    const ids=Object.keys(t.members);
    if(ids.includes(S.uid)){rememberTeam(code,t.name);openTeam(code);return;}
    if(ids.length>=2&&simOf(t)){delete t.members[SIM];if(t.exp.up[SIM]!=null){t.exp.up[S.uid]=t.exp.up[SIM];delete t.exp.up[SIM];}
      if(t.round.leader===SIM)t.round.leader=S.uid;if(t.round.votes[SIM]){t.round.votes[S.uid]=t.round.votes[SIM];delete t.round.votes[SIM];}}
    else if(ids.length>=2){
      err.textContent=tt("This rope team already has two climbers. Playing on a new device? Take over your own place:");
      $("#seats").innerHTML=`<div class="actions" style="margin-top:8px">${ids.map(id=>`<button class="btn ghost" data-id="${esc(id)}">I'm ${esc(t.members[id].name||"this climber")}</button>`).join("")}</div>`;
      $("#seats").querySelectorAll("button").forEach(b=>b.onclick=()=>takeSeat(code,b.dataset.id));
      return;}
    t.members[S.uid]={name:me,joined:Date.now()};
    t.log=t.log.slice(-39);t.log.push({at:Date.now(),text:`${me} clipped into the rope.`});
    if(!(await fb.put("teams/"+code,t,etag))){err.textContent=tt("The team just changed. Press Join again.");return;}
    rememberTeam(code,t.name);openTeam(code);
  }catch(e){err.textContent=tt("Couldn't join. Check your connection and try again.");}
}
async function takeSeat(code,old){
  const err=$("#joinErr");
  try{const {val,etag}=await fb.getTagged("teams/"+code);const t=fixTeam(val);if(!t||!t.members[old])return;
    const m=t.members[old];delete t.members[old];t.members[S.uid]={...m,name:readName()||m.name};
    if(t.round.leader===old)t.round.leader=S.uid;
    if(t.exp.up[old]!=null){t.exp.up[S.uid]=t.exp.up[old];delete t.exp.up[old];}
    if(t.round.votes[old]){t.round.votes[S.uid]=t.round.votes[old];delete t.round.votes[old];}
    if(!(await fb.put("teams/"+code,t,etag))){err.textContent=tt("The team just changed. Try again.");return;}
    rememberTeam(code,t.name);openTeam(code);
  }catch(e){err.textContent=tt("Couldn't take over that place. Try again.");}
}

/* ============================== GAME SESSION ============================== */
// leaving a rope team (or closing the page) takes this climber off its online list straight away
const leavePresence=keepalive=>{if(S.code&&S.uid)fb.del(`presence/${S.code}/${S.uid}`,keepalive);};
addEventListener("pagehide",()=>leavePresence(true));
function closeTeam(){
  leavePresence(false);setMode(null);
  WAKE.off();S.unsubTeam?.();S.unsubAns?.();S.unsubPres?.();clearInterval(S.presTimer);
  S.unsubTeam=S.unsubAns=S.unsubPres=null;S.team=null;S.code=null;S.answers={};S.ansRound=null;S.panelKey=null;S.online=new Set();S.pres={};
  S.sus=S.seen=S.step=null;S.unread=0;S.radioOpen=false;closeMenu();const rb=$("#radioBtn"),bb=$("#rbubble");if(rb)rb.hidden=true;if(bb)bb.hidden=true;
}
function goLobby(){document.body.classList.remove("atmap","mapfull");closeTeam();if(typeof charScreen==="function")charScreen(null,false);renderWorld(null);try{history.replaceState(null,"",location.pathname+location.search);}catch(e){}renderLobby();}
// the heartbeat: "I'm here", stamped by the server with its own time. The stamp comes straight back, and against
// the moment it was sent (the middle of the round trip) it gives this device's offset from the server's clock
function beat(){if(!S.code||document.visibilityState!=="visible")return;
  const path=`presence/${S.code}/${S.uid}`;if(window.TEST){fb.put(path,Date.now()).catch(()=>{});return;}
  // (the first beat can come before sign-in has finished: wait for it, or the database turns the beat away)
  acctWait().then(()=>{const t0=Date.now();
  return fetch(fb.url(path),{method:"PUT",headers:{"Content-Type":"application/json"},body:'{".sv":"timestamp"}'}).then(r=>r.json()).then(v=>{
    const mid=(t0+Date.now())/2;if(Date.now()-t0>3000)return; // (too slow a round trip to trust)
    if(typeof v==="number"){SKEW=v-mid;return;}
    // (should the reply not carry the stamp, it arrives on the presence stream a moment later)
    setTimeout(()=>{const own=S.pres&&S.pres[S.uid];if(typeof own==="number"&&own!==S.ownPres){S.ownPres=own;SKEW=own-mid;}},600);});}).catch(()=>{});}
document.addEventListener("visibilitychange",beat);
// a phone would dim and lock its screen while the two talk a question over, so the screen is kept awake during a
// climb (where the browser can; the lock is dropped whenever the page is hidden, so it's taken again on return)
const WAKE={lock:null,
  async on(){if(WAKE.lock||!navigator.wakeLock||document.visibilityState!=="visible")return;
    try{const l=WAKE.lock=await navigator.wakeLock.request("screen");l.addEventListener("release",()=>{if(WAKE.lock===l)WAKE.lock=null;});
      if(!S.code)WAKE.off();}catch(e){WAKE.lock=null;}},
  off(){const l=WAKE.lock;WAKE.lock=null;if(l)l.release().catch(()=>{});}};
document.addEventListener("visibilitychange",()=>{if(S.code)WAKE.on();});
function updateOnline(){const n=now();S.online=new Set(Object.entries(S.pres||{}).filter(([,v])=>n-v<60000).map(([k])=>k));if(simOf(S.team))S.online.add(SIM);if(S.team)renderBar();}
function openTeam(code){
  const pad=S.wantPad===code;closeTeam();setMode(pad?"pad":null);
  S.code=code;hideHome();$("#main").hidden=false;if(typeof MUSIC!=="undefined")MUSIC.want(true,"climb");try{history.replaceState(null,"",(pad?"#pad-":"#t-")+code);}catch(e){}
  const main=$("#main");main.className="";main.innerHTML=`<div class="panel"><p class="note">${tt("Clipping in…")}</p></div>`;
  let first=true;
  S.unsubTeam=fb.listen("teams/"+code,raw=>{
    const t=fixTeam(raw);
    if(!t||!t.members[S.uid]){if(first||S.team){toast(t?tt("You're not on this rope team."):tt("That rope team doesn't exist."));goLobby();}return;}
    joinSeen(S.team,t);first=false;S.team=t;S.names={};
    for(const [id,m] of Object.entries(t.members))S.names[id]=m.name||tt("Partner");
    if(t.round.id!==S.ansRound)subAnswers(t.round.id);
    render();if(t.round.phase==="pre")climbOn();
  });
  beat();S.presTimer=setInterval(beat,25000);WAKE.on();
  S.unsubPres=fb.listen(`presence/${code}`,p=>{S.pres=p||{};updateOnline();});
}
// the big screen: watches a team without being on its rope. Until a first phone has scanned the code there is no
// team yet, and the screen shows the QR code large
function openScreen(code){
  closeTeam();setMode("tv");S.code=code;S.wantPad=null;hideHome();if(typeof MUSIC!=="undefined")MUSIC.want(true,"climb");try{history.replaceState(null,"","#tv-"+code);}catch(e){}
  const main=$("#main");main.hidden=false;
  const waiting=()=>{S.team=null;S.panelKey=null;$("#hud").hidden=true;document.body.classList.remove("atmap");renderWorld(null);drawTopo(null);$("#teambar").innerHTML="";$("#homeBtn").hidden=false;
    main.className="tvwait";main.innerHTML=`<div class="panel tvcard"><div class="tvqr">${qrHtml(code)}</div>
      <div><div class="clabel">${tt("Play on this screen")}</div><div class="qtitle">${tt("Scan to climb")}</div>
      <ol class="tvsteps"><li>${tt("Point your phone's camera at the code.")}</li><li>${tt("Add your name and press Join.")}</li><li>${tt("Your phone is the controller; the climb plays here.")}</li></ol>
      <p class="note">${tt("Two climbers can rope up. No camera? Open the game on your phone, choose Join team and type <strong>{code}</strong>.",{code:esc(code)})}</p></div></div>`;};
  waiting();
  S.unsubTeam=fb.listen("teams/"+code,raw=>{const t=fixTeam(raw);if(t)joinSeen(S.team,t);
    if(!t||!memberIds(t).length){if(S.team||main.className!=="tvwait")waiting();return;}
    S.team=t;S.names={};for(const [id,m] of Object.entries(t.members))S.names[id]=m.name||tt("Climber");
    if(t.round.id!==S.ansRound)subAnswers(t.round.id);render();});
  beat();S.presTimer=setInterval(beat,25000);WAKE.on();
  S.unsubPres=fb.listen(`presence/${code}`,p=>{S.pres=p||{};updateOnline();});
}
function subAnswers(rid){
  S.unsubAns?.();S.ansRound=rid;S.answers={};
  S.unsubAns=fb.listen(`answers/${S.code}/${rid}`,a=>{S.answers=a||{};if(S.team)render();});
}

/* ============================== PIXEL UI ART ==============================
   Small pixel icons drawn from character grids (one letter per pixel), a pixel vignette for each pitch type,
   and climber portraits cropped from the same sprites the scene uses. */
const PXPAL={k:"#0a0d17",c:"#efe3c4",y:"#f2b233",Y:"#b5741c",o:"#e8792b",r:"#d23c2a",R:"#8c2a1d",g:"#7a8396",G:"#c7ccd4",
  b:"#8a5a34",B:"#5a3a22",w:"#ffffff",n:"#3c7a3c",N:"#7ccf5a",s:"#9fd0f0",S:"#3c78b4"};
function pix(rows){const h=rows.length,w=rows[0].length;let r="";
  rows.forEach((row,y)=>[...row].forEach((ch,x)=>{if(PXPAL[ch])r+=`<rect x="${x}" y="${y}" width="1.05" height="1.05" fill="${PXPAL[ch]}"/>`;}));
  return `<svg class="px" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;}
const ICON={
  // a hook (a bold gold crook), and a spent one in grey
  // a hook: a carabiner, its gate in gold (and a spent one in grey)
  hook:pix(["...kkkk...","..kGGGGk..",".kGkkkkGk.",".kGk..kGk.","kGk...kyk.","kGk...kyk.","kGk...kyk.","kGk...kGk.","kGk...kGk.",".kGk.kGk..",".kGkkGk...","..kGGk....","...kk....."]),
  hookUsed:pix(["...kkkk...","..kggggk..",".kgkkkkgk.",".kgk..kgk.","kgk...kgk.","kgk...kgk.","kgk...kgk.","kgk...kgk.","kgk...kgk.",".kgk.kgk..",".kgkkgk...","..kggk....","...kk....."]),
  anchor:pix(["...kkkk...","..kGGGGk..","..kGkkGk..","..kGGGGk..","...kGGk...","..kkGGkk..",".kGk..kGk.",".kGk..kGk.","..kGGGGk..","...kkkk..."]),
  rope:pix(["..kkkkk...",".kooooook.","kokkkkkok.","kok...kok.","kokkkkkok.",".kooooook.","..kkkkokk.","......ok..","......kok.",".......k.."]),
  tent:pix([".....k....","....kok...","...kooRk..","..koooRRk.",".kooook.Rk","kooook.kRk","kooook.kRk","kkkkkkkkkk"]),
  flag:pix(["k.........","krrrrr....","krrrrrrr..","krrrrr....","kR........","k.........","k.........","kkk......."]),
  up:pix(["....kk....","...kNNk...","..kNNNNk..",".kNNNNNNk.","kkkNNNNkkk","...kNNk...","...kNNk...","...kkkk..."]),
  heart:pix([".kk...kk.","krrk.krRk","krwrkrrRk","krrrrrrRk",".krrrrRk.","..krrRk..","...kRk...","....k...."]),
  heartUsed:pix([".kk...kk.","kggk.kgGk","kgggkggGk","kggggggGk",".kggggGk.","..kggGk..","...kGk...","....k...."]),
  mtn:pix(["....k.....","...kck....","..kcckk...","..kcSkSk..",".kSSkSSSk.",".kSSSSSSSk","kSSSSSSSSk","kkkkkkkkkk"]),
  x:pix(["c.....c",".c...c.","..c.c..","...c...","..c.c..",".c...c.","c.....c"]),
  star:pix(["....y....","....y....","...yyy...","yyyyyyyyy",".yyyyyyy.","..yyyyy..","..yyyyy..",".yyy.yyy.",".y.....y."]),
  starOff:pix(["....g....","....g....","...ggg...","ggggggggg",".ggggggg.","..ggggg..","..ggggg..",".ggg.ggg.",".g.....g."]),
  radio:pix(["..c......","..c......","..c......",".ccccccc.",".cgggggc.",".cgyyygc.",".cgggggc.",".cgcgcgc.",".cgggggc.",".ccccccc."])
};
// a head-and-shoulders portrait cut from the climber's front view (or, until that loads, its painted standing sprite)
const PORT=new Map();
function portrait(L){if(PORT.has(L))return PORT.get(L);
  const art=L.art&&L.art.ready,c=document.createElement("canvas");c.width=c.height=24;const g=c.getContext("2d");
  g.fillStyle="#4479c6";g.fillRect(0,0,24,24);g.fillStyle="#7cafe0";g.fillRect(0,16,24,8);
  if(art){const im=L.art.front,b=boxOf(im);g.drawImage(im,((b.x0+b.x1)>>1)-12,b.y0-2,24,24,0,0,24,24);}
  else g.drawImage(pixelSprite(L,"stand",{}),SPR.hx-9,SPR.hy-45,24,24,0,0,24,24);
  const u=c.toDataURL();if(art)PORT.set(L,u);return u;}
// the expedition as a map: base camp to summit through both camps, every pitch's state
function mapHtml(t){
  const e=t.exp,L=lens(e),tot=total(e),at=e.pitch,dim=["s0","s1","s2"],camps=campStops(e);
  const pit=(gi,n,live)=>`<span class="pit ${live?(gi<at?"done":gi===at?"now":""):""}">${n}${live&&(e.hooks||[]).includes(gi+1)?ICON.hook:""}</span>`;
  const stop=(icon,name,alt,i)=>`<div class="mrow">${icon}<div class="mstop ${i===at?"here":""}">${name}<small>${fmt(alt)} m${i===at?" · "+tt("you are here"):""}${e.anchor===i&&i>0?" · "+tt("falls stop here"):""}</small></div></div>`;
  const stage=(s,start)=>{let h="";
    if(s===0)h=`<div class="mopt"><b>${tt("Approach")}</b>${stageTiers(e,0).map((k,i)=>pit(start+i,i+1,1)).join("")}</div>`;
    else{const opt=FORKS[s-1].A,live=!!e.choice[s-1];
      h=`<div class="mopt"><b>${tt(opt.name)}</b>${stageTiers(e,s,"A").map((k,i)=>pit(start+i,i+1,live)).join("")}</div>`;}
    return `<div class="mstage ${dim[s]}">${h}</div>`;};
  const c1=L[0],c2=L[0]+(L[1]||0);
  return `<h3>${tt("Route map")}</h3><div class="map">
    ${stop(ICON.flag,tt("Summit"),mAlt(e,ALT.top),e.choice[1]?tot:-1)}${stage(2,c2)}
    ${stop(ICON.tent,tt("Camp II"),mAlt(e,ALT.c2),e.choice[0]?c2:-1)}${stage(1,c1)}
    ${stop(ICON.tent,tt("Camp I"),mAlt(e,ALT.c1),c1)}${stage(0,0)}
    ${stop(ICON.tent,tt("Base camp"),mAlt(e,ALT.base),0)}</div>
    <div class="mlegend"><span><span class="pit done"></span> ${tt("climbed")}</span><span><span class="pit now" style="animation:none"></span> ${tt("this pitch")}</span><span>${ICON.hook} ${tt("hook")}</span></div>`;}
const stars=run=>{const n=ascentStars(run);return `<span class="stars" role="img" aria-label="${tt("{n} of 3 stars",{n})}">${ICON.star.repeat(n)}${ICON.starOff.repeat(3-n)}</span>`;};

/* ============================== THE MENU ==============================
   Over the climb: the route map, the team's record and log, the settings, the invite and the way out. */
function openMenu(){const t=S.team,el=$("#menu");if(!t||!el)return;
  const st=t.stats||{},b=st.best,two=memberIds(t).length>1;
  const row=(k,v)=>`<div class="line"><span class="who">${k}</span><span class="what">${v}</span></div>`;
  el.innerHTML=`<div class="panel msheet" role="dialog" aria-modal="true" aria-label="${tt("Menu")}">
    <div class="mhead"><div><div class="clabel">${tt("Rope team")} · ${esc(t.code)}</div><div class="qtitle">${esc(t.name)}</div></div><button class="ibtn" id="menuX" type="button" aria-label="${tt("Close")}">${ICON.x}</button></div>
    <div class="mbody">
      <section>${mapHtml(t)}</section>
      <section><h3>${tt("Team record")}</h3><div class="lines">${row(tt("Summits"),st.summits||0)}${b?row(tt("Best ascent"),`${stars(b)} ${tt("{r}/{q} right",{r:b.right,q:b.q})}${b.ms?` · ${fmtDur(b.ms)}`:""}`):""}${row(tt("Questions"),st.rounds||0)}${two?row(tt("In sync"),st.synced||0):""}${row(tt("Falls"),st.falls||0)}</div></section>
      <section><h3>${tt("Expedition log")}</h3><ol class="log">${t.log.slice(-12).reverse().map(l=>`<li>${esc(logText(l))}</li>`).join("")}</ol></section>
      <section><h3>${tt("Settings")}</h3>${settingsHtml()}</section>
      ${simHtml(t)}
    </div>
    <div class="actions mfoot"><button class="btn rope" id="menuBack">${tt("Back to the climb")}</button><button class="btn" id="menuInvite">${two?tt("Share invite link"):tt("Invite partner")}</button><button class="btn ghost" id="menuLeave">${tt("Leave to title")}</button></div></div>`;
  el.hidden=false;syncSettings();sfx("pop");
  el.querySelectorAll("[data-sim]").forEach(b=>b.onclick=()=>setSim(b.dataset.sim==="off"?null:+b.dataset.sim));
  $("#menuX").onclick=$("#menuBack").onclick=closeMenu;$("#menuInvite").onclick=invite;$("#menuLeave").onclick=goLobby;
  el.onclick=e=>{if(e.target===el)closeMenu();};$("#menuBack").focus({preventScroll:true});}
/* A simulated partner, for trying the two-climber game alone: a member of the team (id SIM) that this player's
   game answers for, right as often as the chosen hit rate, and that votes the way this player does on the map and
   at camp. A real partner who joins takes its place on the rope. */
const SIM="sim",SIM_RATES=[25,50,75,100];
const simOf=t=>t&&t.members&&t.members[SIM]&&t.members[SIM].sim!=null?t.members[SIM]:null;
function simHtml(t){const sm=simOf(t),n=memberIds(t).length;if(TV()||(!sm&&n>1))return "";
  return `<section><h3>${tt("Simulated partner")}</h3><p class="simnote">${sm?tt("A stand-in is on the rope with you. It answers right this often:"):tt("Try the two-climber game alone: a stand-in answers for the second climber. How often should it be right?")}</p>
    <div class="actions simrow">${SIM_RATES.map(r=>`<button class="btn ${sm&&sm.sim===r?"rope":"ghost"}" data-sim="${r}">${r}%</button>`).join("")}${sm?`<button class="btn ghost" data-sim="off">${tt("Remove")}</button>`:""}</div></section>`;}
function setSim(rate){
  guarded(t=>{const sm=simOf(t);
    if(rate==null){if(!sm)return null;delete t.members[SIM];if(t.exp.up)delete t.exp.up[SIM];delete t.round.votes[SIM];if(t.round.leader===SIM)t.round.leader=S.uid;
      t.log=t.log.slice(-39);t.log.push(logLine("The simulated partner left the rope.",{}));return t;}
    if(sm){sm.sim=rate;return t;}
    if(memberIds(t).length>1)return null;
    t.members[SIM]={name:tt("Sim climber"),joined:Date.now(),sim:rate};
    t.log=t.log.slice(-39);t.log.push(logLine("A simulated partner clipped in (right {rate}% of the time).",{rate}));return t;}).then(()=>{closeMenu();setTimeout(updateOnline,600);toast(rate==null?tt("Simulated partner removed"):tt("Simulated partner: right {rate}% of the time",{rate}));});}
// (run from the tick, by the one real climber: the stand-in's answer a few seconds into the question, and its votes)
function simTick(t){const sm=simOf(t);if(!sm||!t.members[S.uid])return;const r=t.round;
  if(r.phase==="answer"){if(S.answers[SIM]||S._simSent===r.id)return;
    if(S._simFor!==r.id){S._simFor=r.id;S._simAt=r.startedAt+Math.min(2000+Math.random()*6000,Math.max(500,r.dur*1000-1500));}
    if(now()<S._simAt)return;S._simSent=r.id;
    const right=r.order.indexOf(0),cut=Array.isArray(r.cut)?r.cut:[],wrong=r.order.map((k,i)=>i).filter(i=>i!==right&&!cut.includes(i)),ok=Math.random()*100<sm.sim;
    fb.put(`answers/${S.code}/${r.id}/${SIM}`,{roundId:r.id,uid:SIM,at:Date.now(),choice:ok||!wrong.length?right:wrong[Math.floor(Math.random()*wrong.length)]}).catch(()=>{S._simSent=null;});}
  else if(r.phase==="map"||r.phase==="camp"){const mine=(r.votes||{})[S.uid],its=(r.votes||{})[SIM],k=JSON.stringify(mine||null);
    if(mine&&k!==JSON.stringify(its||null)&&S._simVote!==r.id+k&&Date.now()-(S._simVoteAt||0)>800){S._simVote=r.id+k;S._simVoteAt=Date.now();
      fb.put(`teams/${S.code}/round/votes/${SIM}`,mine).catch(()=>{S._simVote=null;});}}}
function closeMenu(){const el=$("#menu");if(el&&!el.hidden){el.hidden=true;el.innerHTML="";}}
addEventListener("keydown",e=>{if(e.key==="Escape")closeMenu();});
// the invite: on a phone it goes out through the share sheet (messages, mail…); elsewhere the link is copied. Sending
// it is when the player leaves the game to wait, so that's when the game asks to tell them when their partner joins
async function invite(){const t=S.team;if(!t)return;const l=inviteLink(t.code);askNotify();
  if(navigator.share&&matchMedia("(pointer:coarse)").matches){
    try{await navigator.share({title:"Pinnacle",text:tt("Rope up with me on Pinnacle (team code {code})",{code:t.code}),url:l});return;}catch(e){if(e&&e.name==="AbortError")return;}}
  try{await navigator.clipboard.writeText(l);toast(tt("Invite link copied"));}catch(e){toast(tt("Invite link: {link}",{link:l}));}}

/* ---------- someone joins the rope team: everyone already on it hears about it at once (a word, a fanfare, a buzz).
   With the game in the background the tab's title blinks, and, where the player has allowed it, the phone shows a
   notification (only while the page is still open somewhere: there is no push server). ---------- */
function joinSeen(was,t){if(!was||was.code!==t.code||window.TEST)return;
  const fresh=Object.keys(t.members).filter(id=>!was.members[id]&&id!==S.uid&&id!==SIM);if(!fresh.length)return;
  const name=(t.members[fresh[0]].name||tt("Your partner")).slice(0,24),msg=TV()?tt("{name} roped up!",{name}):tt("{name} joined the rope! You can climb together now.",{name});
  toast(msg);sfx("fanfare");if(typeof buzz==="function")buzz("arrive");
  if(document.visibilityState==="hidden"){titleBlink(`${name} joined!`);
    if("Notification" in window&&Notification.permission==="granted"){const o={body:tt("{name} joined {team}. Time to climb.",{name,team:t.name||tt("your rope team")}),icon:"assets/icon-192.png",tag:"join-"+t.code};
      (navigator.serviceWorker?navigator.serviceWorker.getRegistration():Promise.resolve(null)).then(r=>r?r.showNotification("Pinnacle",o):new Notification("Pinnacle",o)).catch(()=>{});}}}
// (the title takes turns with the news until the player comes back)
function titleBlink(text){const base=document.title.replace(/^● .*? · /,"");let on=false;clearInterval(titleBlink.t);
  titleBlink.t=setInterval(()=>{on=!on;document.title=on?`● ${text} · ${base}`:base;},1000);
  const back=()=>{if(document.visibilityState!=="visible")return;clearInterval(titleBlink.t);document.title=base;document.removeEventListener("visibilitychange",back);};
  document.addEventListener("visibilitychange",back);}
// (asked once, from a tap, and only where notifications exist; a "no" is never asked again)
function askNotify(){if(!("Notification" in window)||Notification.permission!=="default"||LS.get("askedNotify",0))return;LS.set("askedNotify",1);
  try{Notification.requestPermission().catch(()=>{});}catch(e){}}

/* ============================== RENDER ==============================
   As in the concept sheet: the climb fills the screen, the HUD sits along the top (both climbers' portraits and
   roles, the team's hooks as hearts, the gear row, altitude and rope), and the question interface is a framed panel
   along the bottom with the rope radio beside it. */
// the chalk bag and the scout's binoculars, drawn to read at the size of a thumb
ICON.chalk=pix(["..w.w.w...","...wwww...","..kwcwwk..",".kkkkkkkk.",".kbbbbbbk.","kbbBbbbbbk","kbbbbbBbbk","kbBbbbbbbk","kbbbbbbbbk",".kbbbbbbk.","..kkkkkk.."]);
ICON.scout=pix(["...kkkk...","..kyyyyk..",".kyywyyyk.",".kyyyyyyk.",".kyyyyyyk.","..kyyyyk..","...kyyk...","...kGGk...","...kggk...","....kk...."]);
function renderBar(){
  const t=S.team;if(!t){$("#teambar").innerHTML="";return;}
  const ids=memberIds(t);$("#teambar").classList.toggle("full",ids.length>1);
  $("#teambar").innerHTML=`<span class="teamname">${esc(t.name)}</span>
   <button class="chip" id="codeChip" title="${tt("Copy invite link")}">${esc(t.code)}<span class="long"> · ${tt("copy invite link")}</span></button>
   <span class="climbers">${ids.map(id=>`<span class="climber"><i class="dot ${id===S.uid||S.online.has(id)?"on":""}"></i>${esc(nameOf(id))}</span>`).join("")}${ids.length<2?`<span class="climber"><i class="dot"></i>${tt("Waiting for partner")}</span>`:""}</span>`;
  $("#codeChip").onclick=invite;
  // (phones: the radio opens from the bar, where a dot shows a message waiting)
  const rb=$("#radioBtn");if(rb){rb.hidden=ids.length<2||TV();rb.classList.toggle("unread",!!S.unread&&!S.radioOpen);rb.setAttribute("aria-pressed",!!S.radioOpen);}
  $("#homeBtn").hidden=false;
}
function render(){
  const t=S.team;if(!t)return;renderBar();
  const main=$("#main");
  if(!main.classList.contains("game2")){main.className="game2";main.innerHTML=`<button class="qgrab" id="qgrab" type="button" aria-expanded="true"><span>${tt("Less")}</span></button><div class="panel qpanel" id="panel"></div><div class="card radio2" id="radio"></div>`;S.hudHtml=S.radioKey=null;
    // (on a phone, the cards after a question can fold down to how it went and the button on, so the climb has the screen)
    const gb=$("#qgrab");const sync=()=>{const m=!!LS.get("qmin",false);document.body.classList.toggle("qmin",m);gb.setAttribute("aria-expanded",String(!m));gb.firstChild.textContent=m?tt("More"):tt("Less");};
    gb.onclick=()=>{LS.set("qmin",!LS.get("qmin",false));sfx("pop");sync();};sync();}
  // a result seen as it happens waits a beat: the answers show first, then (with the climb) how it went
  const r=t.round;
  // (the scene says when: once its own beat is over and the climb starts, see revealNow; if the scene is still busy
  // with something before it, the result shows after a while all the same)
  if(r.phase==="reveal"&&S.seen&&S.seen.id===r.id&&S.seen.phase==="answer"){S.sus=r.id;setTimeout(()=>revealNow(r.id),SUSPENSE_MS*3);}
  S.seen={id:r.id,phase:r.phase};for(const ph of ["answer","reveal","camp","summit","map"])document.body.classList.toggle("ph-"+ph,r.phase===ph);
  if(typeof climberSeen==="function")climberSeen(t);
  if(typeof charCheck==="function")charCheck(t);
  // (the partner's climber is remembered, so the title screen shows this rope team on its cliff)
  {const pid=partnerId(t),pc=pid&&typeof charOf==="function"?charOf(t,pid):null;if(pc&&LS.get("partnerChar",null)!==pc)LS.set("partnerChar",pc);}
  if(typeof MUSIC!=="undefined"){const m=r.phase==="map"?"map":r.phase==="camp"?"camp":r.phase==="summit"?"summit":"climb";
    if(m==="climb")MUSIC.level(stageOf(t.exp,Math.max(...memberIds(t).map(i=>posOf(t.exp,i)),0)).s);if(m!=="climb")MUSIC.tension(false);if(m==="map"&&MUSIC.map)MUSIC.map(viewMap(t));MUSIC.want(true,m);}
  const atMap=r.phase==="map";$("#hud").hidden=atMap;document.body.classList.toggle("atmap",atMap);
  // (on the map the painting has the whole screen: no panel, except on a phone that's the big screen's controller)
  document.body.classList.toggle("mapfull",atMap&&!PAD());drawTopo(t);if(S.sus!==r.id&&!atMap)renderHud(t);renderPanel(t);renderRadio(t);renderWorld(t);coach(t);
}
// who leads this pitch (or the next one, between pitches)
function leaderOf(t){const r=t.round,ids=memberIds(t);return ["pre","answer","reveal"].includes(r.phase)?r.leader:ids[(r.id+1)%ids.length];}
// player 1 (who made the team) climbs in red, player 2 in yellow
const lookOf=(t,id)=>memberIds(t).indexOf(id)>0?LOOK.mate:LOOK.me;
const ptag=(t,id)=>"P"+(memberIds(t).indexOf(id)+1);
function renderHud(t){
  const e=t.exp,ids=memberIds(t),me=ids.includes(S.uid)?S.uid:ids[0],pos=posOf(e,me),alt=altOf(e,pos),so=stageOf(e,pos),pid=ids.find(i=>i!==me);
  const gap=pid?pos-posOf(e,pid):0,top=Math.max(...ids.map(i=>posOf(e,i)));
  // a hook that was spent since the last render cracks away
  const lost=S.prevRope!=null&&S.prevRope>e.rope&&S.prevN===e.n?S.prevRope:e.rope;S.prevRope=e.rope;S.prevN=e.n;
  const n=Math.max(MT(e).hooks,e.rope,lost);
  // (each climber's own pitch under their name; the one ahead is framed in red)
  const who=ids.map(id=>{const p=posOf(e,id),s2=stageOf(e,p);return `<div class="who ${pid&&p===top&&gap!==0?"lead":""}"><img class="port" src="${portrait(lookOf(t,id))}" alt=""><div><div class="nm">${ptag(t,id)} ${esc(S.names[id]||nameOf(id))}${id===S.uid?" "+tt("(you)"):""}</div>
    <span class="role belay">${tt("Pitch {i}/{n}",{i:Math.min(s2.i+1,s2.n),n:s2.n})}</span></div></div>`;}).join("");
  const hearts=`<div class="hearts ${lost>e.rope?"spend":""}" title="${tt("Hooks left to clip: a fall stops at the highest hook below you.")}" aria-label="${tt("{n} hooks left",{n:e.rope})}">${e.rope?ICON.hook:ICON.hookUsed}<span class="hlbl">${tt("Hooks")}</span><b>${e.rope}</b></div>`;
  // (the hooks left show on the hook button with the other gear, not up here)
  const html=`<div class="hud-l">${who}</div>
   <div class="hud-r"><div class="stat">${ICON.mtn}<span class="k">${tt("Alt")}</span><span class="v">${fmt(alt)} m</span></div>
     ${pid?`<div class="stat">${ICON.rope}<span class="k">${tt("Gap")}</span><span class="v">${Math.abs(gap)}/${MAX_GAP}</span></div>`:""}
     <div class="stat">${ICON.flag}<span class="k">${tt("Pitch")}</span><span class="v">${Math.min(so.i+1,so.n)}/${so.n}</span></div></div>`;
  if(S.hudHtml!==html){S.hudHtml=html;$("#hud").innerHTML=html;}
}
// seconds left on a question's clock: more than its length during the count before it starts, below zero once it's over
function remaining(r){return (r.startedAt+r.dur*1000-now())/1000;}
const clock=rem=>{const s=Math.max(0,Math.ceil(rem));return `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;};
// the question panel's picture: the mountain being climbed, cut from the map at its own pixel size (the camp while
// the team is still choosing)
function panelArt(t){const m=t.exp.m&&MOUNTAINS[t.exp.m],A=MAPS[m?m.map:currentMap(t)].art.wide,[cx,cy]=m?[A.pins[m.id][0],A.pins[m.id][1]+26]:A.camp;
  const x=Math.max(0,Math.min(A.w-112,cx-56)),y=Math.max(0,Math.min(A.h-88,cy-44));
  return `<div class="qart"><i style="background-image:url('${asset(A.src)}');background-position:${-x}px ${-y}px"></i></div>`;}
// difficulty as filled and empty triangles: k of n (questions and routes out of 4, mountains out of 3)
const tierMarks=(k,n=4)=>`<span class="tier" aria-label="difficulty ${k} of ${n}">${"▲".repeat(k)}<i>${"▲".repeat(n-k)}</i></span>`;
// "Stage 2 · Pitch 3/5": where a pitch sits on the whole climb
const pitchLabel=(e,p)=>{const so=stageOf(e,p);return tt("Stage {s} · Pitch {i}/{n}",{s:so.s+1,i:Math.min(so.i+1,so.n),n:so.n});};

function renderPanel(t){
  const r=t.round,e=t.exp,panel=$("#panel"),mine=S.answers[S.uid];
  const key=[S.mode||"",S.mapView,r.id,r.phase,!!mine,memberIds(t).length,r.phase==="camp"||r.phase==="map"?JSON.stringify(r.votes||{}):"",JSON.stringify(t.stats?.peaks||{}),r.resolvedAt||"",String(r.cut),!!r.scout,!!r.hook,r.phase==="answer"&&now()<r.startedAt,S.sus===r.id,e.chalk,e.scout,e.rope,JSON.stringify(e.up||{}),(e.hooks||[]).join("."),Object.values(S.names).join(",")].join("|");
  if(key===S.panelKey){updateDynamic(t);return;}
  if(S.panelKey&&S.panelKey.split("|")[1]!==String(r.id))S.local={};S.panelKey=key;S.local=S.local||{};
  // a new step of the round starts at its top (on a phone the panel is a sheet that scrolls)
  // (and its parts ease in)
  const step=r.id+"|"+r.phase,same=S.step&&S.step.split("|")[0]===String(r.id)&&S.step.endsWith("|answer")&&r.phase==="reveal";
  // (where the question and its answers sit now, so after the redraw they can glide from there)
  const was=(r.phase==="answer"||r.phase==="reveal")&&S.flipRid===r.id?flipFirst(panel):null;S.flipRid=r.id;
  if(S.step!==step){S.step=step;$("#main").scrollTop=0;panel.classList.remove("enter","cont");void panel.offsetWidth;panel.classList.add(same?"cont":"enter");}
  panel.innerHTML=r.phase==="map"?mapView(t):r.phase==="ready"?readyView(t):r.phase==="pre"?`<p class="note">${tt("Setting off…")}</p>`:r.phase==="answer"?answerView(t,mine):r.phase==="reveal"?revealView(t):r.phase==="camp"?campView(t):summitView(t);
  wirePanel(t);updateDynamic(t);if(was)flipLast(panel,was);
  // the result lands with a sound of its own
  if(r.phase==="reveal"&&S.sus!==r.id&&S.susDone===r.id&&S.stung!==r.id){S.stung=r.id;if(!TV()){const x=r.result?.pl?.[S.uid];buzz(x?.held?"jerk":x?.ok?"right":"wrong");}sfx((TV()?Object.values(r.result?.pl||{}).some(x=>x.ok):r.result?.pl?.[S.uid]?.ok)?"right":"wrong");}
}
/* FLIP: an element that stays from one render to the next (the question, each answer) is measured before and after,
   and eased from its old place to its new one, so nothing jumps when the cards around it change */
function flipFirst(root){const m={};root.querySelectorAll(".qtext,.qopt,.qhead").forEach((e,i)=>{m[(e.dataset.i??"")+e.className.split(" ")[0]+i]=e.getBoundingClientRect().top;});return m;}
function flipLast(root,m){if(RM.matches)return;root.querySelectorAll(".qtext,.qopt,.qhead").forEach((e,i)=>{const k=(e.dataset.i??"")+e.className.split(" ")[0]+i;if(m[k]==null)return;
  const dy=m[k]-e.getBoundingClientRect().top;if(Math.abs(dy)<1)return;e.animate([{transform:`translateY(${dy}px)`},{transform:"none"}],{duration:320,easing:"cubic-bezier(.22,1,.36,1)"});});}
function frameQ(t,main){return `<div class="qwrap">${panelArt(t)}<div class="qmain">${main}</div></div>`;}
function readyView(t){
  const solo=memberIds(t).length<2;
  const m=MT(t.exp);
  return frameQ(t,`<div class="qhead"><span>${tt("Expedition {n}",{n:t.exp.n})} · ${esc(tt(QUIZ_THEME))}</span></div>
   <div class="qtitle">${esc(m.name)}</div>
   <p class="qsub">${tt("From base camp at {a} m to the summit at {b} m, one question per pitch.",{a:fmt(m.alt.base),b:fmt(m.alt.top)})}</p>
   ${solo?`<p class="note">${tt("Your partner joins with the invite link or the code <strong>{code}</strong>. Climbing alone works too.",{code:esc(t.code)})}</p>`:""}
   <div class="actions"><button class="btn rope" id="goBtn">${tt("Start the climb")}</button>${solo?`<button class="btn" id="inviteBtn">${tt("Invite partner")}</button>`:""}</div>`);
}
// where the rope stands between you and your partner, as a tag: level, or how far ahead or behind you are
function gapTag(t){const e=t.exp,pid=partnerId(t);if(!pid)return "";const g=posOf(e,S.uid)-posOf(e,pid),full=Math.abs(g)>=MAX_GAP;
  return `<span class="role ${full?"lead":"belay"}" title="${tt("You're roped together: at most {n} pitches apart.",{n:MAX_GAP})}">${g===0?tt("Level"):g>0?tt("{n} ahead",{n:Math.abs(g)}):tt("{n} behind",{n:Math.abs(g)})}${full?" · "+tt("rope tight"):""}</span>`;}
// the big screen's question: the same, with nothing to press and both climbers' progress under it
function tvAnswerView(t){const r=t.round,q=quizText(quizById(r.qid)),e=t.exp,cut=r.cut||[];
  if(now()<r.startedAt)return frameQ(t,`<div class="qhead"><span>${pitchLabel(e,e.pitch)}</span></div>
   <div class="getready"><div><div class="qtitle">${esc(tt(q.cat))}</div>${tierMarks(q.tier)}</div><div class="count" id="count" aria-hidden="true"></div></div>
   <p class="qsub">${tt("Answer on your phones. Right answers climb; stay within {n} pitches of each other.",{n:MAX_GAP})}</p>`);
  const opts=r.order.map((k,i)=>`<div class="qopt ${cut.includes(i)?"cut":""}"><b>${LETTERS[i]}</b><span>${esc(q.o[k])}</span></div>`).join("");
  return frameQ(t,`<div class="qhead"><span>${pitchLabel(e,e.pitch)} · ${esc(tt(q.cat))}</span><span class="qtime" id="qtime"></span></div>
   <div class="qtext">${esc(q.q)}</div><div class="qopts">${opts}</div>
   ${r.scout?`<div class="hint"><b>${tt("Hint")}:</b> ${esc(q.hint)}</div>`:""}${r.hook?`<div class="hooked">${ICON.hook}<span><b>${tt("{name} clipped a hook at {alt} m.",{name:esc(S.names[r.hookBy]||tt("A climber")),alt:fmt(altOf(e,r.hookAt??e.pitch))})}</b> ${tt("Falls from there or above stop at it.")}</span></div>`:""}
   <div class="qfoot"><span class="note" id="partnerTxt"></span></div><div class="timer"><i id="timerBar"></i></div>`);}
// (the big screen tells each climber's result about them, not to them; the Turkish phrases are already neutral)
const third=s=>LANG!=="en"?String(s):String(s).replace(/\byou were\b/g,"they were").replace(/\bYou keep\b/g,"They keep").replace(/\bYour partner\b/g,"Their partner").replace(/\byou\b/g,"them");
function answerView(t,mine){if(TV())return tvAnswerView(t);
  const r=t.round,q=quizText(quizById(r.qid)),e=t.exp,ids=memberIds(t),solo=ids.length<2,cut=r.cut||[],pos=posOf(e,S.uid),pid=partnerId(t);
  const gap=pid?pos-posOf(e,pid):0,atCap=pos>=capOf(e)&&pid&&gap>0;
  // the count before the clock starts: what the question is about and how hard, so both are ready together
  const pn=esc(nameOf(pid)),brief=solo?tt("Answer right to climb a pitch."):atCap?tt("You're waiting on the ledge for {name}. Help them up: talk it over on the radio.",{name:pn})
    :gap>=MAX_GAP?tt("The rope is tight: you can't climb until {name} catches up. Help them get this one right.",{name:pn})
    :gap<=-MAX_GAP?tt("The rope is tight: {name} can't climb until you catch up.",{name:pn}):tt("Answer right to climb. Stay within {n} pitches of each other.",{n:MAX_GAP});
  if(now()<r.startedAt)return frameQ(t,`<div class="qhead"><span>${pitchLabel(e,pos)}</span>${gapTag(t)}</div>
   <div class="getready"><div><div class="qtitle">${esc(tt(q.cat))}</div>${tierMarks(q.tier)}</div><div class="count" id="count" aria-hidden="true"></div></div>
   ${r.ev?`<div class="wev ${r.ev}"><b>${EVENTS[r.ev].name}</b> ${esc(EVENTS[r.ev].text.split(": ")[1]||"")}</div>`:""}<p class="qsub">${brief}</p>`);
  const sel=mine?mine.choice:S.local.choice;
  const opts=r.order.map((k,i)=>`<button class="qopt ${cut.includes(i)?"cut":""} ${sel===i?"sel":""}" data-i="${i}" ${cut.includes(i)||mine?"disabled":""}><b>${LETTERS[i]}</b><span>${esc(q.o[k])}</span></button>`).join("");
  // the gear, one button each, for either climber at any time while the question is open: a hook, chalk, the scout;
  // each a pixel-art item in a pack slot, its count on the corner and its name below
  const gearImg=k=>`<i class="gslot"><img class="gimg" src="${asset(`assets/ui/gear-${k}.png`)}" alt=""></i>`;
  const hookHere=(e.hooks||[]).includes(pos)&&pos>(e.anchor||0);
  const gear=`<div class="qgear">
    <button class="gbtn ${hookHere?"on":""}" id="hookBtn" aria-label="${hookHere?tt("A hook is clipped here"):tt("Clip a hook here, {n} left",{n:e.rope})}" title="${tt("Clip a hook into the wall where you hang: a fall then stops here, not at the last camp")}" ${canHook(e,S.uid)?"":"disabled"}>${gearImg("hook")}<span>${hookHere?tt("Clipped"):tt("Hook")}</span><b>${e.rope}</b></button>
    <button class="gbtn" id="chalkBtn" aria-label="${tt("Chalk, {n} left",{n:e.chalk})}" title="${tt("Chalk: wipes out two wrong answers")}" ${e.chalk>0&&!r.cut&&r.order.length>3?"":"disabled"}>${gearImg("chalk")}<span>${tt("Chalk")}</span><b>${e.chalk}</b></button>
    <button class="gbtn" id="scoutBtn" aria-label="${tt("Hint, {n} left",{n:e.scout})}" title="${tt("Hint: a clue for this question")}" ${e.scout>0&&!r.scout?"":"disabled"}>${gearImg("hint")}<span>${tt("Hint")}</span><b>${e.scout}</b></button></div>`;
  const hint=r.scout?`<div class="hint"><b>${r.free?tt("Calm spell, a free hint"):tt("Hint")}:</b> ${esc(q.hint)}</div>`:"";
  const ev=r.ev&&r.ev!=="calm"?`<div class="wev ${r.ev}"><b>${EVENTS[r.ev].name}</b> ${esc(EVENTS[r.ev].text.split(": ")[1]||"")}</div>`:"";
  const hkAlt=fmt(altOf(e,r.hookAt??pos)),hooked=r.hook?`<div class="hooked">${ICON.hook}<span><b>${r.hookBy===S.uid?tt("You clipped a hook at {alt} m.",{alt:hkAlt}):tt("{name} clipped a hook at {alt} m.",{name:esc(nameOf(r.hookBy)),alt:hkAlt})}</b> ${(r.hookAt??pos)<=pos?tt("A fall now stops there."):tt("It is above you: it catches you once you are past it.")}</span></div>`:"";
  const tight=!solo&&(gap>=MAX_GAP||atCap)?`<div class="hooked tight">${ICON.rope}<span><b>${atCap?tt("You're at the ledge."):tt("The rope is tight.")}</b> ${tt("You can't climb until {name} catches up.",{name:pn})}</span></div>`:"";
  return frameQ(t,`<div class="qhead"><span>${pitchLabel(e,pos)} · ${esc(tt(q.cat))}</span>${gapTag(t)}<span class="qtime" id="qtime"></span></div>
   <div class="qtext">${esc(q.q)}</div><div class="qopts">${opts}</div>
   ${ev}${hint}${hooked}${tight}
   <div class="qfoot">${gear}${mine?`<div class="wait">${tt("Locked in:")} <strong>${mine.choice==null?tt("no answer"):LETTERS[mine.choice]}</strong></div>`:`<button class="btn rope" id="lockBtn" ${sel==null?"disabled":""}>${tt("Lock in")}</button>`}<span class="note" id="partnerTxt"></span></div>
   <div class="timer"><i id="timerBar"></i></div>`);
}
// how a round went for one climber, in words: [tone, icon, headline, detail]
function outcomeOf(t,id,o){const x=(o.pl||{})[id]||{},e=t.exp,pid=memberIds(t).find(i=>i!==id),you=id===S.uid,mate=pid?esc(you?nameOf(pid):tt("their partner")):"",L=lens(e);
  const where=p=>p===0?tt("base camp"):p===L[0]?tt("Camp I"):L[1]&&p===L[0]+L[1]?tt("Camp II"):(e.hooks||[]).includes(p)?tt("the hook at {alt} m",{alt:fmt(altOf(e,p))}):`${fmt(altOf(e,p))} m`,no=x.none?tt("No answer"):tt("Wrong");
  if(x.held)return ["warn",ICON.rope,tt("Right, but the rope holds you."),tt("{n} pitches ahead is as far as it goes. Wait for {name} to catch up.",{n:MAX_GAP,name:mate})];
  if(x.ok&&x.to>x.from)return ["good",ICON.up,tt("Right! Up a pitch."),tt("Up to {alt} m.",{alt:fmt(altOf(e,x.to))})];
  if(x.ok)return ["good",ICON.tent,tt("Right! Waiting on the ledge."),tt("{name} still has to get here.",{name:mate||tt("Your partner")})];
  if(x.caught)return ["warn",ICON.hook,tt("{no}, but the hook held.",{no}),tt("You keep your height.")];
  if(x.roped)return ["bad",ICON.rope,tt("{no}. The rope caught you.",{no}),tt("Fell to {where}, {n} pitches below {name}.",{where:where(x.to),n:MAX_GAP,name:mate})];
  if(x.hooked)return ["bad",ICON.hook,tt("{no}. Caught by a hook.",{no}),tt("Fell to {where}.",{where:where(x.to)})];
  if(x.to<x.from)return ["bad",ICON.anchor,tt("{no}. Off the wall!",{no}),tt("No hook below you: fell to {where}.",{where:where(x.to)})];
  return ["bad",ICON.anchor,tt("{no}. No way up this time.",{no}),tt("You were already at {where}.",{where:where(x.to)})];}
// what this round earned this climber, under the result (js/climber.js keeps the points)
function ptsLine(t,o){if(typeof roundPts!=="function"||!t.members[S.uid])return "";const g=roundPts(t,S.uid,o),top=o.arrived==="summit"&&t.exp.m&&!t.exp.daily?summitPts(t.exp.m):0;
  if(!g&&!top)return "";return `<p class="ptsgain">${g?tt("+{n} points",{n:g}):""}${g&&top?" · ":""}${top?tt("+{n} for the summit",{n:top}):""}</p>`;}
function revealView(t){
  const r=t.round,o=r.result||{},q=quizText(quizById(r.qid)),e=t.exp,ids=memberIds(t),sus=S.sus===r.id,picks=o.picks||{},mine=(o.pl||{})[S.uid]||{},pid=partnerId(t);
  const atCamp=needsChoice(e)>=0,atTop=!atCamp&&e.pitch>=total(e),canAnchor=false;
  // (for the beat before the result, both answers show as picked, and nothing says yet which was right)
  const opts=r.order.map((k,i)=>{const who=ids.filter(id=>picks[id]===i),tags=who.map(id=>`<em class="${id===S.uid?"lead":"belay"}">${ptag(t,id)}</em>`).join("");
    return `<div class="qopt ${sus?(who.length?"sel":""):i===o.right?"right":who.length?"wrong":""}"><b>${LETTERS[i]}</b><span>${esc(q.o[k])}</span>${tags}</div>`;}).join("");
  const head=`<div class="qhead"><span>${pitchLabel(e,mine.from??e.pitch)} · ${esc(tt(q.cat))}</span>${!sus&&o.jerk?`<span class="jerk">${tt("ROPE JERK!")}</span>`:""}</div>
   <div class="qtext">${esc(q.q)}</div><div class="qopts">${opts}</div>`;
  // (the beat before the result: a word that gives nothing away, and only mentions the rope when it does hold someone)
  if(sus)return frameQ(t,head+`<div class="result wait"><div><b class="dots">${o.jerk?tt("The rope goes tight"):tt("Testing the holds")}</b></div></div>`);
  // (shown as the climb starts, so an arrival is told as the push to it: the scene then shows them getting there)
  const oc=o.arrived==="summit"?["good",ICON.flag,tt("Both right! Up to the summit."),tt("Watch them top out.")]:o.arrived?["good",ICON.tent,tt("Both right! Up to {camp}.",{camp:tt(o.arrived)}),tt("Time to make camp.")]:outcomeOf(t,S.uid,o);
  if(TV()){const rows=o.arrived?`<div class="result ${oc[0]}">${oc[1]}<div><b>${oc[2]}</b><span>${o.arrived==="summit"?tt("The summit is in reach."):tt("Camp tonight.")}</span></div></div>`
      :ids.map(id=>{const c=outcomeOf(t,id,o);return `<div class="result ${c[0]} tvres">${c[1]}<div><b>${ptag(t,id)} ${esc(S.names[id]||tt("Climber"))}: ${third(c[2])}</b><span>${third(c[3])}</span></div></div>`;}).join("");
    return frameQ(t,head+rows+`${q.x?`<p class="fact">${esc(q.x)}</p>`:""}<p class="note">${atCamp?tt("Press Make camp on a phone."):atTop?tt("Press Stand on top on a phone."):`${tt("Next question")}<span id="nextIn"></span>`}</p>`);}
  const other=pid&&!o.arrived?outcomeOf(t,pid,o):null;
  const them=s=>LANG==="en"?s.replace(/ you\b/," them"):s;
  if(!sus)say([oc[2],oc[3],other?`${esc(nameOf(pid))}: ${them(other[2])}`:"",tt("The answer was {a}.",{a:esc(q.o[0])})].filter(Boolean).join(" "),"reveal"+r.id,true);
  return frameQ(t,head+`<div class="result ${oc[0]}">${oc[1]}<div><b>${oc[2]}</b><span>${oc[3]}</span></div></div>
   ${ptsLine(t,o)}
   ${other?`<p class="note mateline"><strong>${esc(nameOf(pid))}:</strong> ${them(other[2])}</p>`:""}
   ${q.x?`<p class="fact">${esc(q.x)}</p>`:""}
   ${reportHtml(r.qid)}
   <div class="actions">${atCamp?`<button class="btn rope" id="nextBtn">${tt("Make camp")}</button>`:atTop?`<button class="btn rope" id="nextBtn">${tt("Stand on top")}</button>`:`<span class="autonext">${tt("Next question")}<span id="nextIn"></span></span>${canAnchor?`<button class="btn ghost" id="anchorBtn" title="${tt("A fall without a hook will drop you no lower than this")}">${tt("Place anchor ({n} left)",{n:e.anchors})}</button>`:""}`}</div>`);
}
// the map's panel: the mountains open on the map being looked at as cards (the climbed ones marked, the next step
// glowing), the picked one's details, the way to set off, and along the bottom the maps: collected, current, locked
const viewMap=t=>{const c=currentMap(t);if(S.mapView==null||S.mapCur!==c){S.mapView=c;S.mapCur=c;}return S.mapView=Math.max(0,Math.min(MAPS.length-1,S.mapView));};
// look at another map: dir -1 or +1 (the painting slides that way)
function lookMap(dir){if(!S.team)return;const v=viewMap(S.team)+dir;if(v<0||v>=MAPS.length)return;S.mapView=v;S.mapSlide=dir;S.mapSlideSeen=dir;S.mapPop=null;sfx("pop");if(typeof MUSIC!=="undefined"&&MUSIC.map)MUSIC.map(v); // (each map has its own piece)
  S.panelKey=null;S.worldKey=null;renderPanel(S.team);renderWorld(S.team);}
// the map's panel: on screens that show the map, nothing (you choose on the map itself); on a phone that's the big
// screen's controller, the next stop(s) as cards, and the way to set off
function mapView(t){if(!PAD())return "";
  const r=t.round,votes=r.votes||{},ids=memberIds(t),mine=votes[S.uid]?.mtn;
  const mi=currentMap(t),M=MAPS[mi],done=mapDone(t,mi),next=done?M.steps.flat():nextOn(t,mi),pick=mapPick(t),m=pick&&MOUNTAINS[pick],can=m&&mayGo(t,pick);
  const card=k=>{const x=MOUNTAINS[k];return `<button class="route mcard ${mine===k?"sel":""}" data-mtn="${k}"><h4 lang="en">${esc(x.name)}</h4>
    <span class="rmeta">${x.final?`${ICON.flag} ${tt("Summit")}`:tt("Stop {i} of {n}",{i:x.step+1,n:M.steps.length})}</span><span class="mfacts">${fmt(x.alt.top)} m · ${x.secs} s · ${tn(x.hooks,"{n} hook","{n} hooks")}</span></button>`;};
  return frameQ(t,`<div class="qhead"><span>${esc(M.name)} · ${tt("Map {i} of {n}",{i:mi+1,n:MAPS.length})}</span></div>
   <p class="qsub">${next.length>1?tt("<b>The trail forks.</b> Choose your path."):tt("<b>Next stop on the trail.</b>")}</p>
   <div class="routes mts">${next.map(card).join("")}</div>
   ${can?`<button class="btn rope" id="setOffBtn">${tt("Set off for {m}",{m:esc(m.name)})}</button>`:m?`<p class="note">${tt("Waiting for your partner to choose {m} too.",{m:esc(m.name)})}</p>`:""}
   ${(t.stats?.daily||{})[dayOf()]?"":`<button class="btn" id="padDaily">${tt("Daily climb: {m}",{m:esc(MOUNTAINS[dailyMtn(dayOf())].name)})}</button>`}`);}
// may this climber set off for k now (alone, leading this choice, or both chose it)?
function mayGo(t,k){const ids=memberIds(t),v=t.round.votes||{},solo=ids.length<2,lead=solo||leaderOf(t)===S.uid||leaderOf(t)===SIM;
  return isOpen(t,k)&&(lead||ids.every(i=>i===S.uid||v[i]?.mtn===k));}
/* the map itself, while the team chooses: one painting filling the whole screen (the part of it the question box
   leaves, when that is a column down the side), a pin on each mountain (its name, its difficulty, who picked it, a
   flag once climbed) and the team's camp at the foot of the trails */
// every map painting, loaded and decoded once (on the first visit to the map), so switching maps never waits on one
const MAPIMG={};
function mapImg(src){let im=MAPIMG[src];if(!im){im=MAPIMG[src]=new Image();im.decoding="async";im.src=asset(src);im.ready=(im.decode?im.decode():Promise.resolve()).catch(()=>{});}return im;}
function preloadMaps(){for(const M of MAPS)for(const sh of ["wide","tall"])mapImg(M.art[sh].src);}
function renderWorld(t){const el=$("#world");if(!el)return;const r=t&&t.round,on=!!(r&&r.phase==="map"&&!PAD());
  // (leaving the map for the climb, it fades away over the scene rather than vanishing in one frame; coming back
  // to it meanwhile just stops the fade)
  const gone=()=>{clearTimeout(S.worldOut);S.worldOut=0;el.classList.remove("leaving");el.hidden=true;el.innerHTML="";S.worldKey=null;S.mapPop=null;MAPFX.stop();};
  if(!on){if(!el.hidden){if(!t||RM.matches)gone();else if(!S.worldOut){el.classList.add("leaving");S.worldOut=setTimeout(gone,300);}}return;}
  if(S.worldOut){clearTimeout(S.worldOut);S.worldOut=0;el.classList.remove("leaving");}
  const votes=r.votes||{},ids=memberIds(t),pk=t.stats?.peaks||{},shape=mapShape(),mi=viewMap(t),key=JSON.stringify([votes,pk,ids,shape,mi,t.stats?.trail||{},S.mapPop,t.look||{},t.stats?.daily||{},S.popTab]);
  if(el.hidden){el.hidden=false;el.classList.remove("in");void el.offsetWidth;el.classList.add("in");preloadMaps();}
  if(S.worldKey!==key){const fresh=S.worldMap!==mi||S.worldShape!==shape;S.worldKey=key;S.worldMap=mi;S.worldShape=shape;
    const M=MAPS[mi],A=M.art[shape],P=A.pins,open=mapOpen(t,mi),done=mapDone(t,mi),next=done||!open?[]:nextOn(t,mi);
    // a banner on each mountain: named where the team has been or can go, "???" further along the trail
    const pin=k=>{const m=MOUNTAINS[k],[x,y]=P[k],op=isOpen(t,k),known=op||climbed(t,k),tags=ids.filter(i=>votes[i]?.mtn===k).map(i=>`<em class="${i===S.uid?"me":""}">${ptag(t,i)}</em>`).join("");
      return `<button class="wpin d${m.diff} ${votes[S.uid]?.mtn===k||S.mapPop===k?"sel":""} ${op?"":"lk"} ${pk[k]?"dn":""} ${next.includes(k)?"nx":""} ${y<A.h*.3?"low":""}" data-mtn="${k}" style="left:${100*x/A.w}%;top:${100*y/A.h}%" ${op&&!TV()?"":"disabled"} aria-label="${esc(known?m.name:tt("Unknown mountain"))}${pk[k]?", "+tt("climbed"):op?", "+tt("next stop"):", "+tt("further along the trail")}">
        <span class="wflag" aria-hidden="true"></span><span class="wplate"><b lang="en">${known?esc(m.name):"???"}</b><small>${m.final?`${ICON.flag} ${tt("Summit")}`:known?tt("Stop {i}",{i:m.step+1}):tt("Ahead")}</small>${known?starRow(starsOf(t,k)):""}${tags?`<span class="wtags">${tags}</span>`:""}</span></button>`;};
    if(fresh||!el.querySelector(".wmap")){
      // (sliding to another map: the old one is kept for a moment as a picture, frozen, and slides away)
      // (only the map on show is kept to slide out: any other left from a quick run of switches goes at once)
      const dir=S.mapSlide||0,old=S.liveMap&&S.liveMap.isConnected?S.liveMap:el.querySelector(".wmap:last-of-type");
      el.querySelectorAll(".wmap").forEach(g=>{if(g!==old)g.remove();});
      const dx0=S.mapDragX||0;S.mapDragX=0;el.querySelector(".wpeek")?.remove();
      // (the slide is the whole transition: neither map keeps the fade-in it came with, which as a CSS animation would
      // override the slide's own fade, so the old map blinked out at once and the new one came in see-through)
      let ghost=null;if(dir&&old&&!RM.matches){ghost=old;ghost.classList.add("wghost");ghost.querySelector(".wpins")?.remove();ghost.style.animation="none";ghost.style.transition="none";ghost.style.transform=`translate3d(${dx0}px,0,0)`;}
      else old?.remove();
      if(!el.querySelector(".wnav"))el.insertAdjacentHTML("beforeend",`<div class="wlock" hidden></div><div class="wtools"></div><div class="wnav"></div><div class="wpop" hidden></div>`);
      const im=mapImg(A.src).cloneNode();im.alt=`A painted map of ${M.name}: six mountains along a winding trail`;
      const box=document.createElement("div");box.className=`wmap ${open?"":"locked"}`;box.dataset.shape=shape;box.dataset.map=mi;box.append(im);
      box.insertAdjacentHTML("beforeend",`<canvas class="wfx" width="${A.w}" height="${A.h}" aria-hidden="true"></canvas><span class="wcamp" style="left:${100*A.camp[0]/A.w}%;top:${100*A.camp[1]/A.h}%">${tt("Camp")}</span><div class="wpins"></div>`);
      el.insertBefore(box,el.querySelector(".wlock"));S.liveMap=box;
      S.mapPan=null;if(!(S.mapPop||"").startsWith("@"))S.mapPop=null;S.mapSlide=0;
      if(ghost){const W=dx0?ghost.offsetWidth:el.getBoundingClientRect().width;box.style.animation="none";box.style.transition="none";box.style.transform=`translate3d(${dir*W+dx0}px,0,0)`;
        const go=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{const ease="transform .5s cubic-bezier(.22,.8,.25,1)";
          box.style.transition=ease;box.style.transform="translate3d(0,0,0)";ghost.style.transition=ease;ghost.style.transform=`translate3d(${-dir*W*.6}px,0,0)`;ghost.style.opacity="0";ghost.style.transitionProperty="transform,opacity";
          setTimeout(()=>{ghost.remove();box.style.transition="";box.style.transform="";},520);}));
        mapImg(A.src).ready.then(go);}
      else{el.classList.remove("in");void el.offsetWidth;el.classList.add("in");}}
    S.liveMap.querySelector(".wpins").innerHTML=M.steps.flat().map(pin).join("");
    // the map's own plate along the bottom: its name and place, the stops climbed, and arrows to the maps either side
    const reached=M.steps.filter(st=>st.some(k=>climbed(t,k))).length,got=M.steps.flat().reduce((a,k)=>a+starsOf(t,k),0);
    el.querySelector(".wnav").innerHTML=`<button class="wnarrow" id="mapPrev" ${mi>0?"":"disabled"} aria-label="${tt("Previous map")}">◀</button>
      <div class="wnplate"><b lang="en" class="${M.name.length>12?"long":""}">${esc(M.name)}</b><small>${tt("Map {i} of {n}",{i:mi+1,n:MAPS.length})} · ${M.label}${done?" · "+tt("Collected"):""}</small><small class="wntheme">${M.theme?tt(M.theme+" questions"):tt("Every kind of question")}</small>
        <span class="wprog" role="progressbar" aria-valuemin="0" aria-valuemax="${M.steps.length}" aria-valuenow="${reached}" aria-label="${tt("{i} of {n} stops",{i:reached,n:M.steps.length})}"><i style="width:${100*reached/M.steps.length}%"></i></span>
        <span class="wpline"><span>${tt("{i}/{n} stops",{i:reached,n:M.steps.length})}</span><span>${ICON.star}${got}/${M.steps.flat().length*3}</span></span>
        <span class="wndots">${MAPS.map((X,k)=>`<i class="${k===mi?"on":""} ${mapDone(t,k)?"dn":mapOpen(t,k)?"op":""}"></i>`).join("")}</span></div>
      <button class="wnarrow" id="mapNext" ${mi<MAPS.length-1?"":"disabled"} aria-label="${tt("Next map")}">▶</button>`;
    if(fresh&&!RM.matches){const pl=el.querySelector(".wnplate"),d=S.mapSlideSeen||0;pl?.animate([{opacity:0,transform:`translateX(${d*14}px)`},{opacity:1,transform:"none"}],{duration:280,easing:"cubic-bezier(.22,1,.36,1)"});}
    el.querySelector("#mapPrev").onclick=()=>lookMap(-1);el.querySelector("#mapNext").onclick=()=>lookMap(1);
    // a map not reached yet: seen through, darker, under a lock
    const lk=el.querySelector(".wlock");lk.hidden=open;if(!open)lk.innerHTML=`<div class="wlplate">${ICON.flag}<b lang="en">${esc(M.name)}</b><span>${tt("Complete {map} to unlock",{map:esc(MAPS[mi-1].name)})}</span></div>`;
    S.liveMap.classList.toggle("locked",!open);
    // (on the big screen the phones choose; it only shows the map)
    if(TV()&&open){lk.hidden=false;lk.innerHTML=`<div class="wlplate tvnote"><b>${tt("Choose on your phones")}</b><span>${next.length>1?tt("The trail forks: pick one of two mountains."):tt("Next stop: {m}",{m:esc(MOUNTAINS[next[0]]?.name||"")})}</span></div>`;lk.classList.add("tv");}else lk.classList.remove("tv");
    el.querySelectorAll(".wpin").forEach(b=>b.onclick=e=>{e.stopPropagation();openPop(b.dataset.mtn);});
    {const tl=el.querySelector(".wtools");tl.classList.toggle("fresh",!!fresh);tl.innerHTML=typeof toolsHtml==="function"?toolsHtml(t):"";if(typeof wireTools==="function")wireTools(tl);}
    renderPop(t,mi,shape);
    MAPFX.set(t,mi,shape,S.liveMap.querySelector(".wfx"),S.liveMap.querySelector("img"));}
  fitWorld();}
// the confirm card on a banner: the mountain, its numbers and what it is, and the way to set off (or to choose it, if
// the partner leads this choice); a tap anywhere else on the map closes it
function openPop(k){if(!S.team||!isOpen(S.team,k)||TV())return;sfx("pop");S.mapPop=S.mapPop===k?null:k;S.worldKey=null;renderWorld(S.team);}
function renderPop(t,mi,shape){const el=$("#world .wpop");if(!el)return;const k=S.mapPop,m=k&&MOUNTAINS[k];
  if(k&&k[0]==="@"&&typeof toolPopHtml==="function"){el.innerHTML=toolPopHtml(t,k);el.hidden=false;el.classList.add("tool");
    el.querySelector(".wpx").onclick=()=>popAway();wireToolPop(el,k);placePop();return;}
  el.classList.remove("tool");
  if(!m||m.map!==mi||!isOpen(t,k)){el.hidden=true;return;}
  const ids=memberIds(t),votes=t.round.votes||{},mine=votes[S.uid]?.mtn===k,go=mayGo(t,k),pid=partnerId(t),theirs=pid&&votes[pid]?.mtn;
  el.innerHTML=`<div class="wphead"><b lang="en">${esc(m.name)}</b><button class="ibtn wpx" type="button" aria-label="${tt("Close")}">${ICON.x}</button></div>
    <small>${m.final?`${ICON.flag} ${tt("Summit of {map}",{map:esc(MAPS[mi].name)})}`:tt("Stop {i} of {n}",{i:m.step+1,n:4})} · ${fmt(m.alt.top)} m</small>
    <p>${esc(m.desc)}</p>
    <div class="wpfacts"><span><b>${m.secs} s</b>${tt("to answer")}</span><span><b>${m.hooks}</b>${tt("hooks a stage")}</span><span>${tierMarks(Math.max(1,Math.min(4,2+m.tier)))}<i>${tt("questions")}</i></span></div>
    <div class="ptabs" role="tablist">${[["stars",tt("Stars")],["all",tt("Fastest")],["week",tt("Week")]].map(([id,n])=>`<button role="tab" data-tab="${id}" class="${(S.popTab||"stars")===id?"on":""}" aria-selected="${(S.popTab||"stars")===id}">${n}</button>`).join("")}</div>
    ${(S.popTab||"stars")==="stars"?`<div class="goals">${GOALS.map(G=>{const w=goalsWon(t,k)&G.b;return `<span class="${w?"on":""}">${w?ICON.star:ICON.starOff}${G.name}</span>`;}).join("")}</div>
    ${climbed(t,k)?`<p class="note">${tt("Climbed {n}×",{n:t.stats.peaks[k].n})}${t.stats.peaks[k].ms?` · ${tt("best {t}",{t:fmtDur(t.stats.peaks[k].ms)})}`:""}</p>`:""}`
    :`<div class="lbbox" id="lbMtn"></div><p class="note">${tt("Fastest three-star ascents (no falls, no hooks), by rope team.")}</p>`}
    ${go?`<button class="btn rope" id="popGo">${tt("Set off")}</button>`:mine?`<p class="note">${tt("Waiting for {name} to choose it too.",{name:esc(nameOf(pid))})}</p>`:`<button class="btn rope" id="popPick">${tt("Choose {m}",{m:esc(m.name)})}</button>${theirs&&theirs!==k?`<p class="note">${tt("{name} chose {m}.",{name:esc(nameOf(pid)),m:esc(MOUNTAINS[theirs].name)})}</p>`:""}`}`;
  el.hidden=false;
  el.querySelector(".wpx").onclick=()=>popAway();
  el.querySelector("#popGo")?.addEventListener("click",()=>{pickMountain(k);chooseMountain(k);S.mapPop=null;});
  el.querySelector("#popPick")?.addEventListener("click",()=>{pickMountain(k);});
  el.querySelectorAll(".ptabs button").forEach(b=>b.onclick=e=>{e.stopPropagation();S.popTab=b.dataset.tab;S.worldKey=null;renderWorld(S.team);});
  const tab=S.popTab||"stars";if(tab!=="stars"&&typeof lbFill==="function")lbFill(el.querySelector("#lbMtn"),tab==="week"?`lbw/${weekOf()}/${k}`:`lb/${k}`,tab==="week"?tt("No three-star ascent this week yet."):tt("No three-star ascent yet. Be the first."));
  placePop();}
// the card eases out (a short fade and drop) before the map forgets it; a tap meanwhile just finishes it
function popAway(){const el=$("#world .wpop");if(!el||el.hidden||RM.matches){S.mapPop=null;S.worldKey=null;if(S.team)renderWorld(S.team);return;}
  if(el.classList.contains("out"))return;el.classList.add("out");
  setTimeout(()=>{el.classList.remove("out");S.mapPop=null;S.worldKey=null;if(S.team)renderWorld(S.team);},140);}
// (next to its banner: below it if there's room, else above; kept on the screen)
function placePop(){const el=$("#world .wpop"),tool=(S.mapPop||"")[0]==="@",b=S.mapPop&&$(tool?`#world .wtool[data-k="${S.mapPop}"]`:`#world .wpin[data-mtn="${S.mapPop}"]`);if(!el||el.hidden||!b)return;
  const W=$("#world").getBoundingClientRect(),r=b.getBoundingClientRect(),w=Math.min(300,W.width-24);el.style.width=w+"px";
  // (never taller than the map below the top bar: on a short screen, a phone on its side, it scrolls inside instead of
  // running off the bottom with its button out of reach)
  el.style.maxHeight=Math.max(160,W.height-76)+"px";el.style.overflowY="auto";const h=el.offsetHeight;
  let x=r.left+r.width/2-w/2-W.left,y=r.bottom+10-W.top;if(y+h>W.height-90)y=r.top-h-10-W.top;
  el.style.left=Math.max(12,Math.min(W.width-w-12,x))+"px";el.style.top=Math.max(64,Math.min(W.height-h-(h<W.height-250?100:12),y))+"px";}
/* ---------- the living map: the trail, the team walking it, and the weather over the painting ----------
   One canvas over the painting, at the painting's own pixels. The trail runs from the camp from stop to stop; where it
   forks it parts at a junction and meets again at the next one. It's drawn as dots of packed earth: gold where the
   team has walked, cream and moving toward the next stop(s), faint further on. The team (two small climbers) stands
   where they last climbed; after a climb, back on the map, they walk the trail to it. Over it all, clouds drift by
   with their shadows on the ground, birds cross now and then, water sparkles (lava glows), and the camp's fire smokes. */
const MAPFX=(()=>{let cv=null,g=null,raf=0,st=null,last=0,T=0,DT=0,TEAM=null;const SURV={};
  // the trails traced along the footpaths painted in each map (art/tools/trails.py), and each climber at map size
  // (six walking frames and a standing one, art/tools/mapart.py)
  const TRAILS={};let trailsIn=false;fetch(asset("assets/maps/trails.json")).then(r=>r.json()).then(j=>{Object.assign(TRAILS,j);trailsIn=true;}).catch(()=>{});
  const MINI={};const mini=c=>{if(!MINI[c]){const im=new Image();im.src=asset(`assets/maps/mini/${c}.png`);MINI[c]=im;}return MINI[c];};
  const trailOf=A=>TRAILS[(Object.values(MAPS).find(M=>M.art.wide===A||M.art.tall===A)||{}).id+"|"+(A.h>A.w?"tall":"wide")]||null;
  // (a polyline, resampled to a point a pixel)
  const dense=pl=>{const o=[];for(let i=0;i+1<pl.length;i++){const [x0,y0]=pl[i],[x1,y1]=pl[i+1],n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)));for(let k=0;k<n;k++)o.push([x0+(x1-x0)*k/n,y0+(y1-y0)*k/n]);}o.push(pl[pl.length-1]);return o;};
  const R=Math.round,hsh=(a,b)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v);};
  // the two little climbers: red beanie and plaid, and orange; o outline, s skin, l/L legs
  const FIG=[[".oooo.","orrrro","ossbso","oRrrRo","ooRRoo",".oLLo.",".oLLo.",".o.o.."],[".oooo.","oyyyyo","osssso","oyYYyo","ooYYoo",".oLLo.",".oLLo.",".o.o.."]];
  const FCOL={o:"#151018",r:"#d33a2c",R:"#8e1c18",s:"#f0c49a",b:"#6a3a1c",y:"#f08a2c",Y:"#b65a14",L:"#2c3f66"};
  function fig(k,step){const rows=FIG[k].slice();if(step)rows[7]=".o..o.";return rows;}
  // (drawn at twice the painting's pixel size, so the team reads at a glance)
  function drawFig(x,y,k,step,flip){const rows=fig(k,step);rows.forEach((row,j)=>[...row].forEach((ch,i)=>{if(ch==="."||!FCOL[ch])return;g.fillStyle=FCOL[ch];g.fillRect(R(x)+((flip?5-i:i)-3)*2,R(y)+(j-8)*2,2,2);}));}
  // the trail as a graph: each edge a curve of points one pixel apart
  function curve(a,b,seed){const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,k=(hsh(seed,3)-.5)*.35*L;
    const cx=mx-dy/L*k,cy=my+dx/L*k,pts=[];const n=Math.max(2,Math.ceil(L));for(let i=0;i<=n;i++){const u=i/n,v=1-u;pts.push([v*v*a[0]+2*u*v*cx+u*u*b[0],v*v*a[1]+2*u*v*cy+u*u*b[1]]);}return pts;}
  // each mountain's stop on the trail: on the ground at its foot, below its peak (the pin)
  function feet(A){const tr=trailOf(A);if(tr)return tr.feet;const F={},tall=A.h>A.w;for(const [k,[x,y]] of Object.entries(A.pins))F[k]=[x,Math.min(A.camp[1]-26,y+A.h*(tall?.2:.3))];return F;}
  const campOf=A=>trailOf(A)?.camp||A.camp;
  function graph(t,M,A){const P=feet(A),S2=M.steps,E=[],cen=ks=>[ks.reduce((a,k)=>a+P[k][0],0)/ks.length,ks.reduce((a,k)=>a+P[k][1],0)/ks.length];
    const pos=posOn(t,M===MAPS[st.mi]?st.mi:0),done=mapDone(t,st.mi),next=done?[]:nextOn(t,st.mi);
    const tr=trailOf(A),add=(a,b,state,from,to)=>{const pl=tr&&tr.e[from+">"+to];E.push({pts:pl?dense(pl):curve(a,b,E.length+7),state,from,to});};
    add(campOf(A),P[S2[0][0]],climbed(t,S2[0][0])?"walked":"open","camp",S2[0][0]);
    for(let k=0;k+1<S2.length;k++){const a=S2[k],b=S2[k+1];
      if(a.length===1&&b.length===1){add(P[a[0]],P[b[0]],climbed(t,b[0])?"walked":next.includes(b[0])?"open":"ahead",a[0],b[0]);continue;}
      const J=tr&&tr.J["J"+k]?tr.J["J"+k].slice():[(cen(a)[0]+cen(b)[0])/2,(cen(a)[1]+cen(b)[1])/2];const jid="J"+k,past=b.some(x=>climbed(t,x));
      for(const x of a)add(P[x],J,climbed(t,x)&&(past||x===pos)?(past?"walked":"open"):"ahead",x,jid);
      for(const y of b)add(J,P[y],climbed(t,y)?"walked":next.includes(y)?"open":"ahead",jid,y);}
    // (each next stop's way up, from its foot to its banner, so the trail visibly reaches where it leads)
    for(const k of next)if(!climbed(t,k)&&P[k]&&A.pins[k]){const pl=tr&&tr.e[k+">"+k];E.push({pts:pl?dense(pl):curve(P[k],[A.pins[k][0],A.pins[k][1]+4],k.length*13),state:"open",from:k,to:k+"^"});}
    // (and for each mountain climbed, its way up from the foot to the summit)
    for(const k of S2.flat())if(climbed(t,k)){const pl=tr&&tr.e[k+">"+k];E.push({pts:pl?dense(pl):curve(P[k],A.pins[k],k.length*13),state:"summit",from:k,to:k});}
    return E;}
  // the route the team walked to reach a stop: camp, then each stop, through the junctions
  function routeTo(E,to){const out=[];let cur=to;for(let guard=0;guard<12&&cur!=="camp";guard++){const e=E.find(e=>e.to===cur&&e.state!=="summit"&&(e.state==="walked"||e.to===to));if(!e)break;out.unshift(e);cur=e.from;}return out;}
  // (the painting is read once, in slices of rows over several frames, so it never holds up an animation)
  function survey(img,done){const c=document.createElement("canvas");c.width=img.naturalWidth;c.height=img.naturalHeight;const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(img,0,0);
    const W=c.width,H=c.height,water=[],lava=[];let y=0;
    const slice=()=>{const n=Math.min(24,H-y),d=x.getImageData(0,y,W,n).data;
      for(let i=0;i<d.length;i+=4){const r=d[i],gg=d[i+1],b=d[i+2],p=y*W+i/4;
        if(gg>150&&b>150&&r<140&&b-r>60)water.push(p);else if(r>200&&gg>60&&gg<200&&b<90&&r-b>140)lava.push(p);}
      y+=n;if(y<H){requestAnimationFrame(slice);return;}
      let glow=null;if(lava.length>200){glow=document.createElement("canvas");glow.width=W;glow.height=H;const gx=glow.getContext("2d"),id=gx.createImageData(W,H);
        for(const p of lava){id.data[p*4]=255;id.data[p*4+1]=210;id.data[p*4+2]=90;id.data[p*4+3]=255;}gx.putImageData(id,0,0);}
      done({water,glow,w:W});};
    slice();}
  function set(t,mi,shape,canvas,img){const M=MAPS[mi],A=M.art[shape];
    const k=mi+"|"+shape,same=st&&st.k===k&&cv===canvas;cv=canvas;g=cv.getContext("2d");g.imageSmoothingEnabled=false;
    if(!same){st={k,mi,shape,A,M,sv:null,clouds:[0,1,2,3].map(i=>({x:hsh(i,1)*A.w,y:A.h*(.04+hsh(i,2)*.3),s:.7+hsh(i,4)*.7,v:3+hsh(i,5)*4})),birds:[],nextBird:2,smoke:[],spark:[],walk:null};
      const go=()=>{const put=sv=>{SURV[img.src]=sv;if(st&&st.k===k)st.sv=sv;};if(SURV[img.src])put(SURV[img.src]);else survey(img,put);};if(SURV[img.src])go();else if(img.complete&&img.naturalWidth)setTimeout(go,560);else img.addEventListener("load",()=>setTimeout(go,560),{once:true});}
    st.t=t;st.E=graph(t,M,A);
    // where the team stands, and (if they've moved since this device last saw the map) the walk there
    const pos=posOn(t,mi),seenKey="mapseen."+S.code+"."+mi,seen=LS.get(seenKey,null),at=pos||"camp";
    if(!st.walk&&seen!==at&&pos&&!RM.matches){const route=routeTo(st.E,pos),from=route.findIndex(e=>e.from===seen),use=from>=0?route.slice(from):route.slice(-1);
      const pts=use.flatMap(e=>e.pts);if(pts.length>1){st.walk={pts,t0:T+.8,dur:Math.min(4.5,.8+pts.length/50)};TEAM={x:pts[0][0],y:pts[0][1],walking:true};}}
    LS.set(seenKey,at);
    st.at=pos?feet(A)[pos]:campOf(A);st.trailsIn=trailsIn;
    if(!raf){last=0;raf=requestAnimationFrame(loop);}}
  function stop(){cancelAnimationFrame(raf);raf=0;st=null;cv=null;TEAM=null;}
  function loop(now){raf=requestAnimationFrame(loop);if(!cv||!cv.isConnected){stop();return;}
    const dt=Math.min(.05,last?(now-last)/1000:.016);if(last&&dt<1/31)return;last=now;T+=dt;DT=dt;
    if(trailsIn&&!st.trailsIn){st.trailsIn=true;st.E=graph(st.t,st.M,st.A);const pos=posOn(st.t,st.mi);st.at=pos?feet(st.A)[pos]:campOf(st.A);}
    draw(dt);fitWorld();}
  function dot(x,y,c,o){g.fillStyle=o;g.fillRect(R(x)-1,R(y)-1,4,4);g.fillStyle=c;g.fillRect(R(x),R(y),2,2);}
  function draw(dt){const {A}=st,W=A.w,H=A.h,calm=RM.matches;g.clearRect(0,0,W,H);
    // cloud shadows on the ground
    for(const c of st.clouds){if(!calm)c.x+=c.v*dt;if(c.x>W+60)c.x=-60;g.fillStyle="rgba(10,20,30,.10)";
      for(let i=0;i<5;i++){const r=R((7+hsh(i,c.s)*6)*c.s);g.beginPath();g.arc(R(c.x+i*9*c.s-18),R(c.y+60+hsh(i,7)*5),r,0,7);g.fill();}}
    // water sparkles, and the lava's glow
    const sv=st.sv;if(sv&&!calm){if(sv.water.length)for(let i=0;i<3;i++){const p=sv.water[(Math.random()*sv.water.length)|0];st.spark.push({x:p%sv.w,y:(p/sv.w)|0,l:.6});}
      st.spark=st.spark.filter(s=>(s.l-=dt)>0);for(const s of st.spark){g.fillStyle=s.l>.3?"#ffffff":"#d8fbff";g.fillRect(s.x,s.y,1,1);if(s.l>.45){g.fillRect(s.x-1,s.y,1,1);g.fillRect(s.x+1,s.y,1,1);}}
      if(sv.glow){g.globalAlpha=.18+.14*Math.sin(T*2.2)+.06*Math.sin(T*5.3);g.globalCompositeOperation="lighter";g.drawImage(sv.glow,0,0);g.globalCompositeOperation="source-over";g.globalAlpha=1;}}
    // the trail, along the painted footpaths. Walked: a pair of boot prints every few steps, pressed into the earth.
    // To the next stop: pale chalk dashes, drifting along toward it. Further on: faint pebbles. Up each mountain
    // climbed: a thin line of gold specks to its top.
    for(const e of st.E){const pts=e.pts,n=pts.length;if(n<6)continue;
      const dir=i=>{const a=pts[Math.max(0,i-2)],b=pts[Math.min(n-1,i+2)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return [dx/l,dy/l];};
      if(e.state==="walked"){for(let i=5,k=0;i<n-4;i+=5,k++){const [x,y]=pts[i],[ux,uy]=dir(i),s2=k%2?1.6:-1.6,px=R(x-uy*s2),py=R(y+ux*s2);
          g.fillStyle="rgba(58,34,16,.82)";g.fillRect(px,py,2,1);g.fillRect(px+(ux>0?1:0),py+1,1,1);g.fillStyle="rgba(255,226,170,.35)";g.fillRect(px,py-1,2,1);}}
      else if(e.state==="open"){const off=calm?0:(T*10)%9;for(let i=6+off;i<n-5;i+=9){const a=pts[R(i)],b=pts[Math.min(n-1,R(i)+3)],tail=Math.min(1,(n-i)/30);
          g.strokeStyle=`rgba(40,24,12,${(.55*tail).toFixed(2)})`;g.lineWidth=3;g.beginPath();g.moveTo(a[0],a[1]+.5);g.lineTo(b[0],b[1]+.5);g.stroke();
          g.strokeStyle=`rgba(255,246,222,${(.95*tail).toFixed(2)})`;g.lineWidth=1.6;g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke();}}
      else if(e.state==="summit"){for(let i=8;i<n-2;i+=7){const [x,y]=pts[i];g.fillStyle="rgba(40,24,10,.5)";g.fillRect(R(x),R(y)+1,2,1);g.fillStyle="#f6c64a";g.fillRect(R(x),R(y),2,1);}}
      // (the trail further on: small pale stones with a dark edge, every few steps, clear on grass, rock and snow)
      else{for(let i=6;i<n-4;i+=6){const [x,y]=pts[i];g.fillStyle="rgba(24,18,14,.6)";g.fillRect(R(x)-1,R(y)-1,3,3);g.fillStyle="rgba(250,240,215,.85)";g.fillRect(R(x),R(y),1,1);}}}
    // the camp's smoke
    if(!calm){if(Math.random()<dt*3)st.smoke.push({x:A.camp[0]+2,y:A.camp[1]-6,l:3});st.smoke=st.smoke.filter(p=>(p.l-=dt)>0);
      for(const p of st.smoke){p.y-=6*dt;p.x+=2.5*dt;g.fillStyle=`rgba(225,225,232,${(.5*p.l/3).toFixed(2)})`;const z=p.l>2?2:3;g.fillRect(R(p.x),R(p.y),z,z);}}
    // the team: walking the trail to their stop, or standing at it
    let tx=st.at[0],ty=st.at[1],walking=false,flip=false;
    if(st.walk){const w=st.walk,k=(T-w.t0)/w.dur;if(k>=1)st.walk=null;else{const u=Math.max(0,k),i=Math.min(w.pts.length-1,R(u*(w.pts.length-1))),q=w.pts[i],q0=w.pts[Math.max(0,i-3)];
      tx=q[0];ty=q[1];walking=u>0;flip=q[0]<q0[0];}}
    TEAM={x:tx,y:ty,walking:!!st.walk};if(!mapOpen(st.t,st.mi)){TEAM=null;return finishDraw(dt);}
    // (one behind the other on the path while they walk, side by side when they stop; a soft shadow under each)
    const ids=memberIds(st.t),c0=typeof charOf==="function"?charOf(st.t,ids[0]):"lumberjack",c1=ids[1]?charOf(st.t,ids[1]):(c0==="woman"?"lumberjack":"woman");
    const who=[[c0,walking?(flip?6:-6):-7],[c1,walking?(flip?-6:6):7]];
    for(const [c,dx] of (flip?who.slice().reverse():who)){const im=mini(c);if(!im.complete||!im.naturalWidth)continue;const fw=im.naturalWidth/7,fh=im.naturalHeight,x=R(tx+dx),y=R(ty);
      g.fillStyle="rgba(10,12,20,.35)";g.fillRect(x-5,y-1,10,2);g.fillRect(x-4,y+1,8,1);
      const f=walking?Math.floor(T*9+(dx>0?3:0))%6:6;g.save();g.translate(x,0);if(walking?flip:dx>0)g.scale(-1,1);
      g.drawImage(im,f*fw,0,fw,fh,-R(fw/2),y-fh+1,fw,fh);g.restore();}
    // (a gold marker bobbing over them while they wait)
    if(!walking){const my=R(ty)-34-(Math.floor(T*2.5)%2)*2;g.fillStyle="#141018";g.fillRect(R(tx)-5,my-1,11,7);g.fillStyle="#f2b233";
      for(let j=0;j<5;j++)g.fillRect(R(tx)-4+j,my+j,9-2*j,1);}
    finishDraw(dt);}
  function finishDraw(dt){const {A}=st,W=A.w,H=A.h,calm=RM.matches;
    // clouds
    for(const c of st.clouds){for(let i=0;i<5;i++){const r=R((7+hsh(i,c.s)*6)*c.s),x=R(c.x+i*9*c.s-18),y=R(c.y+hsh(i,7)*5);
      g.fillStyle="rgba(255,255,255,.78)";g.beginPath();g.arc(x,y,r,0,7);g.fill();g.fillStyle="rgba(200,212,230,.6)";g.fillRect(x-r,y+R(r*.5),r*2,R(r*.4));}}
    // birds
    if(!calm){if((st.nextBird-=dt)<=0){st.nextBird=7+Math.random()*8;const y=H*(.1+Math.random()*.3);for(let i=0;i<3;i++)st.birds.push({x:-10-i*9,y:y+(i%2)*5,v:22});}
      st.birds=st.birds.filter(b=>(b.x+=b.v*dt)<W+12);g.fillStyle="#1a1a26";
      for(const b of st.birds){const up=Math.floor(T*6+b.y)%2,x=R(b.x),y=R(b.y);for(const [dx,dy] of up?[[0,1],[1,0],[2,1],[3,0],[4,1]]:[[0,0],[1,1],[2,1],[3,1],[4,0]])g.fillRect(x+dx,y+dy,1,1);}}}
  return {set,stop,team:()=>st?TEAM:null,dt:()=>DT};})();
// where the map goes: the whole window, or (a phone on its side, where the question box is a column down the left)
// the part beside the box; `vis` is how much of its height the question box leaves uncovered
function mapRect(){const W=innerWidth,H=innerHeight,m=$("#main").getBoundingClientRect(),side=m.width>0&&m.width<W*.7&&m.height>H*.7;
  // (a column down the left on a phone on its side; down the right on a wide screen)
  // (the map still fills the whole window behind the column, so nothing else shows above it; it's framed in the
  // part to the left of it: cw)
  if(side&&m.left>W*.4)return {x:0,y:0,w:W,h:H,vis:H,cw:m.left};
  return side?{x:m.right,y:0,w:W-m.right,h:H,vis:H}:{x:0,y:0,w:W,h:H,vis:m.height>0?Math.max(120,m.top):H};}
function mapShape(){const R=mapRect();return (R.cw||R.w)/R.h<1?"tall":"wide";}
// the painting covers its space, at a whole number of device pixels per painted pixel where that still keeps all
// three mountains in view; it is slid so the mountains sit clear of the top bar and, if it can, the camp stays
// above the question box
function fitWorld(){const el=$("#world"),map=el&&S.liveMap&&S.liveMap.isConnected?S.liveMap:null;if(!map||el.hidden)return;
  if(map.dataset.shape!==mapShape()){S.worldKey=null;if(S.team)renderWorld(S.team);return;}
  const R=mapRect(),mi=+map.dataset.map,M=MAPS[mi].art[map.dataset.shape],dpr=Math.max(1,window.devicePixelRatio||1),bar=$("#bar").getBoundingClientRect().bottom;
  // the painting covers its space at a whole number of device pixels per painted pixel (or just enough to cover)
  const cover=Math.max((R.cw||R.w)/M.w,R.h/M.h),whole=Math.ceil(cover*dpr-1e-6)/dpr,s=whole<=cover*1.35?whole:cover,w=M.w*s,h=M.h*s,snap=v=>Math.round(v*dpr)/dpr;
  // it's centred on what matters now: the next step to climb (else the picked mountain, else the camp), in the part
  // of the screen between the bar and the question box; dragging it moves it from there, within the painting
  // (what it looks at: the team while they walk the trail; then the team and their next stop(s) together if they
  // fit, else the next stop(s); it glides from one to the other)
  const t=S.team,P=M.pins,next=t&&mapOpen(t,mi)&&!mapDone(t,mi)?nextOn(t,mi):[],pick=t&&t.round.votes?.[S.uid]?.mtn,tm=MAPFX.team();
  // (the open part is between the top bar and the controls at the foot of the map: the map's card and its buttons)
  const foot=[...document.querySelectorAll("#world .wnav, #world .wtools")].map(x=>x.getBoundingClientRect()).filter(r=>r.height&&r.top>R.h*.5).reduce((a,r)=>Math.min(a,r.top),R.y+R.vis);
  const top=Math.max(0,bar-R.y),vis=Math.min(R.vis,foot-8)-R.y;
  let pts=next.length?next.map(k=>P[k]):pick&&P[pick]?[P[pick]]:t&&!mapOpen(t,mi)?[[M.w/2,M.h/2]]:[M.camp];
  if(tm&&tm.walking)pts=[[tm.x,tm.y-20]];
  else if(tm){const all=[...pts,[tm.x,tm.y-10]],ys=all.map(q=>q[1]),xs=all.map(q=>q[0]);
    if((Math.max(...ys)-Math.min(...ys))*s+90<=vis-top&&(Math.max(...xs)-Math.min(...xs))*s+60<=(R.cw||R.w))pts=all;}
  const tx=pts.reduce((a,q)=>a+q[0],0)/pts.length,ty=pts.reduce((a,q)=>a+q[1],0)/pts.length,F=S.mapFocus;
  // (eased toward its target, unless the map or its shape just changed)
  // (looking along to another map keeps the height the view is at, so paging through the maps only ever slides
  // sideways; only on the team's own map does the view settle up or down onto its next stop)
  const own=!t||mi===currentMap(t);
  if(!F||F.k!==mi+"|"+map.dataset.shape){S.mapFocus={k:mi+"|"+map.dataset.shape,x:tx,y:F&&F.shape===map.dataset.shape?F.y:ty,shape:map.dataset.shape};}
  else{const k=1-Math.exp(-(MAPFX.dt()||.05)*3.2);F.x+=(tx-F.x)*k;if(own)F.y+=(ty-F.y)*k;}
  const fx=S.mapFocus.x,fy=S.mapFocus.y;
  const pan=S.mapPan&&S.mapPan.k===mi+"|"+map.dataset.shape?S.mapPan:(S.mapPan={k:mi+"|"+map.dataset.shape,x:0,y:0});
  // (it may slide up until its foot meets the question box, which hides what's below)
  pan.x=pan.y=0;const cw=R.cw||R.w;let x=cw/2-fx*s,y=(top+vis)/2+20-fy*s;
  x=Math.min(0,Math.max(R.w-w,x));y=Math.min(0,Math.max(Math.min(R.h,R.vis-R.y)-h,y)); // (the painting still covers the screen down to its foot)
  // (the pan is kept within the painting, so dragging past an edge doesn't build up)
  pan.x=x-(cw/2-fx*s);pan.y=y-((top+vis)/2+20-fy*s);
  Object.assign(el.style,{left:R.x+"px",top:R.y+"px",width:R.w+"px",height:R.h+"px"});
  Object.assign(map.style,{width:w+"px",height:h+"px",left:snap(x)+"px",top:snap(y)+"px"});
  map.classList.toggle("tight",R.w<430);placePins();placePop();}
// the mountains' banners kept clear of everything over the map: inside the screen's edges, off the top bar's
// buttons and the map's controls, and off each other. Each banner is nudged (its own translate, on top of its
// anchoring) the least it takes; the flag stays over its peak, and the banner sits beside it at most.
function placePins(){const w=$("#world"),m=S.liveMap;if(!w||!m)return;const W=innerWidth,H=innerHeight,pad=6;
  const ui=[...document.querySelectorAll("#bar .brand, #bar .team, #bar button:not([hidden]), #bar .acctwrap, #world .wnav, #world .wtools .wtool")].map(x=>x.getBoundingClientRect()).filter(r=>r.width&&r.height);
  // (a banner is its flag and the name plate hanging below it, which lies outside the button's own box)
  const box=el=>{const a=el.getBoundingClientRect(),pl=el.querySelector(".wplate"),b=pl?pl.getBoundingClientRect():a;
    return {left:Math.min(a.left,b.left),right:Math.max(a.right,b.right),top:Math.min(a.top,b.top),bottom:Math.max(a.bottom,b.bottom),width:a.width||b.width};};
  const pins=[...m.querySelectorAll(".wpin")].map(el=>{el.style.translate="";return {el,r:box(el)};}).filter(p=>p.r.width).sort((a,b)=>a.r.top-b.r.top);
  const hit=(a,b)=>a.left<b.right+2&&a.right>b.left-2&&a.top<b.bottom+2&&a.bottom>b.top-2;
  const placed=[];
  for(const p of pins){let dx=0,dy=0;const r=p.r,mv=()=>({left:r.left+dx,right:r.right+dx,top:r.top+dy,bottom:r.bottom+dy});
    if(r.left<pad)dx=pad-r.left;else if(r.right>W-pad)dx=W-pad-r.right;
    // (the nearest clear spot up or down: just above or just below each thing in the way, closest first)
    const obs=[...ui,...placed],q0=mv();if(obs.some(u=>hit(q0,u))){
      const cand=obs.flatMap(o=>[o.top-3-q0.bottom,o.bottom+3-q0.top]).sort((a,b)=>Math.abs(a)-Math.abs(b));
      for(const c of cand){const q={...q0,top:q0.top+c,bottom:q0.bottom+c};if(q.top<pad||q.bottom>H-pad)continue;if(!obs.some(u=>hit(q,u))){dy=c;break;}}}
    p.el.style.translate=dx||dy?`${Math.round(dx)}px ${Math.round(dy)}px`:"";placed.push(mv());}}
// dragging the map (a finger or the mouse) looks around it; a drag never counts as a tap on a pin
{let drag=null;const W=()=>$("#world");
  addEventListener("pointerdown",e=>{const el=W();if(!el||el.hidden||!el.contains(e.target)||e.target.closest(".wpop,.wnav,.wtools"))return;drag={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t0:performance.now(),moved:false,id:e.pointerId};});
  addEventListener("pointermove",e=>{if(!drag||e.pointerId!==drag.id||!S.mapPan)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<6)return;drag.moved=true;
    // (sideways, whatever the map can't pan any further carries the whole painting with the finger, toward the next map)
    drag.x=e.clientX;drag.y=e.clientY;if(Math.abs(e.clientX-drag.x0)<Math.abs(e.clientY-drag.y0)&&!S.mapDragX)return;
    const rest=dx,mi=+((S.liveMap||null)?.dataset.map||0);
    if(Math.abs(rest)>0||S.mapDragX){let d=(S.mapDragX||0)+rest;if((d<0&&mi>=MAPS.length-1)||(d>0&&mi<=0))d*=.35;S.mapDragX=d;dragShow();}});
  // (and the map on that side peeks in beside it, darkened if it's still locked)
  const dragShow=()=>{const m=(S.liveMap||null),w=W();if(!m||!w)return;const d=S.mapDragX||0;m.style.transition="none";m.style.transform=d?`translate3d(${d}px,0,0)`:"";
    const mi=+m.dataset.map,nb=d<0?mi+1:mi-1;let pk=w.querySelector(".wpeek");
    if(!d||nb<0||nb>=MAPS.length||!S.team){pk?.remove();return;}
    const A=MAPS[nb].art[m.dataset.shape],src=mapImg(A.src).src;
    if(!pk||pk.dataset.map!==String(nb)){pk?.remove();pk=document.createElement("img");pk.className="wpeek";pk.alt="";pk.dataset.map=nb;pk.src=src;w.insertBefore(pk,w.firstChild);}
    pk.classList.toggle("locked",!mapOpen(S.team,nb));
    const mw=m.offsetWidth,mh=mw*A.h/A.w,x0=parseFloat(m.style.left)||0,y0=parseFloat(m.style.top)||0;
    Object.assign(pk.style,{width:mw+"px",height:mh+"px",top:y0+"px",left:x0+(d<0?mw:-mw)+"px",transform:`translate3d(${d}px,0,0)`});};
  S.dragShow=dragShow;
  addEventListener("pointerup",e=>{
    // (a quick sideways flick looks at the next or previous map)
    if(drag&&drag.moved){const dx=e.clientX-drag.x0,dy=e.clientY-drag.y0,dd=S.mapDragX||0,W=innerWidth,mi=+((S.liveMap||null)?.dataset.map||0);
      const fl=Math.abs(dx)>90&&Math.abs(dx)>2*Math.abs(dy)&&performance.now()-drag.t0<450,dir=dd<-W*.18||(fl&&dx<0)?1:dd>W*.18||(fl&&dx>0)?-1:0;
      if(dir&&mi+dir>=0&&mi+dir<MAPS.length)setTimeout(()=>lookMap(dir),0);
      else if(dd){const m=(S.liveMap||null),pk=$("#world .wpeek");S.mapDragX=0;
        if(pk){pk.style.transition="transform .35s cubic-bezier(.22,.8,.25,1)";pk.style.transform="translate3d(0,0,0)";setTimeout(()=>pk.remove(),360);}
        if(m){m.style.transition="transform .35s cubic-bezier(.22,.8,.25,1)";m.style.transform="translate3d(0,0,0)";setTimeout(()=>{m.style.transition="";m.style.transform="";},360);}}}
    else if(drag&&S.mapPop&&!e.target.closest(".wpin,.wtool")){popAway();}
    if(drag&&drag.moved){const el=W();if(el){const stop=ev=>{ev.stopPropagation();ev.preventDefault();};el.addEventListener("click",stop,{capture:true,once:true});setTimeout(()=>el.removeEventListener("click",stop,{capture:true}),50);}}drag=null;});
  addEventListener("pointercancel",()=>{drag=null;});
  addEventListener("keydown",e=>{const el=W();if(!el||el.hidden||e.target.closest&&e.target.closest("input,textarea"))return;if(e.key==="ArrowRight")lookMap(1);else if(e.key==="ArrowLeft")lookMap(-1);});
}
addEventListener("resize",()=>fitWorld());
// at camp: a row of cards, the extra gear; each climber's pick is shown under the cards
function campView(t){
  const r=t.round,s=r.stage??needsChoice(t.exp),F=FORKS[s],votes=r.votes||{},ids=memberIds(t),solo=ids.length<2,lead=solo||leaderOf(t)===S.uid||leaderOf(t)===SIM,my=votes[S.uid]||{};
  const who=(part,k)=>ids.filter(i=>votes[i]?.[part]===k).map(i=>esc(nameOf(i))).join(", ")||"&nbsp;";
  const bonus=k=>`<button class="route ${my.bonus===k?"sel":""}" data-part="bonus" data-k="${k}"><h4>${BONUS[k].name}</h4><span>${BONUS[k].desc}</span><span class="votes">${who("bonus",k)}</span></button>`;
  const ready=!!my.bonus,n=stageTiers(t.exp,s+1,"A").length;
  return frameQ(t,`<div class="qhead"><span>${tt(F.camp)} · ${fmt(mAlt(t.exp,s?ALT.c2:ALT.c1))} m</span></div>
   <div class="qtitle">${tt("Rest at {camp}",{camp:tt(F.camp)})}</div>
   <p class="qsub">${tt("Camp is up and your gear is restocked. Pick one extra piece of gear for the {n} pitches to {next}.",{n,next:tt(F.next)})}${solo||TV()?"":" "+(lead?tt("You make the call."):tt("Your partner makes the call."))}</p>
   <div class="clabel">${tt("Extra gear")}</div><div class="routes bonus">${bonus("hook")}${bonus("chalk")}${bonus("scout")}</div>
   ${TV()?`<p class="note">${tt("Choose on your phones.")}</p>`:lead?`<button class="btn rope" id="campBtn" ${ready?"":"disabled"}>${ready?tt("Climb on to {next}",{next:tt(F.next)}):tt("Pick a piece of gear")}</button>`:`<p class="note">${tt("Waiting for your partner to decide.")}</p>`}`);
}
// the end of the expedition: the summit, how the team climbed (a grade in stars, the numbers behind it), and a way
// to tell someone
function summitView(t){const e=t.exp,st=e.run||{},two=memberIds(t).length>1;
  const via=[FORKS[0][e.choice[0]]?.name,FORKS[1][e.choice[1]]?.name].filter(Boolean).map(x=>tt(x)).join(tt(" and "));
  const cell=(k,v)=>`<div class="scell"><b>${v}</b><span>${k}</span></div>`;
  const grade=["",tt("Made it to the top"),tt("A solid climb"),tt("A clean ascent")][ascentStars(st)],g=st.g??goalsOf(st);
  return frameQ(t,`<div class="qhead"><span>${tt("Summit")} · ${fmt(mAlt(e,ALT.top))} m · ${tt("Expedition {n}",{n:e.n})}</span></div>
   <div class="qtitle">${e.daily?tt("Daily climb done!"):tt("Top of {m}!",{m:esc(MT(e).name)})}</div>
   ${e.daily?`<p class="qsub">${esc(MT(e).name)}${st.ms?" · "+fmtDur(st.ms):""}. ${tt("Today's fastest:")}</p><div class="lbbox" id="lbDailyTop"></div>`:""}
   <div class="grade">${stars(st)}<b>${grade}</b>${st.best?`<span class="chip0 new">${tt("New team best")}</span>`:""}</div>
   <div class="goals">${GOALS.map(G=>`<span class="${g&G.b?"on":""}">${g&G.b?ICON.star:ICON.starOff}${G.name}</span>`).join("")}</div>
   ${st.newStars>0&&!e.daily?`<p class="note">${st.newStars===1?tt("A new star on {m}.",{m:esc(MT(e).name)}):tt("{n} new stars on {m}.",{n:st.newStars,m:esc(MT(e).name)})}</p>`:""}
   ${via?`<p class="qsub">${tt("By way of {via}.",{via:esc(via)})}</p>`:""}
   ${st.mapDone!=null?`<div class="result good">${ICON.flag}<div><b>${tt("{map} complete!",{map:esc(MAPS[st.mapDone].name)})}</b><span>${MAPS[st.mapDone+1]?tt("The map joins your collection, and {map} is open.",{map:esc(MAPS[st.mapDone+1].name)}):tt("Every map is in your collection. You've climbed them all.")}</span></div></div>`:""}
   <div class="sgrid">${cell(tt("Right"),`${st.right||0}/${st.q||0}`)}${two?cell(tt("In sync"),st.synced||0)+cell(tt("Rope jerks"),st.jerks||0):""}${cell(tt("Hooks held"),st.slips||0)}${cell(tt("Falls"),st.falls||0)}${st.ms?cell(tt("Time"),fmtDur(st.ms)):""}</div>
   ${TV()?`<p class="note">${tt("Press Back to the map on a phone for another climb.")}</p>`:`<div class="actions"><button class="btn rope" id="newExpBtn">${tt("Back to the map")}</button><button class="btn" id="shareBtn">${tt("Share")}</button></div>`}`);
}
/* The summit card: a picture to share, drawn in the game's own pixel art at 270 by 338 and scaled up 4x (a 1080 by
   1352 portrait, the shape social feeds show whole): the valley below, the snowy top with the team's pennant, both
   climbers cheering on it, the mountain's name, the grade in stars and the numbers, and the game's name. */
function summitCard(t){const e=t.exp,st=e.run||{},m=MT(e),W=270,H=338,c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");g.imageSmoothingEnabled=false;
  // sky, and the valley painting's lower half as the view below
  const sky=g.createLinearGradient(0,0,0,H);sky.addColorStop(0,"#2e5da8");sky.addColorStop(.55,"#8fb8e0");sky.addColorStop(1,"#d9e6f0");g.fillStyle=sky;g.fillRect(0,0,W,H);
  if(ART.valley){const V=ART.valley,sw=V.width,sh=Math.round(sw*(H-150)/W);g.drawImage(V,0,V.height-sh,sw,sh,0,150,W,H-150);}
  // the top: a snowy peak rising from the bottom of the card, its tip in the middle
  const tipX=W>>1,tipY=200;
  for(let y=tipY;y<H;y++){const half=Math.round((y-tipY)*.95+3);for(let x=tipX-half;x<=tipX+half;x++){const d=(x-tipX)/(half||1);
    g.fillStyle=y-tipY<14+Math.abs(d)*6?(d<-.2?"#e8eef4":"#ffffff"):d<-.3?"#7c8698":d<.25?"#9aa4b6":"#5e687a";if(y-tipY>=14+Math.abs(d)*6&&hash(x>>2,y>>2)<.12)g.fillStyle="#4a5262";g.fillRect(x,y,1,1);}}
  // (when the climb is on screen at the summit, as it is when they share, the card shows that very view instead:
  // the real summit, with the team cheering on it)
  if(FX.cv&&FX.focus==="summit"&&FX.exp){const v=document.createElement("canvas");v.width=W;v.height=214;const vg=v.getContext("2d");vg.imageSmoothingEnabled=false;
    const keep=FX.g,shake=FX.shake;FX.g=vg;FX.shake=0;try{paintView(performance.now()/1000,{y:TOPY-14,my:107},R0(W/2-(SX-10)),W,214);}finally{FX.g=keep;FX.shake=shake;}
    g.drawImage(v,0,98);}
  else{
  const F=pennant(15,9,C.red,"summit");g.fillStyle="#0a0d17";g.fillRect(tipX+20,tipY-30,2,32);g.fillStyle="#c7ccd4";g.fillRect(tipX+20,tipY-30,1,32);g.drawImage(F[1],tipX+22,tipY-31);
  [[LOOK.me,-26],[LOOK.mate,4]].forEach(([L,dx],k)=>{const A=L.art,fr=A&&A.ready&&A.clips.cheer?A.clips.cheer[k?5:2]:null;if(!fr)return;const b=boxOf(fr);
    g.drawImage(fr,tipX+dx-((b.x0+b.x1)>>1),tipY+6-b.y1);});}
  // the words: a dark panel at the top
  g.fillStyle="rgba(10,13,23,.82)";g.fillRect(0,0,W,96);g.fillStyle="#f2b233";g.fillRect(0,96,W,2);
  const big=(txt,y,col,k)=>{const w=PF.width(txt)*k,x=(W-w)>>1,cv=document.createElement("canvas");cv.width=PF.width(txt)+2;cv.height=7;
    PF.draw(cv.getContext("2d"),txt,0,0,col,"#05080f");g.drawImage(cv,0,0,cv.width,cv.height,x,y,cv.width*k,cv.height*k);};
  big(tt("SUMMIT!"),10,"#f2b233",4);big(m.name.toUpperCase(),38,"#efe3c4",2); // (a name: English capitals in any language)
  const n=ascentStars(st),sx=(W-3*20)>>1;for(let i=0;i<3;i++){const on=i<n;g.fillStyle=on?"#f2b233":"#4a5262";
    for(const [x,y,w,h] of [[8,0,2,3],[6,3,6,2],[0,5,18,2],[2,7,14,2],[4,9,10,2],[3,11,5,3],[10,11,5,3],[2,14,3,2],[13,14,3,2]])g.fillRect(sx+i*20+x,56+y,w,h);}
  const f=st.falls||0;big(`${tt("{r} OF {q} RIGHT",{r:st.right||0,q:st.q||0})}  ${f===1?tt("1 FALL"):tt("{n} FALLS",{n:f})}${st.ms?"  "+upper(fmtDur(st.ms)):""}`,78,"#c7ccd4",1);
  // the game's name along the bottom
  g.fillStyle="rgba(10,13,23,.82)";g.fillRect(0,H-26,W,26);big("PINNACLE",H-21,"#f2b233",2);big(tt("SAME ROPE. SAME ANSWER."),H-8,"#efe3c4",1);
  const out=document.createElement("canvas");out.width=W*4;out.height=H*4;const og=out.getContext("2d");og.imageSmoothingEnabled=false;og.drawImage(c,0,0,W*4,H*4);return out;}
async function shareSummit(){const t=S.team;if(!t)return;const st=t.exp.run||{},f=st.falls||0;
  const text=tt("We stood on top of {m} ({label}) in Pinnacle: {r} of {q} questions right, {falls}{time}.",{m:MT(t.exp).name,label:MT(t.exp).label.toLocaleLowerCase(LANG),r:st.right||0,q:st.q||0,falls:f===1?tt("1 fall"):tt("{n} falls",{n:f}),time:st.ms?", "+fmtDur(st.ms):""}),url=location.origin+location.pathname;
  // the picture, where the browser can share files (most phones); otherwise it's saved, and the text copied
  let file=null;try{const card=summitCard(t),blob=await new Promise(r=>card.toBlob(r,"image/png"));if(blob)file=new File([blob],"pinnacle-summit.png",{type:"image/png"});}catch(e){}
  if(file&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:"Pinnacle",text:text+" "+url});return;}catch(e){if(e&&e.name==="AbortError")return;}}
  if(navigator.share&&!file){try{await navigator.share({title:"Pinnacle",text,url});return;}catch(e){if(e&&e.name==="AbortError")return;}}
  if(file){const a=document.createElement("a");a.href=URL.createObjectURL(file);a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);}
  try{await navigator.clipboard.writeText(text+" "+url);toast(file?tt("Picture saved, text copied"):tt("Copied, ready to paste"));}catch(e){toast(file?tt("Picture saved"):text);}}

/* the rope radio: messages and quick calls between the two, kept beside the round's answers (answers/<team>/<round>/_talk) */
const talkOf=()=>Object.values(S.answers._talk||{}).filter(m=>m&&m.text).sort((a,b)=>a.at-b.at);
const CALLS=["A?","B?","C?","D?","Not sure","Trust me","Clip a hook","Save it"];
// (a quick call goes over the radio in English and each phone shows it in its own language; typed messages as typed)
const talkText=s=>CALLS.includes(s)?tt(s):s;
// (on the big screen the radio's place holds the way in: the QR code and who is on the rope)
function renderTvJoin(t){const el=$("#radio"),ids=memberIds(t),full=ids.filter(i=>i!==SIM).length>=2,key="tv|"+ids.map(i=>i+(S.online.has(i)?1:0)+S.names[i]).join(",");
  if(S.radioKey===key)return;S.radioKey=key;el.classList.add("tvjoin");el.classList.remove("solo");
  el.innerHTML=`<div class="rhead"><span>${full?tt("On the rope"):tt("Scan to join")}</span><span>${esc(t.code)}</span></div>
    ${full?"":`<div class="tvqr small">${qrHtml(t.code)}</div>`}
    <div class="tvwho">${ids.map(i=>`<span class="climber"><i class="dot ${S.online.has(i)?"on":""}"></i>${ptag(t,i)} · ${esc(S.names[i]||tt("Climber"))}</span>`).join("")}${full?"":`<span class="climber"><i class="dot"></i>${tt("Waiting for a second climber")}</span>`}</div>`;}
function renderRadio(t){if(TV()){renderTvJoin(t);return;}
  const el=$("#radio"),solo=memberIds(t).length<2,key=[t.round.id,solo].join("|");
  if(S.radioKey===key){updateRadio(t);return;}S.radioKey=key;
  el.classList.toggle("solo",solo);el.classList.toggle("open",!!S.radioOpen);
  el.innerHTML=`<div class="rhead"><span>${tt("Rope radio")}</span><span id="rstate"></span><button class="ibtn rclose" id="rclose" type="button" aria-label="${tt("Close the radio")}">${ICON.x}</button></div>
   <div class="rlog" id="rlog"></div>
   ${solo?`<p class="note">${tt("The radio links you to your partner once they've joined.")}</p>`:`<div class="calls">${CALLS.map(c=>`<button class="call" data-c="${esc(c)}">${esc(tt(c))}</button>`).join("")}</div>
   <div class="row"><input type="text" id="rmsg" maxlength="60" autocomplete="off" placeholder="${tt("Say something…")}" aria-label="${tt("Message your partner")}"><button class="btn ghost" id="rsend">${tt("Send")}</button></div>`}`;
  $("#rclose").onclick=()=>toggleRadio(false);
  el.querySelectorAll(".call").forEach(b=>b.onclick=()=>sendTalk(b.dataset.c));
  const inp=$("#rmsg");if(inp){$("#rsend").onclick=()=>{sendTalk(inp.value);inp.value="";};inp.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();sendTalk(inp.value);inp.value="";}};}
  el.querySelector(".rlog").dataset.n="";updateRadio(t);
}
// on a phone the radio is tucked away behind its button in the bar: opening it shows it under the question, and a
// message that comes in while it's shut pops up as a bubble over the climb and leaves a dot on the button
function toggleRadio(open){const el=$("#radio");if(!el)return;S.radioOpen=open??!S.radioOpen;S.unread=0;el.classList.toggle("open",S.radioOpen);
  const bb=$("#rbubble");if(bb)bb.hidden=true;if(S.team)renderBar();
  if(S.radioOpen){const rl=$("#rlog");if(rl)rl.scrollTop=rl.scrollHeight;el.scrollIntoView({block:"nearest"});}}
function bubble(html){const b=$("#rbubble");if(!b)return;b.innerHTML=html;b.hidden=false;clearTimeout(bubble._t);bubble._t=setTimeout(()=>b.hidden=true,4500);}
async function sendTalk(text){text=String(text||"").trim().replace(/\s+/g," ").slice(0,60);if(!text||!S.team)return;
  const r=S.team.round,k=talkOf().filter(m=>m.uid===S.uid).length;
  try{await fb.put(`answers/${S.code}/${r.id}/_talk/${S.uid}_${k}`,{uid:S.uid,text,at:Date.now()});}catch(e){toast(tt("Couldn't send that over the radio."));}}
function updateRadio(t){if(TV()){renderTvJoin(t);return;}const rl=$("#rlog");if(!rl)return;const msgs=talkOf();
  if(rl.dataset.n!==String(msgs.length)){const fresh=msgs.length>(+rl.dataset.n||0);rl.dataset.n=msgs.length;
    rl.innerHTML=msgs.map(m=>`<div class="msg ${m.uid===S.uid?"me":""}"><b>${ptag(t,m.uid)}</b>${esc(talkText(m.text))}</div>`).join("")||`<div class="note">${tt("Nothing on the radio yet.")}</div>`;
    const last=msgs[msgs.length-1];rl.scrollTop=rl.scrollHeight;
    if(fresh&&last&&last.uid!==S.uid){sfx("tug");if(!S.radioOpen){S.unread=(S.unread||0)+1;bubble(`<b>${esc(S.names[last.uid]||ptag(t,last.uid))}</b> ${esc(talkText(last.text))}`);renderBar();}}}
  const pid=partnerId(t),st=$("#rstate");if(st)st.textContent=pid?(S.online.has(pid)?tt("partner online"):tt("partner away")):"";}

// "Report this question": a wrong answer, an unclear question or a typo goes to reports/<question>/<player> for the
// owner to read in the database console; each question is reported once from a device
const repKey=qid=>String(qid||"").replace(/[^A-Za-z0-9:_-]/g,"_").slice(0,60);
const REASONS=[["wrong",tt("Wrong answer")],["unclear",tt("Unclear")],["typo",tt("Typo")]];
function reportHtml(qid){if(!qid)return "";const done=(LS.get("reported",{})||{})[repKey(qid)];
  return `<div class="qreport" data-q="${esc(repKey(qid))}">${done?`<span class="qrep-done">${tt("Reported. Thanks!")}</span>`:`<button class="qrep-open" type="button">${tt("Report this question")}</button>`}</div>`;}
function wireReport(P){const box=P.querySelector(".qreport");if(!box)return;
  box.addEventListener("click",async e=>{const b=e.target.closest("button");if(!b)return;const k=box.dataset.q;
    if(b.classList.contains("qrep-open")){box.innerHTML=`<span>${tt("What's wrong?")}</span>${REASONS.map(([v,l])=>`<button type="button" data-why="${v}">${l}</button>`).join("")}<button type="button" class="qrep-x" aria-label="${tt("Cancel")}">${ICON.x}</button>`;box.querySelector("button")?.focus({preventScroll:true});return;}
    if(b.classList.contains("qrep-x")){box.innerHTML=`<button class="qrep-open" type="button">${tt("Report this question")}</button>`;return;}
    const why=b.dataset.why;if(!why)return;box.innerHTML=`<span class="qrep-done">${tt("Sending…")}</span>`;
    try{await acctWait();const uid=(ACCT.user&&ACCT.user.uid)||(window.TEST&&S.uid);if(!uid)throw 0;await fb.put(`reports/${k}/${uid}`,{why,at:Date.now()});
      const m=LS.get("reported",{})||{};m[k]=why;LS.set("reported",m);box.innerHTML=`<span class="qrep-done">${tt("Reported. Thanks!")}</span>`;}
    catch(err){box.innerHTML=`<span class="qrep-done">${tt("Couldn't send that. Try again later.")}</span>`;}});}

function wirePanel(t){
  const r=t.round,P=$("#panel");wireReport(P);
  P.querySelector("#goBtn")?.addEventListener("click",()=>advance(false));
  P.querySelector("#nextBtn")?.addEventListener("click",()=>advance(false));
  P.querySelector("#anchorBtn")?.addEventListener("click",()=>advance(true));
  P.querySelector("#newExpBtn")?.addEventListener("click",newExpedition);
  P.querySelector("#shareBtn")?.addEventListener("click",shareSummit);
  P.querySelector("#inviteBtn")?.addEventListener("click",invite);
  P.querySelectorAll(".route[data-part]").forEach(b=>b.addEventListener("click",()=>{sfx("pop");campVote(b.dataset.part,b.dataset.k);}));
  P.querySelectorAll(".route[data-mtn]").forEach(b=>b.addEventListener("click",()=>pickMountain(b.dataset.mtn)));
  P.querySelectorAll(".mthumb[data-map]").forEach(b=>b.addEventListener("click",()=>{if(b.disabled)return;S.mapView=+b.dataset.map;sfx("pop");S.panelKey=null;if(S.team){renderPanel(S.team);renderWorld(S.team);}}));
  P.querySelector("#setOffBtn")?.addEventListener("click",()=>{const v=mapPick(t);if(v)chooseMountain(v);});
  P.querySelector("#padDaily")?.addEventListener("click",()=>chooseDaily());
  if(t.round.phase==="summit"&&t.exp.daily&&typeof lbFill==="function")lbFill(P.querySelector("#lbDailyTop"),`lbd/${t.exp.daily}`,tt("You're the first today."));
  P.querySelector("#campBtn")?.addEventListener("click",()=>{const v=(t.round.votes||{})[S.uid];if(v?.bonus)campPick(v.bonus);});
  if(r.phase!=="answer")return;
  P.querySelector("#hookBtn")?.addEventListener("click",()=>{sfx("clip");useHook();});
  P.querySelector("#chalkBtn")?.addEventListener("click",useChalk);
  P.querySelector("#scoutBtn")?.addEventListener("click",useScout);
  P.querySelectorAll(".qopt[data-i]").forEach(b=>b.addEventListener("click",()=>{if(S.answers[S.uid])return;S.local.choice=+b.dataset.i;sfx("pop");buzz("pick");
    P.querySelectorAll(".qopt").forEach(x=>x.classList.toggle("sel",x===b));const l=$("#lockBtn");if(l)l.disabled=false;}));
  P.querySelector("#lockBtn")?.addEventListener("click",()=>{if(S.local.choice!=null&&!S.answers[S.uid]){sfx("lock");buzz("lock");submit({choice:S.local.choice});}});
}
function updateDynamic(t){
  const r=t.round;updateRadio(t);if(r.phase!=="answer"){if(typeof MUSIC!=="undefined")MUSIC.tension(false);return;}
  // the count before the clock starts, a tick for each number
  if(now()<r.startedAt){const c=$("#count"),n=String(Math.ceil((r.startedAt-now())/1000));if(c&&c.textContent!==n){c.textContent=n;sfx("tick");if(!RM.matches)c.animate([{transform:"scale(1.5)",opacity:0},{transform:"scale(1)",opacity:1}],{duration:260,easing:"cubic-bezier(.22,1,.36,1)"});}
    say(tt("Next question in {n} seconds.",{n}),"count"+r.id);return;}
  {const q=quizById(r.qid);if(q)say(`${q.q} ${r.order.map((k,i)=>`${LETTERS[i]}: ${q.o[k]}.`).join(" ")}`,"q"+r.id);}
  const rem=remaining(r),bar=$("#timerBar"),txt=$("#qtime"),ptx=$("#partnerTxt");
  if(typeof MUSIC!=="undefined")MUSIC.tension(rem>0&&rem<=10&&!memberIds(t).every(i=>S.answers[i]));
  if(bar)bar.style.width=Math.max(0,Math.min(100,100*rem/r.dur))+"%";
  if(txt){txt.textContent=clock(rem);txt.classList.toggle("low",rem<=10);}
  if(rem>0&&rem<=10&&!S.answers[S.uid]&&!TV())say(tt("Ten seconds left."),"low"+r.id);
  // the last five seconds tick, for whoever hasn't locked in yet
  const s=Math.ceil(rem);if(rem>0&&s<=5&&(TV()?!memberIds(t).every(i=>S.answers[i]):!S.answers[S.uid])&&S._beep!==r.id+":"+s){S._beep=r.id+":"+s;sfx("tick");buzz("tick");}
  const pid=partnerId(t);
  if(ptx)ptx.textContent=TV()?memberIds(t).map(i=>`${ptag(t,i)} ${S.names[i]||tt("Climber")}: ${S.answers[i]?tt("locked in"):tt("thinking…")}`).join("   ·   "):pid?(S.answers[pid]?tt("{name} is locked in",{name:nameOf(pid)}):tt("{name} is thinking…",{name:nameOf(pid)})):"";
}

/* ============================== FIRST CLIMB TIPS ==============================
   The first time each thing matters, a short tip points at it: the map, the answers and Lock in, the hook, the
   result, the rope, the radio, a camp, a hook clipped. Each shows once on this device (and never on the big screen);
   "Got it" moves on, "Skip tips" turns them all off. They wait for the panel to settle, and never cover the answers. */
const TIPS=[
  {id:"map",when:t=>t.round.phase==="map"&&!PAD()&&mapOpen(t,viewMap(t)),at:"#world .wpin.nx, #world .wnav",text:tt("Tap a mountain's banner to choose it. Use the arrows (or swipe) to see the maps ahead: finish one to unlock the next.")},
  {id:"answer",when:t=>t.round.phase==="answer"&&now()>t.round.startedAt+600&&!S.answers[S.uid],at:"#panel .qopts",text:tt("Tap an answer, then Lock in. Your partner answers too, in secret. Right climbs a pitch; wrong falls.")},
  {id:"hook",when:t=>t.round.phase==="answer"&&now()>t.round.startedAt+600&&!S.answers[S.uid]&&!$("#hookBtn")?.disabled&&S.tipsSeen.has("answer"),at:"#hookBtn",text:tt("Not sure? Clip a hook. It stays in the wall where you are, and a fall stops at it instead of at the last camp.")},
  {id:"result",when:t=>t.round.phase==="reveal"&&S.sus!==t.round.id&&S.susDone===t.round.id,at:"#panel .result",text:tt("Right answers climb, wrong ones fall to the highest hook below you, or the last camp. The next question comes by itself.")},
  {id:"rope",when:t=>{const p=partnerId(t);return p&&t.round.phase==="answer"&&Math.abs(posOf(t.exp,S.uid)-posOf(t.exp,p))>=2;},at:"#panel .qhead .role, #panel .qhead",text:tt("You're roped together: {n} pitches apart is the limit. Get further ahead and the rope holds you until your partner catches up.",{n:MAX_GAP})},
  {id:"radio",when:t=>!!partnerId(t)&&t.round.phase==="answer"&&S.tipsSeen.has("answer"),at:"#radio .calls, #radioBtn, #radio",text:tt("Climbing apart? Talk on the rope radio: quick calls or a message.")},
  {id:"camp",when:t=>t.round.phase==="camp",at:"#panel .routes",text:tt("At camp your gear is restocked. Pick one extra piece of gear for the climb on.")}];
S.tipsSeen=new Set(LS.get("tips",[]));S.tipsOff=LS.get("tipsOff",false);
function coach(t){const el=$("#coach");if(TV()||S.tipsOff||!t){if(el)el.hidden=true;return;}
  if(S.tip&&!S.tip.when(t))S.tip=null; // (the moment passed: the tip goes, and comes back next time)
  if(!S.tip)S.tip=TIPS.find(x=>!S.tipsSeen.has(x.id)&&x.when(t))||null;
  if(!S.tip){if(el)el.hidden=true;return;}
  // (a tip already up is only kept in place; a new one waits half a second for the panel to settle)
  if(S.tipShown===S.tip.id){placeTip(S.tip);return;}
  if(!coach._t)coach._t=setTimeout(()=>{coach._t=0;placeTip(S.tip);},500);}
function placeTip(tip){if(!tip||S.tip!==tip)return;let el=$("#coach"),fresh=false;
  if(!el){el=document.createElement("div");el.id="coach";el.className="coach";el.setAttribute("role","dialog");document.body.appendChild(el);fresh=true;}
  const target=tip.at.split(",").map(s=>$(s.trim())).find(x=>x&&x.getBoundingClientRect().width>0);if(!target){el.hidden=true;return;}
  if(fresh||S.tipShown!==tip.id||!el.querySelector(".cok")){if(S.tipShown!==tip.id)sfx("pop");S.tipShown=tip.id;
    el.innerHTML=`<p>${esc(tip.text)}</p><div class="cact"><button class="linkbtn cskip" type="button">${tt("Skip tips")}</button><button class="btn rope cok" type="button">${tt("Got it")}</button></div><i class="carrow"></i>`;
    el.querySelector(".cok").onclick=()=>{S.tipsSeen.add(tip.id);LS.set("tips",[...S.tipsSeen]);S.tip=null;el.hidden=true;if(S.team)coach(S.team);};
    el.querySelector(".cskip").onclick=()=>{S.tipsOff=true;LS.set("tipsOff",true);S.tip=null;el.hidden=true;};}
  el.hidden=false;
  // it never covers the question: for something in the question panel it sits over the climb, just above the panel
  // (on a phone) or beside the column (on a wide screen), its arrow pointing at the thing; otherwise above or below it
  const r=target.getBoundingClientRect(),M=$("#main").getBoundingClientRect(),inPanel=$("#main").contains(target),side=M.left>innerWidth*.4;
  const w=Math.min(320,innerWidth-24);el.style.width=w+"px";el.classList.remove("below","right","inline");el.querySelector(".carrow").style.cssText="";
  // (with no room above the panel, as on the phone controller, it goes inside the panel just above the thing it's
  // about, pushing the rest down, so it never covers a button)
  if(inPanel&&!side&&M.top-el.offsetHeight-14<=8){el.classList.add("inline");el.style.left=el.style.top=el.style.width="";
    if(target.previousElementSibling!==el)target.parentNode.insertBefore(el,target);return;}
  if(el.parentNode!==document.body)document.body.appendChild(el);
  if(inPanel&&side){const h=el.offsetHeight,x=M.left-w-16,y=Math.max(8,Math.min(innerHeight-h-8,r.top+r.height/2-h/2));
    el.style.left=x+"px";el.style.top=y+"px";el.classList.add("right");el.querySelector(".carrow").style.top=Math.max(12,Math.min(h-24,r.top+r.height/2-y-6))+"px";return;}
  const x=Math.max(12,Math.min(innerWidth-w-12,r.left+r.width/2-w/2));el.style.left=x+"px";const h=el.offsetHeight;
  const anchorTop=inPanel?M.top:r.top,up=anchorTop-h-14>8;
  el.style.top=(up?anchorTop-h-12:Math.min(innerHeight-h-8,r.bottom+12))+"px";el.classList.toggle("below",!up);
  el.querySelector(".carrow").style.left=Math.max(14,Math.min(w-22,r.left+r.width/2-x-6))+"px";}
addEventListener("resize",()=>{if(S.tip)placeTip(S.tip);});
// (from the menu: show the tips again)
function resetTips(){S.tipsSeen=new Set();S.tipsOff=false;LS.set("tips",[]);LS.set("tipsOff",false);S.tip=null;S.tipShown=null;toast(tt("Tips will show again"));if(S.team)coach(S.team);}

// the result's beat is over: the panel shows how it went, at the moment the scene starts to play it
function revealNow(id){if(S.sus===id){S.sus=null;S.susDone=id;if(S.team)render();}}
// a tap on the climb once it has played out goes on to the next question, without waiting for the count
function tapNext(){const t=S.team;if(!t||TV()||!t.members[S.uid])return;const r=t.round;
  if(r.phase!=="reveal"||!r.resolvedAt||r.result?.arrived||S.sus===r.id||S._auto===r.id)return;
  if(typeof DIR!=="undefined"&&(DIR.busy||DIR.q.length))return;
  const menu=$("#menu");if(menu&&!menu.hidden)return;S._auto=r.id;sfx("pop");advance(false);}
/* ============================== TICK ============================== */
// after an ordinary pitch the next question comes by itself, a few seconds after the result (the button counts down
// and still works, and so does a tap on the climb once it has played out; a camp or the summit waits for a press,
// and so does an open menu)
// (the wait before the next question: long enough for the climb to play out at its steady pace, then a few seconds
// to read how it went; a long pitch on a short climb has more holds to it)
function nextAfterMs(t){const o=t.round.result||{},e=t.exp;let n=0;
  if(typeof idxOf==="function")for(const x of Object.values(o.pl||{}))n=Math.max(n,Math.abs(idxOf(e,x.to)-idxOf(e,x.from)));
  const hold=typeof HOLD_MS==="number"?HOLD_MS:650;return Math.max(7000,SUSPENSE_MS+900+n*hold+3500);} // (long enough for the slower climb to finish and the result to be read)
function autoNext(t){const r=t.round,el=$("#nextIn");
  if(r.phase!=="reveal"||!r.resolvedAt||r.result?.arrived||S.sus===r.id){if(el)el.textContent="";return;}
  const left=Math.ceil((r.resolvedAt+nextAfterMs(t)-now())/1000);if(el)el.textContent=left>0?` · ${left}`:"";
  const menu=$("#menu");if(left<=0&&S._auto!==r.id&&!(menu&&!menu.hidden)&&(t.members[S.uid]||TV())){S._auto=r.id;advance(false);}}
let tickN=0;
setInterval(()=>{
  if(++tickN%40===0)updateOnline();
  const t=S.team;if(!t)return;simTick(t);autoNext(t);if(tickN%2===0)coach(t);if(t.round.phase!=="answer"){updateDynamic(t);return;}
  renderPanel(t); // (the count gives way to the question; otherwise this only moves the clock)
  const r=t.round,rem=remaining(r);
  // out of time: whatever is selected is locked in (or no answer)
  if(rem<=0&&!TV()&&!S.answers[S.uid]&&S._autoSent!==r.id){S._autoSent=r.id;submit({choice:S.local.choice??null});}
  const all=memberIds(t).every(id=>S.answers[id]);
  // the pitch's leader judges; the partner steps in if the leader is away or slow
  const mine=TV()||r.leader===S.uid||!t.members[r.leader]||!S.online.has(r.leader)||r.leader===SIM||rem<=-10;
  if((all||rem<=-2)&&mine&&Date.now()-(S._lastTry||0)>2500){S._lastTry=Date.now();tryResolve();}
},250);
