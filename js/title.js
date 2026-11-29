/* ============================== TITLE SCREEN ==============================
   The home screen: a peak over the clouds (assets/title-wide.png 320x180, title-tall.png 180x320) fills the screen; the title, the slogan
   and the menu are pixel art drawn at the painting's own pixel size, so the whole screen reads as one picture. The
   logo is drawn in code (the wordmark with a banded fill, an outline and a 3D edge, the emblem above it, a rope with
   carabiners under it); the slogan and button labels use a small hand-made 5-pixel font. */
const BG_W=384,BG_H=216;

// a 5-pixel-high font: each glyph is five rows of "#" and "."
const PF=(()=>{const g={
  A:".##.|#..#|####|#..#|#..#",B:"###.|#..#|###.|#..#|###.",C:".###|#...|#...|#...|.###",D:"###.|#..#|#..#|#..#|###.",
  E:"####|#...|###.|#...|####",F:"####|#...|###.|#...|#...",G:".###|#...|#.##|#..#|.###",H:"#..#|#..#|####|#..#|#..#",
  I:"###|.#.|.#.|.#.|###",J:"..##|...#|...#|#..#|.##.",K:"#..#|#.#.|##..|#.#.|#..#",L:"#...|#...|#...|#...|####",
  M:"#...#|##.##|#.#.#|#...#|#...#",N:"#..#|##.#|#.##|#..#|#..#",O:".##.|#..#|#..#|#..#|.##.",P:"###.|#..#|###.|#...|#...",
  R:"###.|#..#|###.|#.#.|#..#",S:".###|#...|.##.|...#|###.",T:"###|.#.|.#.|.#.|.#.",U:"#..#|#..#|#..#|#..#|.##.",
  V:"#..#|#..#|#..#|.##.|.##.",W:"#...#|#...#|#.#.#|##.##|#...#",X:"#..#|#..#|.##.|#..#|#..#",Y:"#.#|#.#|.#.|.#.|.#.",
  Q:".##.|#..#|#..#|#.#.|.#.#",Z:"####|..#.|.#..|#...|####",
  0:".#.|#.#|#.#|#.#|.#.",1:".#.|##.|.#.|.#.|###",2:"##.|..#|.#.|#..|###",3:"##.|..#|.#.|..#|##.",4:"#.#|#.#|###|..#|..#",
  5:"###|#..|##.|..#|##.",6:".##|#..|###|#.#|###",7:"###|..#|.#.|.#.|.#.",8:"###|#.#|###|#.#|###",9:"###|#.#|###|..#|##.",
  ".":".|.|.|.|#","!":"#|#|#|.|#","?":"##.|..#|.#.|...|.#."," ":"..|..|..|..|.."};
  // (Turkish capitals: the base letter with a mark two rows above it (dots, a dot, a breve) or one below (a cedilla))
  const MARK={"Ç":["C",null,".#.."],"Ş":["S",null,".#.."],"Ö":["O","#..#",null],"Ü":["U","#..#",null],"İ":["I",".#.",null],"Ğ":["G","#..#",null],
    "Â":["A",".##.",null],"Î":["I",".#.",null],"Û":["U",".##.",null]};
  const rows=s=>s.split("|");
  const up=t=>String(t).toLocaleUpperCase(typeof LANG!=="undefined"&&LANG==="tr"?"tr-TR":"en-GB"),base=ch=>g[ch]||(MARK[ch]&&g[MARK[ch][0]])||g[" "];
  return {width(t){let w=0;for(const ch of up(t)){const r=rows(base(ch));w+=r[0].length+1;}return Math.max(0,w-1);},
    draw(c,t,x,y,col,shadow){for(const pass of shadow?[1,0]:[0]){let cx=x;c.fillStyle=pass?shadow:col;
      for(const ch of up(t)){const r=rows(base(ch)),m=MARK[ch];
        r.forEach((row,j)=>{for(let i=0;i<row.length;i++)if(row[i]==="#")c.fillRect(cx+i+pass,y+j+pass,1,1);});
        if(m){if(m[1])for(let i=0;i<m[1].length;i++)if(m[1][i]==="#")c.fillRect(cx+i+pass,y-2+pass,1,1);
          if(m[2])for(let i=0;i<m[2].length;i++)if(m[2][i]==="#")c.fillRect(cx+i+pass,y+5+pass,1,1);}
        cx+=r[0].length+1;}}}};})();

// a canvas of the given native size, shown scaled up by whole pixels (see titleScale)
function pixCanvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;c.className="pix";c.dataset.w=w;c.dataset.h=h;return c;}

// the title, as in the concept: PINNACLE in thin pixel capitals spaced wide, a line out to each side
const TITLE_G={P:["#####.","#....#","#....#","#####.","#.....","#.....","#.....","#....."],I:["###",".#.",".#.",".#.",".#.",".#.",".#.","###"],
  N:["#....#","##...#","#.#..#","#.#..#","#..#.#","#..#.#","#...##","#....#"],A:["..##..",".#..#.","#....#","#....#","######","#....#","#....#","#....#"],
  C:[".####.","#....#","#.....","#.....","#.....","#.....","#....#",".####."],L:["#.....","#.....","#.....","#.....","#.....","#.....","#.....","######"],
  E:["######","#.....","#.....","#####.","#.....","#.....","#.....","######"]};
function drawTitle(){const word="PINNACLE",gap=5,line=16,sp=7;let w=0;for(const ch of word)w+=TITLE_G[ch][0].length+gap;w-=gap;
  const W=w+2*(line+sp),H=10,c=pixCanvas(W+1,H+1),g=c.getContext("2d");
  const put=(col,dx,dy)=>{g.fillStyle=col;let x=line+sp+dx;for(const ch of word){const G=TITLE_G[ch];G.forEach((r,y)=>{for(let i=0;i<r.length;i++)if(r[i]==="#")g.fillRect(x+i,y+1+dy,1,1);});x+=G[0].length+gap;}
    g.fillRect(dx,5+dy,line,1);g.fillRect(W-line+dx,5+dy,line,1);};
  put("rgba(36,44,104,.45)",1,1);put("#fbf6ec",0,0);return c;}
// the logo: emblem, wordmark, rope and slogan, as one pixel-art picture
const SLOGAN=tt("SAME ROPE. SAME ANSWER.");
async function drawLogo(){
  try{await Promise.race([document.fonts.load('24px "Press Start 2P"'),new Promise(r=>setTimeout(r,1500))]);}catch(e){}
  const word="PINNACLE",FS=24,WW=word.length*FS,sw=PF.width(SLOGAN),W=Math.max(WW+28,sw+4),H=98,c=pixCanvas(W,H),g=c.getContext("2d");
  g.imageSmoothingEnabled=false;
  // the wordmark as a hard-edged mask (the font is drawn, then every half-covered pixel is kept and the rest dropped)
  const m=document.createElement("canvas");m.width=WW;m.height=FS;const mg=m.getContext("2d");
  mg.font=FS+'px "Press Start 2P"';mg.textBaseline="top";mg.fillStyle="#000";mg.fillText(word,0,0);
  const md=mg.getImageData(0,0,WW,FS).data,on=(x,y)=>x>=0&&y>=0&&x<WW&&y<FS&&md[(y*WW+x)*4+3]>128;
  const wx=(W-WW)>>1,wy=48,DEPTH=4;
  // emblem above, its foot tucked behind the letters
  const em=new Image();em.src=asset("assets/emblem.png");await new Promise(r=>{em.onload=em.onerror=r;});
  if(em.width)g.drawImage(em,(W-em.width)>>1,wy-em.height+10);
  // outline around the letters and their 3D edge, then the edge, then the banded face with a lit top edge
  const solid=(x,y)=>{for(let d=0;d<=DEPTH;d++)if(on(x,y-d))return true;return false;};
  g.fillStyle="#1d0c04";
  for(let y=-1;y<FS+DEPTH+1;y++)for(let x=-1;x<=WW;x++){if(solid(x,y))continue;
    if(solid(x-1,y)||solid(x+1,y)||solid(x,y-1)||solid(x,y+1))g.fillRect(wx+x,wy+y,1,1);}
  for(let y=0;y<FS+DEPTH;y++)for(let x=0;x<WW;x++)if(solid(x,y)&&!on(x,y)){g.fillStyle=on(x,y-DEPTH)&&!on(x,y-DEPTH+1)?"#5e2a10":"#8a3f18";g.fillRect(wx+x,wy+y,1,1);}
  const band=y=>y<6?"#fff2c6":y<12?"#ffd86a":y<18?"#f6a93a":"#e27a26";
  for(let y=0;y<FS;y++)for(let x=0;x<WW;x++)if(on(x,y)){g.fillStyle=!on(x,y-1)?"#ffffff":band(y);g.fillRect(wx+x,wy+y,1,1);}
  // the rope: a two-tone twist between two carabiners
  const ry=wy+FS+DEPTH+4,rx0=wx-6,rx1=wx+WW+5;
  for(let x=rx0;x<=rx1;x++){const k=(x-rx0)%4;g.fillStyle=k<2?"#f08a46":"#a9481f";g.fillRect(x,ry,1,1);g.fillStyle=k<2?"#a9481f":"#f08a46";g.fillRect(x,ry+1,1,1);}
  g.fillStyle="#1d0c04";g.fillRect(rx0,ry+2,rx1-rx0+1,1);
  for(const cx of [rx0-4,rx1+1]){const art=[".###.","#...#","#...#","#...#","#...#",".###."];
    art.forEach((row,j)=>{for(let i=0;i<5;i++)if(row[i]==="#"){g.fillStyle=i>2?"#7f8aa3":"#dfe5ef";g.fillRect(cx+i,ry-2+j,1,1);}});}
  // the slogan, pale on a dark drop shadow
  const sx=(W-sw)>>1,sy=ry+9;for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1],[1,1]])PF.draw(g,SLOGAN,sx+dx,sy+dy,"#141c30");
  PF.draw(g,SLOGAN,sx,sy,"#cfeee6");
  return c;
}
// a menu button's label in the pixel font
function labelCanvas(text){const w=PF.width(text),c=pixCanvas(w+1,6),g=c.getContext("2d");PF.draw(g,text,0,0,"#f4e6c4","#05080f");return c;}

/* layout: the logo and the menu are measured in the painting's pixels and given the largest whole-pixel size at
   which they can't touch. Normally the logo sits at the top and the menu below it (stacked); on a short, wide
   screen (a phone on its side) they sit side by side instead. Sizes below are in native pixels. */
const MENU_GAP=5,BTN_H=13,TOP=6,BOTTOM=14,BETWEEN=10,EDGE=16;
function titleScale(){
  const home=document.getElementById("home");if(!home)return;const W=innerWidth,H=innerHeight,tall=H>=W;
  // (the painting for the screen's shape: tall on a phone held upright, wide otherwise)
  const bg=document.getElementById("menubg"),src=asset(tall?"assets/title-tall.png":"assets/title-wide.png");if(bg&&bg.dataset.src!==src){bg.dataset.src=src;bg.src=src;}
  const t=home.querySelector(".tlogo canvas");if(t){const k=Math.max(2,Math.floor(Math.min(W*.82/t.width,H*.075/t.height)));t.style.width=t.width*k+"px";t.style.height=t.height*k+"px";}
  // (the menu sits over the clouds, below the peak: lower on a tall screen, where the peak takes the upper middle)
  home.style.setProperty("--mtop",tall?"44%":"41%");}
addEventListener("resize",()=>titleScale());

// the title screen; items are [{id,label}], and onPick(id) opens that part of the menu
let HOME_N=0;
async function showHome(items,onPick){
  const n=++HOME_N;document.body.classList.add("home");
  let home=document.getElementById("home");
  if(!home){home=document.createElement("div");home.id="home";document.body.appendChild(home);
    const bg=document.createElement("img");bg.id="menubg";bg.alt="";document.querySelector(".scene").appendChild(bg);
    bg.addEventListener("load",()=>{bg.classList.add("in");if(document.body.classList.contains("home"))TFX.start(bg);afterBoot(()=>{const h=document.getElementById("home");if(h)requestAnimationFrame(()=>h.classList.add("ready"));});});}
  home.hidden=false;home.innerHTML=`<div class="tlogo" role="img" aria-label="Pinnacle. ${SLOGAN.toLocaleLowerCase(LANG)}"><div class="tslogan">${SLOGAN}</div></div><nav class="pmenu" aria-label="${tt("Main menu")}"></nav>`;
  home.querySelector(".tlogo").prepend(drawTitle());
  // the climber's rank and points in the corner, with the way to the next rank; a tap opens the profile
  if(typeof profPoints==="function"){const pts=profPoints(profile()),R=rankOf(pts);
    home.insertAdjacentHTML("beforeend",`<button class="rankchip" type="button" aria-label="${esc(tt("{rank}, {n} points. Open your profile",{rank:tt(R.name),n:pts}))}"><b>${esc(tt(R.name))}</b><span>${esc(tt("{n} pts",{n:pts.toLocaleString(LANG==="tr"?"tr-TR":"en-GB")}))}</span><i><u style="width:${Math.round(R.k*100)}%"></u></i></button>`);
    home.querySelector(".rankchip").onclick=()=>{sfx("pop");if(typeof openProfile==="function")openProfile();};}
  const nav=home.querySelector(".pmenu");
  for(const it of items){const b=document.createElement("button");b.className="pbtn";b.dataset.id=it.id;b.setAttribute("aria-label",it.label);
    b.textContent=it.label;if(it.sub){const s=document.createElement("small");s.className="psub";s.textContent=it.sub;b.appendChild(s);b.setAttribute("aria-label",it.label+". "+it.sub);}nav.appendChild(b);
    b.onclick=()=>{sfx("pop");nav.querySelectorAll(".pbtn").forEach(x=>x.setAttribute("aria-current",x===b));onPick(it.id);};}
  titleScale();
  // browsers start sound only on a tap: until the music plays, a small hint invites one; when the theme starts, the
  // logo takes its first downbeat
  if(!home.querySelector(".taphint")&&!(SND.ctx&&SND.ctx.state==="running")&&SND.on&&(typeof MUSIC==="undefined"||MUSIC.on))
    home.insertAdjacentHTML("beforeend",`<div class="taphint" aria-hidden="true">♪ ${tt("Tap anywhere for music")}</div>`);
  // (the menu's items rise in one after another, once the painting is there; seen before, straight away)
  nav.querySelectorAll(".pbtn").forEach((b,i)=>b.style.setProperty("--i",i));
  const bg=document.getElementById("menubg");if(bg&&bg.complete&&bg.naturalWidth){bg.classList.add("in");TFX.start(bg);afterBoot(()=>home.classList.add("ready"));}
  setTimeout(()=>afterBoot(()=>{home.classList.add("ready");document.getElementById("menubg")?.classList.add("in");}),1500);
}
// the title theme's first downbeat: the logo flashes and bounces on it, and the music hint goes
addEventListener("music:start",e=>{const h=document.getElementById("home");if(!h)return;h.querySelector(".taphint")?.classList.add("gone");
  if(e.detail.id!=="title"||RM.matches)return;setTimeout(()=>{const l=h.querySelector(".tlogo");if(!l)return;l.classList.remove("hit");void l.offsetWidth;l.classList.add("hit");},e.detail.ms);});
// the menu steps aside for a panel (the painting stays), or the title screen goes away for the climb
// (a screen that opens over the title, such as the profile or the climber select: the menu and logo step aside as
// it comes in, and come back only once it has gone, so the two never show through each other; with a lobby panel
// still open underneath, they stay away)
// (returns whether the menu was on show, so the screen opening knows to wait for it to go)
function homeAside(on){if(!document.body.classList.contains("home"))return false;const m=document.getElementById("main"),h=document.getElementById("home");
  if(on){const shown=!!h&&!h.hidden&&!h.classList.contains("away");homeMenu(false);return shown;}
  if(!m||m.hidden)homeMenu(true);return false;}
// (the title's entrance plays once the loading screen has lifted, so it is seen, not hidden behind it)
function afterBoot(fn){const up=()=>{const b=document.getElementById("boot");return !b||b.classList.contains("out");};
  if(up())return fn();const iv=setInterval(()=>{if(up()){clearInterval(iv);setTimeout(fn,RM.matches?0:200);}},40);}
function homeMenu(on){const h=document.getElementById("home");if(!h)return;h.classList.toggle("away",!on);
  if(on)h.querySelectorAll(".pbtn").forEach(x=>x.removeAttribute("aria-current"));}
function hideHome(){HOME_N++;TFX.stop();document.body.classList.remove("home");const h=document.getElementById("home");if(h){h.hidden=true;h.innerHTML="";}}

/* ---------- the painting comes alive: one transparent canvas at the painting's own pixels, laid exactly over it
   (as object-fit:cover places it), so everything drawn is in the same big pixels. The summit flag flutters, snow
   blows off the peak in the wind, the sea of clouds slowly drifts (soft puffs that move only where the painting has
   cloud, so they pass behind the cliff and the climber) and small flocks of birds cross the sky, one already on its
   way when the screen opens, near ones larger and quicker than far ones, each bird beating its wings in its own time
   and gliding now and then. Light snow drifts down across the whole scene on the summit's wind, near flakes quicker
   than far ones; thin high clouds slide across the sky behind the peak; the pines' tops sway a pixel in the gusts;
   and the climber on the cliff breathes out little clouds in the cold. With reduced motion nothing runs. ---------- */
const TFX=(()=>{
  let cv=null,g=null,img=null,raf=0,last=0,t=0,W=0,H=0,flag=null,peak=null,mask=null,src=null,rims=[],wisps=[],snow=[],birds=[],nextBird=0,
    sky=null,streaks=[],flakes=[],trees=[],face=null,breath=[],nextBreath=2,team=null,stars=[];
  const rnd=(a,b)=>a+Math.random()*(b-a);
  function place(){if(!cv||!img||!img.naturalWidth)return;const r=img.getBoundingClientRect(),s=Math.max(r.width/W,r.height/H),
      cs=getComputedStyle(img).objectPosition.split(" ").map(v=>parseFloat(v)/100),px=isNaN(cs[0])?.5:cs[0],py=isNaN(cs[1])?.7:cs[1];
    Object.assign(cv.style,{left:r.left+(r.width-W*s)*px+"px",top:r.top+(r.height-H*s)*py+"px",width:W*s+"px",height:H*s+"px"});}
  // read the painting once: the flag's cloth, the summit, which pixels are cloud, and the cloud colours
  function survey(){const c=document.createElement("canvas");c.width=W;c.height=H;const sg=c.getContext("2d");sg.drawImage(img,0,0);
    const d=sg.getImageData(0,0,W,H).data,at=(x,y)=>{const i=(y*W+x)*4;return [d[i],d[i+1],d[i+2],d[i+3]];};
    // the flag: the red pixels high up; the pole is the dark column at its left
    let fx0=W,fx1=-1,fy0=H,fy1=-1;for(let y=0;y<H*.45;y++)for(let x=0;x<W;x++){const [r,gg,b]=at(x,y);if(r>150&&gg<120&&b<120&&r-gg>60){fx0=Math.min(fx0,x);fx1=Math.max(fx1,x);fy0=Math.min(fy0,y);fy1=Math.max(fy1,y);}}
    flag=null;if(fx1>=0&&fx1-fx0<12&&fy1-fy0<10){const cloth=[];for(let y=fy0;y<=fy1;y++)for(let x=fx0;x<=fx1;x++){const p=at(x,y);if(p[0]>110&&p[0]-p[2]>30)cloth.push([x,y,p]);}
      const sky=at(Math.min(W-1,fx1+3),fy0);flag={x0:fx0,x1:fx1,y0:fy0,y1:fy1,cloth,sky};}
    // the summit: the first bright, snowy pixel from the top under the flag
    peak=null;const cx=flag?flag.x0-1:W>>1;for(let y=flag?flag.y1:0;y<H*.6&&!peak;y++)for(let x=cx-3;x<=cx+3;x++){const [r,gg,b]=at(x,y);if(r>215&&gg>215&&b>215){peak={x,y};break;}}
    // cloud: light lavender-to-cream pixels below the mountain's foot; the warm, brightest of them are the sunlit rims
    src=d;mask=new Uint8Array(W*H);rims=[];const top=Math.floor(H*(H>W?.36:.52));
    for(let y=top;y<H;y++)for(let x=0;x<W;x++){const [r,gg,b]=at(x,y),l=(r+gg+b)/3;
      if(l>165&&b>=gg-6&&r>=gg-40&&!(b>235&&gg<215))mask[y*W+x]=1;
      if(r>238&&gg>228&&b<230&&r>=b+12)rims.push(x,y);}
    wisps=[];const n=H>W?7:8;for(let k=0;k<n;k++)wisps.push(newWisp(rnd(0,W)));
    // the rope team on the cliff: where each climber's boots stand in this painting (the leader at the edge, looking
    // up at the peak, the second a few steps behind); the breath leaves the leader's face
    team=W>H?{lead:[72,123],second:[57,123]}:{lead:[46,272],second:[30,272]};face={x:team.lead[0]+4,y:team.lead[1]-19};
    // the sky: per column, the run of pixels from the top in the sky's own band colours (sampled down both edges
    // above the clouds), so streaks of high cloud are drawn only there and pass behind the peak
    {const S=new Set(),key=(x,y)=>{const c=at(x,y);return c[0]<<16|c[1]<<8|c[2];},top=Math.floor(H*(H>W?.36:.52));
      for(let y=0;y<top;y++){S.add(key(W-1,y));S.add(key(W-3,y));if(y<top*.4)S.add(key(Math.floor(W/2),y));}
      sky=new Uint8Array(W*H);for(let x=0;x<W;x++)for(let y=0;y<top;y++){if(!S.has(key(x,y)))break;sky[y*W+x]=1;}}
    streaks=[];for(let k=0;k<3;k++)streaks.push(newStreak(rnd(0,W)));
    // the pines: the dark runs of their crowns, row by row, left of the climber and above the cliff (the top half of
    // each tree, which is what sways)
    trees=[];{const dark=(x,y)=>{const [r,gg,b]=at(x,y);return (r+gg+b)/3<100&&b>=r;},xr=team?team.second[0]-7:Math.floor(W*.2);let cliff=H,top=-1;
      for(let y=Math.floor(H*.2);y<H;y++){let n=0;for(let x=0;x<xr;x++)if(dark(x,y))n++;if(n>=xr*.98){cliff=y;break;}if(n&&top<0)top=y;}
      if(top>=0){const bot=top+Math.floor((cliff-top)*.55);for(let y=top;y<bot;y++){let x=0;while(x<xr){if(!dark(x,y)){x++;continue;}let e=x;while(e+1<xr&&dark(e+1,y))e++;
        if(x>0&&e<xr-1)trees.push({y,a:x,b:e,f:1-(y-top)/(bot-top),px:Array.from({length:e-x+1},(_,i)=>at(x+i,y)),l:at(x-1,y),r:at(e+1,y)});x=e+1;}}}}
    // stars: scattered over the open sky, each with its own brightness and twinkle
    stars=[];if(sky)for(let k=0;k<W*H/260;k++){const x=Math.floor(Math.random()*W),y=Math.floor(Math.random()*H*.5);if(sky[y*W+x])stars.push({x,y,b:.4+Math.random()*.6,v:1+Math.random()*2.5,p:Math.random()*6});}
    flakes=[];const nf=Math.round(W*H/1500);for(let k=0;k<nf;k++)flakes.push(newFlake(true));}
  function newStreak(x){return {x,y:Math.floor(rnd(H*(H>W?.06:.08),H*(H>W?.3:.42))),len:Math.floor(rnd(22,46)),v:rnd(1.2,2.6)};}
  // a snowflake: far ones small, pale and slow; near ones bright and quicker; all carried right by the wind
  // the light at an hour of the day (hours 0–24, blended between these marks; ?tod=night|dawn|day|dusk to try one)
  const TOD=[[0,"8,12,48",.62,"20,26,70",.5,1,1],[4.6,"8,12,48",.6,"20,26,70",.48,1,.9],[6.2,"90,90,170",.18,"255,150,110",.28,.1,0],[8.5,"0,0,0",0,"0,0,0",0,0,0],
    [17,"0,0,0",0,"0,0,0",0,0,0],[19,"80,60,140",.25,"255,120,70",.32,0,0],[20.6,"20,20,70",.5,"90,50,110",.4,.6,.3],[22,"8,12,48",.62,"20,26,70",.5,1,1],[24,"8,12,48",.62,"20,26,70",.5,1,1]];
  const FORCE={night:1,dawn:6.4,day:12,dusk:19.2}[(/[?&]tod=(\w+)/.exec(location.search)||[])[1]];
  function light(){const d=new Date(),h=FORCE??(d.getHours()+d.getMinutes()/60);let i=0;while(i<TOD.length-2&&h>=TOD[i+1][0])i++;
    const A=TOD[i],B=TOD[i+1],k=Math.max(0,Math.min(1,(h-A[0])/(B[0]-A[0]))),mix=(a,b)=>a.split(",").map((v,j)=>Math.round(+v+(+b.split(",")[j]-v)*k)).join(","),l=(a,b)=>a+(b-a)*k;
    // (a clear colour fades by its alpha alone, so day never tints toward black)
    const c1=A[2]===0?B[1]:B[2]===0?A[1]:mix(A[1],B[1]),c2=A[4]===0?B[3]:B[4]===0?A[3]:mix(A[3],B[3]);
    return {c1,a1:l(A[2],B[2]),c2,a2:l(A[4],B[4]),stars:l(A[5],B[5]),aurora:l(A[6],B[6])};}
  // the small climbers of the map (seven frames each: six walking, the seventh standing), drawn with their boots on spot
  const MINI={};function miniAt(c){if(!MINI[c]){const im=new Image();im.src=typeof asset==="function"?asset(`assets/maps/mini/${c}.png`):`assets/maps/mini/${c}.png`;MINI[c]=im;}return MINI[c];}
  function drawMini(im,[x,y],f){if(!im.complete||!im.naturalWidth)return;const fw=im.naturalWidth/7,fh=im.naturalHeight;g.drawImage(im,f*fw,0,fw,fh,Math.round(x-fw/2),y-fh+1,fw,fh);}
  function newFlake(any){const far=Math.random()<.6;return {x:rnd(-20,W),y:any?rnd(0,H):-2,far,vy:far?rnd(4,7):rnd(9,15),vx:far?rnd(2,4):rnd(5,9),ph:rnd(0,6)};}
  function newWisp(x){return {x,y:Math.floor(rnd(H*(H>W?.42:.58),H*.97)),len:rnd(16,34)*(H>W?.75:1),v:rnd(1.5,3)*(Math.random()<.5?1:-1),th:Math.random()<.5?2:1};}
  const nz=(i,s)=>{const v=Math.sin(i*12.9898+s*78.233)*43758.5453;return v-Math.floor(v);};
  function draw(dt){t+=dt;g.clearRect(0,0,W,H);
    // thin streaks of high cloud sliding across the sky, behind the peak: the sky lifted toward white, tapered
    if(sky)for(const s of streaks){s.x+=s.v*dt;if(s.x>W+4)Object.assign(s,newStreak(-s.len-4));
      for(let k=0;k<s.len;k++){const x=Math.round(s.x+k),f=k/s.len,rows=f>.18&&f<.82?2:1;
        for(let j=0;j<rows;j++){const y=s.y+j;if(x<0||x>=W||!sky[y*W+x])continue;const i=(y*W+x)*4,m=f>.3&&f<.7?.34:.2;
          g.fillStyle=`rgb(${src[i]+(255-src[i])*m|0},${src[i+1]+(255-src[i+1])*m|0},${src[i+2]+(255-src[i+2])*m|0})`;g.fillRect(x,y,1,1);}}}
    // the pines' crowns lean a pixel downwind in the gusts and back, the very tops most
    {const gust=Math.sin(t*.9)*.6+Math.sin(t*2.3+1)*.25+Math.sin(t*.37)*.35;
      for(const r of trees){const o=Math.round(gust*1.4*r.f);if(!o)continue;
        for(let i=0;i<r.px.length;i++){const c=r.px[i];g.fillStyle=`rgb(${c[0]},${c[1]},${c[2]})`;g.fillRect(r.a+i+o,r.y,1,1);}
        const bg=o>0?r.l:r.r;g.fillStyle=`rgb(${bg[0]},${bg[1]},${bg[2]})`;
        for(let k=0;k<Math.abs(o);k++)g.fillRect(o>0?r.a+k:r.b-k,r.y,1,1);}}
    // sunlight slowly sweeping along the cloud tops: rim pixels brighten as a broad, slanted band passes over them
    g.fillStyle="#fffdf1";for(let i=0;i<rims.length;i+=2){const x=rims[i],y=rims[i+1],v=Math.sin(x*.045+y*.03-t*.5);if(v>.82)g.fillRect(x,y,1,1);}
    // thin streaks of mist drifting through the cloud sea, in the clouds' own colours lifted a little, only over cloud
    for(const w of wisps){w.x+=w.v*dt;if(w.x<-w.len-4||w.x>W+w.len+4)Object.assign(w,newWisp(w.v>0?-w.len-2:W+w.len+2),{v:w.v});
      for(let k=0;k<w.len;k++){const x=Math.round(w.x+k),f=k/w.len,rows=(f>.2&&f<.8)?w.th:1;
        for(let j=0;j<rows;j++){const y=w.y+j;if(x<0||x>=W||!mask[y*W+x])continue;const i=(y*W+x)*4,m=.42;
          g.fillStyle=`rgb(${src[i]+(255-src[i])*m|0},${src[i+1]+(253-src[i+1])*m|0},${src[i+2]+(246-src[i+2])*m|0})`;g.fillRect(x,y,1,1);}}}
    // the summit flag, rippling in the wind: the cloth redrawn with each column lifted or dropped a pixel in a wave
    if(flag){const f=flag;g.fillStyle=`rgb(${f.sky[0]},${f.sky[1]},${f.sky[2]})`;g.fillRect(f.x0+1,f.y0-1,f.x1-f.x0+2,f.y1-f.y0+3);
      for(const [x,y,c] of f.cloth){if(x===f.x0)continue;const k=x-f.x0,dy=Math.round(Math.sin(t*7-k*1.1)*(k/(f.x1-f.x0+1))*1.2);g.fillStyle=`rgb(${c[0]},${c[1]},${c[2]})`;g.fillRect(x,y+dy,1,1);}
      for(const [x,y,c] of f.cloth)if(x===f.x0){g.fillStyle=`rgb(${c[0]},${c[1]},${c[2]})`;g.fillRect(x,y,1,1);}}
    // snow blown off the summit, streaming away downwind and thinning out
    if(peak){if(Math.random()<dt*14)snow.push({x:peak.x+rnd(-1,2),y:peak.y+rnd(0,4),vx:rnd(8,16),vy:rnd(-1.5,1.5),life:0,max:rnd(1.4,2.8)});
      snow=snow.filter(s=>(s.life+=dt)<s.max);for(const s of snow){s.x+=s.vx*dt;s.y+=(s.vy+Math.sin(t*3+s.max*9)*1.2)*dt;const a=s.life/s.max;
        g.fillStyle=a<.45?"#ffffff":a<.8?"#e3ecfb":"#c7d4f0";g.fillRect(Math.round(s.x),Math.round(s.y),1,1);}}
    // the rope team: the player's own climber in front at the edge and a partner behind (the last partner's climber if
    // there is one, else the one that goes with it), both at the map's own small size, tied together by a rope that
    // dips between them
    if(team){const mine=typeof myChar==="function"?myChar():"lumberjack",pair={lumberjack:"woman",woman:"lumberjack",modcut:"redcat",redcat:"modcut"},
        other=LS.get("partnerChar",null)||pair[mine]||"woman",L=miniAt(mine),Sd=miniAt(other===mine?pair[mine]:other);
      const tie=(im,[x,y])=>[x+1,y-10],a=tie(Sd,team.second),z=tie(L,team.lead);
      // (the rope: a dip between the two harnesses, in the rope's own orange, a shade under it)
      for(let k=0;k<=24;k++){const u=k/24,x=Math.round(a[0]+(z[0]-a[0])*u),y=Math.round(a[1]+(z[1]-a[1])*u+Math.sin(Math.PI*u)*4);
        g.fillStyle="#7a3e1e";g.fillRect(x,y+1,1,1);g.fillStyle=k%5===2?"#e0a066":"#b8642e";g.fillRect(x,y,1,1);}
      drawMini(Sd,team.second,6);drawMini(L,team.lead,6);}
    // the time of day, from the player's own clock: a wash of light over the painting (cool before dawn, warm at sunrise
    // and sunset, nothing by day, deep blue at night), and in the dark, stars and the northern lights in the open sky
    {const L=light();if(L.a1>.002||L.a2>.002){const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,`rgba(${L.c1},${L.a1.toFixed(3)})`);gr.addColorStop(1,`rgba(${L.c2},${L.a2.toFixed(3)})`);g.fillStyle=gr;g.fillRect(0,0,W,H);}
      if(L.stars>.02&&sky){for(const s of stars){const tw=.55+.45*Math.sin(t*s.v+s.p);g.fillStyle=`rgba(255,255,255,${(L.stars*tw*s.b).toFixed(3)})`;g.fillRect(s.x,s.y,1,1);}}
      if(L.aurora>.02&&sky){const top=Math.floor(H*(H>W?.04:.05)),band=H>W?28:20;
        for(let x=0;x<W;x++){const y0=Math.round(top+band*.6+Math.sin(x*.035+t*.18)*5+Math.sin(x*.011-t*.07)*8),len=band*(.6+.4*Math.sin(x*.05+t*.3)),glow=.55+.45*Math.sin(x*.02-t*.25);
          for(let j=0;j<len;j++){const y=y0-j;if(y<0||y>=H||!sky[y*W+x])continue;const k=j/len,a=L.aurora*glow*(1-k)*.42;if(a<.01)continue;
            g.fillStyle=k<.55?`rgba(110,255,170,${a.toFixed(3)})`:`rgba(170,130,255,${(a*.8).toFixed(3)})`;g.fillRect(x,y,1,1);}}}}
    // the climber's breath: every few seconds a little cloud leaves their face and drifts off on the wind
    if(face){if((nextBreath-=dt)<=0){nextBreath=rnd(3,4.6);for(let k=0;k<3;k++)breath.push({x:face.x+k*.6,y:face.y+rnd(-.5,.5),vx:rnd(3,6),vy:rnd(-3,-1.5),l:0,m:rnd(1,1.5)});}
      breath=breath.filter(b=>(b.l+=dt)<b.m);for(const b of breath){b.x+=b.vx*dt;b.y+=b.vy*dt;b.vx*=.98;const a=b.l/b.m;
        g.fillStyle=a<.35?"#ffffff":a<.7?"#e6eefc":"#c9d6f1";g.fillRect(Math.round(b.x),Math.round(b.y),a<.5?2:1,1);}}
    // light snow over the whole scene
    for(const f of flakes){f.y+=f.vy*dt;f.x+=(f.vx+Math.sin(t*1.7+f.ph)*(f.far?1:2))*dt;if(f.y>H+2||f.x>W+2)Object.assign(f,newFlake(false));
      g.fillStyle=f.far?"#dfe6f8":"#ffffff";g.fillRect(Math.round(f.x),Math.round(f.y),1,1);}
    // small flocks crossing the sky: two or three birds in a loose line, the first already partway across when the
    // screen opens; a near flock (larger, darker, quicker) or a far one (a small dot of a bird, paler, slower)
    if((nextBird-=dt)<=0){const first=!birds.length&&nextBird>-1&&t<1;nextBird=rnd(6,11);
      const dir=Math.random()<.5?1:-1,far=Math.random()<.4,y=rnd(H*.07,H*(H>W?.22:.32)),v=(far?rnd(5,7):rnd(9,13))*dir,n=Math.random()<.5?3:2;
      let x=dir>0?-8:W+8;if(first)x=dir>0?rnd(W*.15,W*.45):rnd(W*.55,W*.85);
      for(let i=0;i<n;i++)birds.push({x:x-dir*i*rnd(7,10)*(far?.6:1),y:y+i*rnd(1.5,4)*(far?.6:1),v:v*rnd(.96,1.04),far,ph:rnd(0,6),glide:0});}
    birds=birds.filter(b=>(b.x+=b.v*dt)>-14&&b.x<W+14);
    for(const b of birds){
      // (a few beats, then a moment's glide with the wings held level)
      if(b.glide>0)b.glide-=dt;else if(Math.random()<dt*.25)b.glide=rnd(.6,1.4);
      const up=b.glide>0?2:Math.floor(t*(b.far?6:5)+b.ph)%2,x=Math.round(b.x),y=Math.round(b.y+Math.sin(t*1.3+b.ph)*1.2);
      g.fillStyle=b.far?"#7d84b8":"#4b4f86";
      const shape=b.far?(up===1?[[0,1],[1,0],[2,1]]:[[0,0],[1,1],[2,0]]):up===2?[[0,1],[1,1],[2,1],[3,1],[4,1]]:up?[[0,1],[1,0],[2,1],[3,0],[4,1]]:[[0,0],[1,1],[2,1],[3,1],[4,0]];
      for(const [dx,dy] of shape)g.fillRect(x+dx,y+dy,1,1);}}
  function loop(now){raf=requestAnimationFrame(loop);const dt=Math.min(.1,(now-(last||now))/1000);if(dt<1/30&&last)return;last=now;draw(dt||1/30);}
  async function start(el){if(RM.matches)return;img=el;
    if(!img.complete)await new Promise(r=>{img.addEventListener("load",r,{once:true});img.addEventListener("error",r,{once:true});});if(!img.naturalWidth)return;
    if(!cv){cv=document.createElement("canvas");cv.className="tfx";document.querySelector(".scene").appendChild(cv);g=cv.getContext("2d");}
    if(cv.dataset.src!==img.currentSrc){cv.dataset.src=img.currentSrc;W=cv.width=img.naturalWidth;H=cv.height=img.naturalHeight;survey();snow=[];birds=[];breath=[];}
    place();cancelAnimationFrame(raf);last=0;raf=requestAnimationFrame(loop);}
  function stop(){cancelAnimationFrame(raf);raf=0;snow=[];birds=[];if(g)g.clearRect(0,0,W,H);}
  addEventListener("resize",()=>{place();setTimeout(place,250);});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)cancelAnimationFrame(raf);else if(document.body.classList.contains("home")&&cv&&img){last=0;raf=requestAnimationFrame(loop);}});
  return {start,stop,place};
})();
