/* ============================== SCENE ==============================
   The climb as true pixel art. The canvas holds one pixel per art pixel and the browser scales it up by a whole
   number with hard edges, so every pixel on screen (sky, rock, sprites, text) is the same size. Nothing is
   antialiased: shapes are filled pixel rows, lines are stepped, text is thresholded.
   World units are art pixels: x = 0 is the cliff's left edge, y = 0 the base-camp meadow, negative going up.
   The valley (sky, clouds, ranges, lake, forest) is screen-space parallax that sinks as the team climbs.
   Event animations play off round.result, so both partners see the same climb. */
const WK=.8,HS=16,CHK=128;
const WY=a=>-(a-ALT.base)*WK,TOPY=WY(ALT.top);
const IDX_C1=Math.round(-WY(ALT.c1)/HS),IDX_C2=Math.round(-WY(ALT.c2)/HS),IDX_TOP=Math.round(-TOPY/HS);
const RM=matchMedia("(prefers-reduced-motion: reduce)");
const INK="#141018",PXFONT='"Pinnacle Pixel",monospace',PXSIZE=16; // (Jersey 10 at its own pixel size: every pixel lands whole)
const FX={cv:null,g:null,W:1,H:1,px:3,vw:1,vh:1,ox:0,raf:0,last:0,time:0,dt:0,ch:{main:0},tw:[],A:null,exp:null,mode:"",state:null,
  cam:null,area:null,areaAt:0,focus:"me",shake:0,parts:[],pops:[],chunks:new Map(),lit:{c1:1,c2:1},litAt:{},rope:null,pins:[],visible:true,
  birds:[],nextBird:2,label:null,layers:null,base:null,camps:{},text:new Map(),poofs:[]};
const DEMO={choice:["A","A"]};

/* ---------- small maths ---------- */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const smooth=k=>k*k*(3-2*k);
function hash(x,y){let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296;}
function noise1(x){const i=Math.floor(x);return lerp(hash(i,7),hash(i+1,7),smooth(x-i));}
const fbm=x=>noise1(x)*.55+noise1(x*2.1+11)*.28+noise1(x*4.3+23)*.17;
function rng(s){return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function play(ms,fn,ch="main"){return new Promise(res=>FX.tw.push({t0:performance.now(),ms,fn,res,ch,id:ch?FX.ch[ch]:0}));}
const wait=(ms,ch)=>play(ms,()=>{},ch);

/* ---------- palette: picked from the concept art ---------- */
const C={
  sky:["#2f5fae","#3567b6","#3b70be","#4479c6","#4f85cd","#5c92d4","#6ba0da","#7cafe0","#8ebee6","#a2cdec"],
  cloud:"#f6f4ec",cloudS:"#d4e2f0",cloudD:"#a9c4e2",
  snow:"#f2f5f7",snowS:"#bfd2e6",snowD:"#8eaacc",
  far:"#7590c4",farL:"#93acd8",farS:"#5a76ac",farD:"#46609a",
  mid:"#4f7aa4",midL:"#6a94ba",midS:"#3c6488",midD:"#2e5072",
  hill:"#2f6656",hillL:"#3f7c62",hillS:"#245246",
  pine:"#1f5432",pineL:"#36763c",pineH:"#5a9a4a",pineD:"#123620",trunk:"#5a3a22",
  lake:"#3d86c8",lakeL:"#79c0ec",lakeD:"#2c6aa8",
  rock:["#9b978e","#8e8a82","#a6a298"],rockL:"#c2bdb0",rockH:"#d6d1c4",rockS:"#76726b",rockD:"#5b5852",crack:"#3a3733",
  cold:["#a2a6ac","#959aa2","#adb1b6"],coldL:"#cdd2d8",coldS:"#7c828c",coldD:"#5e646e",
  moss:"#4e8a2c",mossL:"#76b23a",mossH:"#a6d64e",mossD:"#2f5c1e",
  grass:"#5a9a34",grassL:"#86c444",dirt:"#6a4a2e",dirtD:"#4a3220",
  rope:"#e8792b",ropeD:"#9a4414",metal:"#c7ccd4",metalD:"#7a8396",gold:"#f2b233",red:"#d23c2a",redD:"#8c2a1d",
  cream:"#efe3c4",navy:"#0e1222",wood:"#9a6a3a",woodD:"#5e3e22",woodL:"#c48e52"};

/* ---------- pixel drawing helpers (integer coordinates only) ---------- */
const R0=Math.round;
function rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(R0(x),R0(y),R0(w),R0(h));}
function dot(g,x,y,c){g.fillStyle=c;g.fillRect(R0(x),R0(y),1,1);}
// a stepped line between two points (Bresenham)
function pline(g,x0,y0,x1,y1,c){x0=R0(x0);y0=R0(y0);x1=R0(x1);y1=R0(y1);g.fillStyle=c;
  const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy;
  for(let n=0;n<4000;n++){g.fillRect(x0,y0,1,1);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx;}if(e2<=dx){e+=dx;y0+=sy;}}}
// a filled disc, row by row
function pdisc(g,cx,cy,r,c){g.fillStyle=c;for(let y=-r;y<=r;y++){const hw=R0(Math.sqrt(Math.max(0,r*r-y*y)));g.fillRect(R0(cx)-hw,R0(cy)+y,hw*2+1,1);}}
const mk=(w,h)=>{const c=document.createElement("canvas");c.width=Math.max(1,w);c.height=Math.max(1,h);const g=c.getContext("2d");g.imageSmoothingEnabled=false;return [c,g];};
// a sprite from a character grid, one letter per pixel
function gridSprite(rows,pal){const [c,g]=mk(rows[0].length,rows.length);rows.forEach((row,y)=>[...row].forEach((ch,x)=>{if(pal[ch])dot(g,x,y,pal[ch]);}));return c;}
// crisp pixel text: drawn with the 8px bitmap face, then every pixel snapped fully on or off; optional 1px outline
function textSprite(text,col=C.cream,out=INK){const key=text+"|"+col+"|"+out;let s=FX.text.get(key);if(s)return s;
  const [m,mg]=mk(1,1);mg.font=`${PXSIZE}px ${PXFONT}`;const w=Math.ceil(mg.measureText(text).width)+4,h=PXSIZE+2;
  const [c,g]=mk(w,h);g.font=`${PXSIZE}px ${PXFONT}`;g.textBaseline="top";g.fillStyle="#fff";g.fillText(text,2,2);
  const id=g.getImageData(0,0,w,h),d=id.data,on=new Uint8Array(w*h);for(let i=0;i<w*h;i++)on[i]=d[i*4+3]>110?1:0;
  const [o,og]=mk(w,h);
  if(out)for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(on[y*w+x])continue;
    if((x>0&&on[y*w+x-1])||(x<w-1&&on[y*w+x+1])||(y>0&&on[(y-1)*w+x])||(y<h-1&&on[(y+1)*w+x]))dot(og,x,y,out);}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(on[y*w+x])dot(og,x,y,col);
  if(FX.text.size>200)FX.text.clear();FX.text.set(key,o);return o;}
// signs are baked into cached layers, so those repaint once the face has loaded
if(document.fonts)document.fonts.load(`${PXSIZE}px ${PXFONT}`).then(()=>{FX.text.clear();},()=>{});

/* ---------- small sprites ---------- */
const SP={};
function sprites(){if(SP.tent)return SP;
  const P={k:INK,r:C.red,R:C.redD,o:C.rope,c:C.cream,y:C.gold,Y:"#b5741c",d:"#2a1a14",w:C.wood,W:C.woodD,g:"#8a8a86",G:"#5e5a54",s:"#c7ccd4",S:C.metalD};
  SP.tent=gridSprite([
    "...........k............",
    "..........kok...........",
    ".........kocRk..........",
    "........kocrRRk.........",
    ".......kocrrdRRk........",
    "......kocrrdddRRk.......",
    ".....kocrrrdddRRRk......",
    "....kocrrrddddRRRRk.....",
    "...kocrrrrddddRRRRRk....",
    "..kocrrrrdddddRRRRRRk...",
    ".kocrrrrrdddddRRRRRRRk..",
    "kkkkkkkkkkkkkkkkkkkkkkk.",
    "W.....................W.",],P);
  const fl=["....yy...","...yoy...","..yooyy..","..yoooy..",".yooyoy..",".yooyoy.."];
  // a bird on the wing, four beats: wings up, level, down, level
  SP.bird=[[".k....k..","..k..k...","..kkkkk..","...kkkko.","........."],[".........","kk....kk.","..kkkkk..","...kkkko.","........."],
           [".........",".........","..kkkkk..",".kkkkkko.","kk......."],[".........","kk....kk.","..kkkkk..","...kkkko.","........."]].map(r=>gridSprite(r,{k:"#1e2436",o:C.gold}));
  return SP;}
// a pine: stepped tiers, lit on the left, with a dark rim, on a short trunk
function pineSprite(h,seed,pal){const w=Math.round(h*.56)|1,[c,g]=mk(w,h),cx=w>>1,R=rng(seed);
  rect(g,cx-1,h-4,2,4,C.trunk);
  const tiers=Math.max(2,Math.round(h/9));let top=0;
  for(let t=0;t<tiers;t++){const y0=Math.round(top+t*(h-6)/tiers*.78),y1=Math.round((t+1)*(h-4)/tiers);
    for(let y=y0;y<=y1;y++){const k=(y-y0)/Math.max(1,y1-y0),hw=Math.max(0,Math.round((t*.18+.25+k*.75)*(w/2-1)*(t+1)/tiers+(R()<.3?1:0)));
      for(let x=cx-hw;x<=cx+hw;x++){const edge=x===cx-hw||x===cx+hw||y===y1;g.fillStyle=edge?pal.d:x<cx-hw*.35?(R()<.15?pal.h:pal.l):x<cx+1?pal.m:pal.d;g.fillRect(x,y,1,1);}}}
  dot(g,cx,0,pal.l);return c;}

/* ---------- the valley: screen-space parallax layers, painted once per view size ---------- */
function ridgeH(x,seed,f){return .5*(1-Math.abs(2*((x/97*f+seed)%1)-1))+.3*(1-Math.abs(2*((x/41*f+seed*1.7)%1)-1))+.2*(1-Math.abs(2*((x/17*f+seed*2.3)%1)-1));}
// a mountain range: a jagged ridge line, faces lit or shaded by which way they slope, snow above a ragged
// snowline, and diagonal gullies (rock through the snow, shadow down the faces) so it never reads as stripes
function paintRange(g,w,base,amp,seed,pal,snowAt,peak){
  const hx=X=>{let v=ridgeH(X+400,seed,1)*amp;if(peak){const d=Math.min(1,Math.abs(X-peak.x)/peak.w);v=Math.max(v,peak.h*Math.pow(1-d,1.25)+ridgeH(X,seed+.3,2.6)*amp*.3);}return v;};
  const H=g.canvas.height,hs=new Float32Array(w+8);for(let x=0;x<w+8;x++)hs[x]=hx(x-4);
  for(let x=0;x<w;x++){const hh=hs[x+4],top=R0(base-hh),lit=hs[x+7]>=hs[x+1];
    for(let y=Math.max(0,top);y<H;y++){const alt=base-y,gl=hash(Math.floor((x+(lit?-1:1)*(y-top)*.7)/3),seed*31|0);
      let col=lit?pal.l:pal.s;
      if(gl<.14&&y-top>2)col=lit?pal.m:pal.d;
      if(snowAt!=null&&alt>snowAt+(noise1(x*.15+seed*9)-.5)*amp*.25){col=lit?C.snow:C.snowS;if(gl<.16&&y-top>3)col=lit?C.snowS:C.snowD;}
      if(alt<snowAt*.3&&hash(x,y)<.5)col=pal.m;
      g.fillStyle=col;g.fillRect(x,y,1,1);
      if(alt<-4){g.fillStyle=pal.m;g.fillRect(x,y,1,H-y);break;}}}}
function paintForest(g,w,base,pal,seed,minH,maxH,step){const R=rng(seed);
  rect(g,0,base,w,g.canvas.height-base,pal.d);
  for(let x=-6;x<w+6;x+=step+(R()*step*.6|0)){const h=minH+(R()*(maxH-minH)|0),s=pineSprite(h,seed+x,pal);g.drawImage(s,x-(s.width>>1),base-h+3);}}
function makeLayers(w,h){
  const L=[],layer=(hgt,fn,par,y0)=>{const [c,g]=mk(w,hgt);fn(g);L.push({c,par,y0});};
  // far range with one big snowy mountain, like the concept's backdrop
  layer(h,g=>paintRange(g,w,R0(h*.64),h*.16,.13,{l:C.farL,s:C.farS,m:C.far,d:C.farD},h*.13,{x:R0(w*.34),w:w*.3,h:h*.44}),.04,0);
  // mid range: darker, bluer, less snow
  layer(h,g=>paintRange(g,w,R0(h*.74),h*.14,.61,{l:C.midL,s:C.midS,m:C.mid,d:C.midD},h*.11,null),.07,0);
  // the lake and the far forest shore
  layer(h,g=>{const y=R0(h*.78);rect(g,0,y,w,h-y,C.lake);rect(g,0,y,w,1,C.lakeL);
    for(let i=0;i<w/5;i++){const x=hash(i,4)*w|0,yy=y+2+(hash(i,5)*h*.06|0);rect(g,x,yy,2+(hash(i,6)*6|0),1,hash(i,7)<.5?C.lakeL:C.lakeD);}
    paintForest(g,w,R0(h*.77),{l:C.hillL,m:C.hill,d:C.hillS,h:C.pineL},5,8,15,5);},.11,0);
  // near forest, darker and bigger trees
  layer(h,g=>paintForest(g,w,R0(h*.9),{l:C.pineL,m:C.pine,d:C.pineD,h:C.pineH},9,16,30,8),.17,0);
  return L;}
function drawSky(g,w,h,u){const n=C.sky.length,shift=R0(u*2.5);
  for(let i=0;i<n;i++){const y0=R0(i*h*.75/n);rect(g,0,y0,w,h-y0,C.sky[Math.max(0,i-shift)]);
    // a dithered seam between bands
    if(i>0){g.fillStyle=C.sky[Math.max(0,i-1-shift)];for(let x=(i&1);x<w;x+=2)g.fillRect(x,y0,1,1);}}}
// fluffy pixel clouds: a stack of discs, lit on top, with a soft blue underside
function drawCloud(g,x,y,s,seed){
  if(ART.clouds){const im=ART.clouds[seed%ART.clouds.length];g.drawImage(im,x-(im.width>>1),y-(im.height>>1));return;}
  const blobs=[[0,0,6],[7,-3,8],[16,-1,7],[23,1,5],[-6,2,4]].map(([a,b,r],i)=>[x+R0(a*s),y+R0(b*s),Math.max(2,R0(r*s*(.8+hash(seed,i)*.4)))]);
  for(const [bx,by,r] of blobs)pdisc(g,bx,by+1,r,C.cloudD);
  for(const [bx,by,r] of blobs)pdisc(g,bx,by,r,C.cloudS);
  for(const [bx,by,r] of blobs)pdisc(g,bx-1,by-1,r-1,C.cloud);
  rect(g,x-R0(6*s),y+R0(4*s),R0(34*s),2,C.cloudS);}

/* ---------- generated art (PixelLab): the valley backdrop, a near treeline and two granite textures ----------
   Each loads in the background; until it has, the painted version above (and the painted rock below) stands in. */
const ART={themeTok:0},CLOUD_N=3,TENT_UP=9;
/* maps with their own art: the folder of their backdrop, rock, ledge and ground, and whether their heights carry snow */
const THEMES={canyon:{dir:"assets/themes/canyon/",snow:false}};
let loadTheme=()=>{};
(function loadArt(){
  const pixels=im=>{const [,g]=mk(im.width,im.height);g.drawImage(im,0,0);return {w:im.width,h:im.height,d:g.getImageData(0,0,im.width,im.height).data};},
    rgb=(p,x,y)=>{const i=(y*p.w+x)*4;return `rgb(${p.d[i]},${p.d[i+1]},${p.d[i+2]})`;},
    load=(src,fn)=>{const im=new Image();im.onload=()=>fn(im);im.src=src;};
  // high on the mountain the same art turns wintry: moss and grass (green-dominant pixels) become snow by brightness,
  // and the rock is cooled halfway to a blue-grey of its own brightness
  const wintry=d=>{for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const r=d[i],gr=d[i+1],b=d[i+2],l=r*.3+gr*.59+b*.11;
    if(gr>r+8&&gr>b+8){const s=l>110?[242,245,247]:l>70?[191,210,230]:[142,170,204];d[i]=s[0];d[i+1]=s[1];d[i+2]=s[2];}
    else{d[i]=R0(lerp(r,l*.86,.5));d[i+1]=R0(lerp(gr,l*.94,.5));d[i+2]=Math.min(255,R0(lerp(b,l*1.12,.5)));}}};
  // the wall's three kinds of rock, bottom to top, all from one painted texture so they share their shapes: warm
  // mossy granite as painted; bare pale granite (the same, greyed and lightened, its moss gone to lichen); and its
  // wintry copy, cold and dark with snow where the moss was. Each carries its average colour, which the wall is
  // pulled toward a little so the climbers stand out against it
  // camp ledges: Camp I as drawn; Camp II with its grass and moss turned to snow and its rock cooled to blue-grey
  // (the ledge's walkable span: the columns whose top lies within a few pixels of the surface, where a tent can stand)
  // the art that belongs to the map being climbed: the backdrop, the wall's rock, the camp ledge and the valley floor.
  // A map with its own art set (THEMES) has these in its own folder; the others use the original ones. Loaded at the
  // start and again whenever the team moves to a mountain on another map; until the new set is in, the old one shows
  loadTheme=id=>{const th={snow:true,...(THEMES[id]||{})},tok=++ART.themeTok,ok=()=>tok!==ART.themeTok,
      src=n=>asset((THEMES[id]?THEMES[id].dir:"assets/")+n+".png");FX.noSnow=!th.snow;
  load(src("valley"),im=>{if(ok())return;const p=pixels(im);ART.sky=rgb(p,im.width>>1,0);
    // (below the painting: the colour most of its bottom edge has, not one corner pixel, which may be a dark tree)
    const cnt=new Map();for(let x=0;x<p.w;x+=2)for(let y=p.h-4;y<p.h;y++){const i=(y*p.w+x)*4,k=(p.d[i]>>4)+"|"+(p.d[i+1]>>4)+"|"+(p.d[i+2]>>4);const c=cnt.get(k)||{n:0,x,y};c.n++;cnt.set(k,c);}
    const top=[...cnt.values()].sort((a,b)=>b.n-a.n)[0];ART.valleyFoot=top?rgb(p,top.x,top.y):rgb(p,4,p.h-1);ART.valley=im;});
  load(src("rock-low"),im=>{if(ok())return;const lo=pixels(im),mid=pixels(im),hi=pixels(im);
    if(!th.snow)for(let i=0,d=mid.d;i<d.length;i+=4)d[i+3]=0; // (no snow: the middle zone is made below, from both paintings)
    else for(let i=0,d=mid.d;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2],l=r*.3+g*.59+b*.11,moss=g>r+6&&g>b+6,v=moss?l*.9+50:l*.92+38;
      d[i]=Math.min(255,v*1.02);d[i+1]=Math.min(255,v);d[i+2]=Math.min(255,v*.95);}
    if(th.snow)wintry(hi.d);
    if(th.snow){const d=hi.d,W=hi.w,H=hi.h,src=lo.d,L=k=>src[k]*.3+src[k+1]*.59+src[k+2]*.11;
      for(let y=2;y<H-3;y++)for(let x=0;x<W;x++){const k=(y*W+x)*4;
        if(L(k)>95&&L(k-W*4)<62){const n=2+((x*7+y*3)%3);for(let j=0;j<n;j++){const q=k+j*W*4;if(L(q)<62)break;
          const c=j<n-1?[242,245,247]:[191,210,230];d[q]=c[0];d[q+1]=c[1];d[q+2]=c[2];}}}}
    const mean=p=>{let r=0,g=0,b=0;const N=p.w*p.h;for(let k=0;k<N*4;k+=4){r+=p.d[k];g+=p.d[k+1];b+=p.d[k+2];}p.mean=[r/N,g/N,b/N];};
    for(const p of [lo,mid,hi])mean(p);
    ART.zones=th.snow?[lo,mid,hi]:[lo,lo,lo];ART.rockLo=lo;FX.chunks.clear();FX.chunkGen=(FX.chunkGen||0)+1;
    // (the top of the mountain has its own painting of the same slabs, iced over; the wintry copy stands in until it loads)
    load(src("rock-high"),im2=>{if(ok())return;const ice=pixels(im2);mean(ice);
      // (a map without snow: its middle zone is the low and high paintings half and half, so the rock pales on the way up)
      if(!th.snow){for(let i=0,d=mid.d;i<d.length;i+=4){d[i]=(lo.d[i]+ice.d[i])>>1;d[i+1]=(lo.d[i+1]+ice.d[i+1])>>1;d[i+2]=(lo.d[i+2]+ice.d[i+2])>>1;d[i+3]=255;}mean(mid);}
      ART.zones=[lo,mid,ice];FX.chunks.clear();FX.chunkGen=(FX.chunkGen||0)+1;});});
  // the walkable surface of a platform image: the first opaque row down its middle
  const surface=p=>{const x=p.w>>1;for(let y=0;y<p.h;y++)if(p.d[(y*p.w+x)*4+3]>40)return y;return 0;};
  load(src("ledge"),im=>{if(ok())return;const p=pixels(im),d=p.d;ART.ledgeTop=surface(p);
    // the image came with a ring of logs (an old fire pit) on its grass; it is painted over with the plain grass
    // just to its right
    for(let y=0;y<32;y++)for(let x=60;x<109;x++){const i=(y*p.w+x)*4,j=i+50*4;for(let k=0;k<4;k++)d[i+k]=d[j+k];}
    const top=x=>{for(let y=0;y<p.h;y++)if(d[(y*p.w+x)*4+3]>40)return y;return p.h;};let a=0,b=p.w-1;
    // (the image's back end may carry a slab of cliff rising well above the ledge: it is cut off where that starts,
    // so only the ledge itself is drawn, its back end against the real wall)
    while(a<p.w&&top(a)>ART.ledgeTop+4)a++;let w=a;while(w<p.w&&top(w)>=ART.ledgeTop-6)w++;
    b=w-1;while(b>a&&top(b)>ART.ledgeTop+4)b--;ART.ledgeWalk=[a,b];ART.ledgeW=w;
    // the ground line: the first row of solid grass all along the walkable span (the tufts above it are just grass),
    // which is where the camp's height sits, so feet and the tent stand on the grass, not on the tufts
    let gy=ART.ledgeTop;for(;gy<p.h;gy++){let n=0;for(let x=a;x<=b;x++)if(d[(gy*p.w+x)*4+3]>200)n++;if(n>=.95*(b-a+1))break;}ART.ledgeGround=gy;
    const canvasOf=()=>{const [c,g]=mk(p.w,p.h),id=g.createImageData(p.w,p.h);id.data.set(d);g.putImageData(id,0,0);return c;};
    ART.ledge=canvasOf();if(th.snow)wintry(d);ART.ledgeSnow=canvasOf();FX.camps={};});
  load(src("ground"),im=>{if(ok())return;const p=pixels(im);ART.groundTop=surface(p);let y=p.h-1;
    const full=y=>{for(let x=0;x<p.w;x++)if(p.d[(y*p.w+x)*4+3]<250)return false;return true;};
    while(y>ART.groundTop&&!full(y))y--;ART.ground=im;ART.soilAt=y;ART.soil=rgb(p,p.w>>1,y);FX.base=null;});};
  loadTheme(null);
  load(asset("assets/tent.png"),im=>{ART.tent=im;FX.camps={};FX.base=null;});
  // the tent going up: eight frames from a flat heap of canvas and poles to (the ninth) the pitched tent above,
  // all on the pitched tent's own canvas
  {const fr=[];let left=TENT_UP-1;for(let n=0;n<TENT_UP-1;n++)load(asset(`assets/tent/${n}.png`),im=>{fr[n]=im;if(!--left)ART.tentUp=fr;});}
  // two tall trees (a broad old spruce and a slender pine), well over twice a climber's height
  ART.trees=[];["tree-a","tree-b"].forEach((n,t)=>load(asset(`assets/${n}.png`),im=>{ART.trees[t]=im;FX.base=null;}));
  // camp props: a coil of rope, a cooking pot, a lantern and a supply crate
  ART.props={};for(const n of ["coil","pot","lantern","crate"])load(asset(`assets/props/${n}.png`),im=>{ART.props[n]=im;FX.base=null;});
  // painted clouds (until all are in, the sky's clouds are simple drawn ones)
  {const cl=[];let left=CLOUD_N;for(let i=0;i<CLOUD_N;i++)load(asset(`assets/clouds/${i}.png`),im=>{cl[i]=im;if(!--left)ART.clouds=cl;});}
  // the dust poof: the generated cloud and its burst-and-fade frames
  ART.poof=Array.from({length:7},(_,i)=>{const im=new Image();im.src=asset(`assets/poof/${i}.png`);return im;});
  // the base-camp meadow: a grass-and-soil strip repeated along the valley floor, solid soil below it
  // (solid soil fills in from the strip's deepest row that is opaque all the way across, in that row's colour, so
  // the strip's ragged lower edge never shows the scenery behind it)
})();
// the backdrop is one tall painting: the valley at the bottom, a sea of clouds above it and the high sky above that.
// At base camp its foot stands just under the meadow, in the open part of the screen; as the team climbs the view
// pans up it, through the clouds, so that at the summit its top is at the top of the screen
function valleyY(h,climb){const A=FX.area,ab=A?R0((A.y+A.h)/FX.px):h,V=ART.valley.height,foot=ab-30,span=-TOPY+80;
  return R0(Math.min(0,foot-V+clamp(climb,0,span)/span*(V-foot)));}
// the backdrop sinks slowly as the team climbs, with its own sky colour above it and mirrored copies either side
// when the view is wider than the picture; the lake sits in the open air left of the cliff
function drawValley(g,w,h,climb){const V=ART.valley,y=valleyY(h,climb),x0=R0(FX.ox-V.width*.6);
  rect(g,0,0,w,Math.max(0,y),ART.sky);if(y+V.height<h)rect(g,0,y+V.height,w,h-y-V.height,ART.valleyFoot);
  // (as many copies as cover the whole view, however wide: on the big screen the view is far wider than five copies
  // reach once the camera has moved along the upper stages, and an unpainted strip kept every old frame, so the
  // confetti and the birds left trails in it)
  for(let k=Math.floor(-x0/V.width),k1=Math.floor((w-1-x0)/V.width);k<=k1;k++){const x=x0+k*V.width;
    if(k&1){g.save();g.translate(x+V.width,y);g.scale(-1,1);g.drawImage(V,0,0);g.restore();}else g.drawImage(V,x,y);
  }
  // (a painting shorter than the view's depth: under its foot the valley floor's own colour darkens in a few stepped
  // bands into the soil's, like the shadowed depth of the valley, so no flat slab and no mirrored copy shows)
  const y1=y+V.height;if(y1<h&&ART.soil){const a=(ART.valleyFoot.match(/\d+/g)||[]).map(Number),b=(ART.soil.match(/\d+/g)||[]).map(Number),N=6,BAND=10;
    for(let i=0;i<N;i++){const t=(i+1)/N,c=a.map((v,j)=>R0(v+((b[j]??v)-v)*t));rect(g,0,y1+i*BAND,w,i<N-1?BAND:Math.max(BAND,h-y1-i*BAND),`rgb(${c})`);}}}
// a texture pixel, the texture mirrored at every edge so neighbouring tiles always meet; its outermost pixel ring
// (a flat border line on some generated images) is left out, so a mirror never doubles it into a stripe
function texAt(T,x,y){const m=(v,n)=>{n-=2;v=(v%(2*n)+2*n)%(2*n);return 1+(v<n?v:2*n-1-v);},i=(m(y,T.h)*T.w+m(x,T.w))*4;return [T.d[i],T.d[i+1],T.d[i+2]];}

/* ---------- the cliff: granite blocks, moss low down, snow high up, painted once per chunk ---------- */
// how high up the wall a point is, 0 to 1 (moved by the mountain's snow line: snow lower on the harder mountains)
const uOf=y=>clamp(y/TOPY+(FX.snow||0),0,1);
/* The mountain steps back at each camp. Each stage of the route is a near-vertical face (the climbing frames are
   drawn for a vertical wall, with fingertips and toes on one line), and each camp's ledge sits on top of the face
   below it, its outer tip flush with that face, with the next stage's face rising from its back. So the faces stand
   at FACE[stage]: base camp's under Camp I, Camp I's under Camp II, Camp II's up to the summit, each LEDGE_D further
   in, and each camp is drawn CAMP_DX in from where the ledge art was made to sit. */
const LEDGE_TIP=-188,LEDGE_D=188,FACE=[0,LEDGE_D,2*LEDGE_D];
const campDX=ix=>ix===IDX_C1?FACE[0]-LEDGE_TIP:ix===IDX_C2?FACE[1]-LEDGE_TIP:0;
const stageAt=y=>y>=-IDX_C1*HS?0:y>=-IDX_C2*HS?1:2;
// the face's own wander: slow and small (its slope stays under about a tenth, so a climber's hands and boots both
// reach it), fading to nothing round each camp so the ledges sit square on the faces; over the last stretch it
// leans a little right, so the route runs up into the summit ridge
const nearCamp=y=>Math.min(Math.abs(y+IDX_C1*HS),Math.abs(y+IDX_C2*HS));
const edgeL=y=>R0(((fbm(y*.004+3)-.5)*10+(fbm(y*.0015+9)-.5)*22)*clamp((nearCamp(y)-20)/90,0,1)+smooth(clamp((y-TOPY-600)/-600,0,1))*30);
function rockEdge(y){return edgeL(y)+FACE[stageAt(y)];}
// the summit: a snowy peak whose tip stands above the route's top
const SX=64+FACE[2],peakTop=x=>TOPY-26+Math.abs(x-SX)*.42+(hash(x>>2,77)<.5?0:1);
// granite as irregular slabs: a jittered Voronoi grid (cells a little wider than tall), each cell lit along its
// upper-left rim and shaded along its lower-right one, with dark cracks between cells; moss or snow on the tops
function rockAt(wx,wy){
  const u=uOf(wy),cold=u>.6&&!FX.noSnow,snowy=u>.74&&!FX.noSnow,pal=cold?C.cold:C.rock,CW=40,CH=30,gx=Math.floor(wx/CW),gy=Math.floor(wy/CH);
  let d1=1e9,d2=1e9,bx=0,by=0,id=0;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const cx=gx+i,cy=gy+j,
    sx=(cx+.15+hash(cx,cy*7+1)*.7)*CW,sy=(cy+.15+hash(cx*3,cy+5)*.7)*CH,dx=wx-sx,dy=(wy-sy)*1.15,d=Math.sqrt(dx*dx+dy*dy);
    if(d<d1){d2=d1;d1=d;bx=dx;by=dy;id=cx*977+cy;}else if(d<d2)d2=d;}
  const e=d2-d1,side=(bx*.6+by)/(d1+.01);
  let c=pal[hash(id,3)*3|0];
  if(e<1.7)c=C.crack;
  else if(e<3.4&&side<-.15)c=cold?C.coldL:(e<2.5?C.rockH:C.rockL);
  else if(e<3.4&&side>.3)c=cold?C.coldD:C.rockD;
  else if(e<6.5&&side>.45)c=cold?C.coldS:C.rockS;
  else{const n=hash(wx*7+wy*13,11);if(n<.07)c=cold?C.coldS:C.rockS;else if(n>.965)c=cold?C.coldL:C.rockL;
    // a few fine fractures inside the bigger slabs
    if(hash(id,12)<.3&&Math.abs(bx*.9-by*.35+(hash(id,13)-.5)*10)<.6&&d1>5)c=C.rockD;}
  // a mossy (or snowy) cap on the top rim of some slabs
  const top=by<0&&side<-.35&&e>=1.7;
  if(top&&!snowy&&e<4.5+hash(wx,id)*2.5&&hash(id,5)<.5-u*.6)c=e<2.4?C.mossL:e<3.6?(hash(wx,1)<.3?C.mossH:C.mossL):hash(wx,wy)<.5?C.moss:C.mossD;
  if(top&&snowy&&e<4+hash(wx,id)*3)c=e<3?C.snow:C.snowS;
  return c;}
// The wall as big irregular slabs (a jittered grid, Voronoi-style): each slab is one kind of rock, by its height on
// the mountain (with a little luck, so the zones meet slab by slab and not along a line), and shows a patch of that
// rock's texture, offset and maybe flipped by the slab's own hash. A soft dark crack runs between slabs. The colours
// are pulled a little toward the rock's average and dimmed, so the wall sits back behind the climbers and the rope.
const RC_W=96,RC_H=78,ZONE_MID=.36,ZONE_HIGH=.7;
const zoneOf=(u,id)=>{const z=u+(hash(id,9)-.5)*.14;return z<ZONE_MID?0:z<ZONE_HIGH?1:2;};
function rockCell(wx,wy){
  const gx=Math.floor(wx/RC_W),gy=Math.floor(wy/RC_H);let d1=1e9,d2=1e9,sx=0,sy=0,id=0;
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const cx=gx+i,cy=gy+j,
    px=(cx+.2+hash(cx,cy*7+3)*.6)*RC_W,py=(cy+.2+hash(cx*5,cy+11)*.6)*RC_H,dx=wx-px,dy=(wy-py)*1.1,d=Math.hypot(dx,dy);
    if(d<d1){d2=d1;d1=d;sx=px;sy=py;id=cx*7919+cy*104729;}else if(d<d2)d2=d;}
  const T=ART.zones[zoneOf(uOf(sy),id)],fx=hash(id,2)<.5?-1:1,ox=R0((hash(id,3)-.5)*90),oy=R0((hash(id,4)-.5)*90);
  const tx=clamp(R0((wx-sx)*fx+T.w/2+ox),1,T.w-2),ty=clamp(R0(wy-sy+T.h/2+oy),1,T.h-2),i=(ty*T.w+tx)*4;
  const e=d2-d1,k=e<1.3?.5:e<2.6?.8:1,m=T.mean;
  // (each slab has its own shade, a touch warmer or cooler, and is lit from the upper left across its face, so
  // neighbouring slabs never read as copies of one texture)
  // (and the face as a whole has broad bands and patches of lighter and darker rock, as strata and weathering give
  // a real cliff, so it never reads as one repeating pattern)
  const band=.8+.42*fbm(wy*.0045+11)*(.7+.6*fbm(wx*.012+wy*.002+5)),
    sh=band*(.84+hash(id,21)*.26)*(1.06-clamp(((wx-sx)*.4+(wy-sy))/(RC_H*1.2),-.5,.5)*.16),wm=(hash(id,22)-.5)*14+(fbm(wy*.003+2)-.5)*16;
  return [(T.d[i]*.74+m[0]*.26)*.9*k*sh+wm|0,(T.d[i+1]*.74+m[1]*.26)*.9*k*sh|0,(T.d[i+2]*.74+m[2]*.26)*.92*k*sh-wm|0];}
const CHK_X0=216,chunkX0=ci=>FACE[stageAt(-ci*CHK-1)];
// (painting a chunk takes ~70 ms, far more than a frame: it is done as a generator, a few rows at a time, by the
// prefetcher between frames; only a chunk needed on screen before it's ready is finished on the spot)
function paintChunk(ci){const it=paintChunkGen(ci);let r;do r=it.next();while(!r.done);return r.value;}
function* paintChunkGen(ci){
  // (each chunk starts CHK_X0 left of the route's usual line, far enough out for the pillars under the camps)
  const yTop=-(ci+1)*CHK,x0=chunkX0(ci),w=FX.wallW+LEDGE_D,[c,g]=mk(w+CHK_X0,CHK);c.x0=x0;if(yTop+CHK<TOPY-40)return c;
  const id=g.createImageData(w+CHK_X0,CHK),d=id.data,cache={},tex=ART.rockLo&&ART.zones;
  const hex=h=>cache[h]||(cache[h]=[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]);
  for(let py=0;py<CHK;py++){if(py&&py%6===0)yield;const wy=yTop+py,L=rockEdge(wy);if(wy>0)continue;
    if(L-x0>=w)continue;for(let px=Math.max(0,L-x0+CHK_X0);px<w+CHK_X0;px++){const wx=px-CHK_X0+x0;let col=null,v=null;
      if(wy<peakTop(wx))continue;
      if(wx<L)continue;
      if(wx===L)col=C.crack;
      // the generated granite: warm and mossy low down, cold and snowy high up, with a dithered seam between
      else if(tex){v=rockCell(wx,wy);if(wx===L+1)v=v.map(k=>k+(255-k)*.12|0);}
      else if(wx<=L+2)col=FX.noSnow?C.rockL:uOf(wy)>.74&&hash(wy>>1,8)<.5?C.snow:uOf(wy)>.6?C.coldL:C.rockL;
      else col=rockAt(wx,wy);
      if(FX.noSnow){if(wy-peakTop(wx)<1)col=C.rockL;}else if(wy-peakTop(wx)<1)col=C.snowS;else if(wy-peakTop(wx)<5)col=C.snow; // snow on the summit ridge (bare rock on a map without snow)
      if(col)v=hex(col);const i=(py*(w+CHK_X0)+px)*4;d[i]=v[0];d[i+1]=v[1];d[i+2]=v[2];d[i+3]=255;}}
  g.putImageData(id,0,0);yield;yield* wallFeatures(g,ci,yTop,x0,w);return c;}
/* Over the slabs, each stretch of wall gets a few features of its own, placed by its own hash so they never
   repeat: long cracks running down the face (dark, lit along one side); small ledges sticking out of it, with a tuft
   of grass and the odd flower low down, moss in the middle, snow up high; dark water stains running down from them.
   None in the strip the climbers use (the first CLEAR pixels in from the face), so holds and grips read clearly. */
const CLEAR=26;
function* wallFeatures(g,ci,yTop,x0,w){
  const X=wx=>wx-x0+CHK_X0,rnd=k=>hash(ci*131+k,77),col=(c)=>{g.fillStyle=c;};
  const inRock=(wx,wy)=>wx>=rockEdge(wy)+CLEAR&&wy<=-2&&wy>=peakTop(wx)+6;
  // water streaks: wide, soft dark bands running down the face, where water runs after rain
  for(let k=0;k<(rnd(5)<.7?1+(rnd(6)<.4?1:0):0);k++){const sx=R0(rockEdge(yTop)+CLEAR+20+rnd(200+k)*(w-CLEAR-80)),sw=6+R0(rnd(201+k)*14),a=.1+rnd(202+k)*.12;
    for(let py=0;py<CHK;py++){if(py%16===15)yield;const wy=yTop+py,wob=R0((fbm(wy*.03+k*7+ci)-.5)*6);for(let q=0;q<sw;q++){const wx=sx+q+wob;if(!inRock(wx,wy))continue;
      const e=Math.min(q,sw-1-q)/(sw/2);g.fillStyle=`rgba(24,20,18,${(a*Math.min(1,e*2.2)).toFixed(3)})`;g.fillRect(X(wx),py,1,1);}}}
  // cracks: a main one running the height of the stretch, two pixels wide, branching now and then
  const nc=1+(rnd(1)*2.4|0);
  for(let k=0;k<nc;k++){yield;let wx=R0(rockEdge(yTop)+CLEAR+10+rnd(10+k)*(w-CLEAR-70)),wy=yTop-2;const len=CHK+4,wide=rnd(15+k)<.6;
    for(let j=0;j<len;j++){wy++;if(rnd(40+k*97+j)<.3)wx+=rnd(60+k*31+j)<.5?-1:1;if(!inRock(wx,wy))continue;
      col("rgba(22,16,13,.9)");g.fillRect(X(wx),wy-yTop,wide?2:1,1);col("rgba(255,240,215,.2)");g.fillRect(X(wx)+(wide?2:1),wy-yTop,1,1);
      col("rgba(22,16,13,.35)");g.fillRect(X(wx)-1,wy-yTop,1,1);
      if(rnd(80+k*13+j)<.04){let bx=wx,by=wy;for(let q=0;q<12+R0(rnd(90+j)*14);q++){by++;bx+=rnd(91+j+q)<.6?1:0;if(inRock(bx,by)){col("rgba(22,16,13,.75)");g.fillRect(X(bx),by-yTop,1,1);}}}}}
  yield;
  // ledges, and what grows (or settles) on them
  const nl=rnd(2)<.75?1+(rnd(4)<.4?1:0):0;
  for(let k=0;k<nl;k++){yield;const wy=yTop+12+R0(rnd(100+k)*(CHK-30)),e=rockEdge(wy),wx=R0(e+CLEAR+4+rnd(110+k)*Math.max(20,w-CLEAR-110)),lw=18+R0(rnd(120+k)*28);
    if(!inRock(wx,wy)||!inRock(wx+lw,wy))continue;
    const u=uOf(wy),snowy=u>ZONE_HIGH&&!FX.noSnow,mid=u>ZONE_MID,y=wy-yTop,x=X(wx);
    col("rgba(20,14,10,.5)");g.fillRect(x+1,y+4,lw,3);           // the shadow it throws
    col(snowy?"#6e7a8c":"#5e4e3c");g.fillRect(x,y+1,lw,3);       // the lip
    col(snowy?"#c8d2de":"#a99272");g.fillRect(x,y,lw,1);col(snowy?"#9aa6b8":"#86705a");g.fillRect(x,y+1,lw,1);
    col("rgba(20,14,10,.6)");g.fillRect(x,y+4,lw,1);
    if(snowy){col("#f2f5f7");g.fillRect(x+1,y-1,lw-2,1);g.fillRect(x+3,y-2,lw-7,1);}
    else{for(let t=0;t<lw;t+=2){if(rnd(140+k*7+t)<.4)continue;const h=1+R0(rnd(150+k+t)*(mid?1:3));col(mid?"#6f8a4a":rnd(160+t)<.5?"#5c8a3c":"#7aa84a");g.fillRect(x+t,y-h,1,h);}
      if(!mid&&rnd(170+k)<.5){col(rnd(171+k)<.5?"#f2e48a":"#e8a0c8");g.fillRect(x+R0(lw*.6),y-3,1,1);}
      // low down, a small bush clinging to the ledge
      if(!mid&&rnd(175+k)<.65){const bx=x+3+R0(rnd(176+k)*(lw-12)),bw=7+R0(rnd(177+k)*5),bh=5+R0(rnd(178+k)*3);
        for(let yy=0;yy<bh;yy++)for(let xx=0;xx<bw;xx++){const dx=(xx-bw/2+.5)/(bw/2),dy=(yy-bh+.5)/bh,r=dx*dx+dy*dy*1.3;if(r>1)continue;
          col(r>.75?"#1e3418":dy<-.55&&dx<.2?"#7aa84a":rnd(190+xx*7+yy)<.5?"#4c7a34":"#3c6a2c");g.fillRect(bx+xx,y-yy,1,1);}}}
    // a dark stain running down from the ledge
    if(rnd(180+k)<.8){const sl=24+R0(rnd(181+k)*50),sx=x+2+R0(rnd(182+k)*(lw-4));for(let j=0;j<sl;j++){g.fillStyle=`rgba(30,24,20,${(.26*(1-j/sl)).toFixed(3)})`;g.fillRect(sx,y+5+j,2+(j<sl/2?1:0),1);}}}
}
function chunk(ci){let c=FX.chunks.get(ci);if(c){FX.chunks.delete(ci);FX.chunks.set(ci,c);return c;}
  // (the one the prefetcher is part-way through: finish it; any other: paint it whole)
  const B=FX.build;if(B&&B.ci===ci&&B.gen===FX.chunkGen){let r;do r=B.it.next();while(!r.done);c=r.value;FX.build=null;}
  else c=paintChunk(ci);FX.chunks.set(ci,c);if(FX.chunks.size>24)FX.chunks.delete(FX.chunks.keys().next().value);return c;}
const chunkRange=(vy0,vy1)=>[Math.max(0,Math.floor(-vy1/CHK)),Math.min(Math.ceil(-(TOPY-40)/CHK),Math.floor(-vy0/CHK))];

/* ---------- route geometry: lanes, holds, bolts and where climbers rest ----------
   The route runs up the cliff's left edge, seen side-on: holds sit on the edge, so a climber hangs in the open
   air beside the rock. Option B of each fork takes a crack a few pixels in from the edge. */
function laneX(ch,y){const a=ALT.base-y/WK,k=a<=ALT.c1?"A":a<=ALT.c2?(ch[0]||"A"):(ch[1]||"A");return rockEdge(y)-8+(k==="B"?6:0);}
const LIP=16; // (the last hold before a camp ledge is on its lip, this far below the ledge's top: where the pull-up
             // frames have the hands, so the climber comes up onto the ledge's surface and not above it)
const holdXY=(ch,i)=>{const y=i===IDX_C1-1||i===IDX_C2-1?-(i+1)*HS+LIP:R0(-i*HS+(hash(i,5)-.5)*3);return [R0(laneX(ch,y)+10+hash(i,3)*2),y];};
// bolts go into the rock just in from the holds
const boltXY=(ch,i)=>[R0(laneX(ch,-i*HS)+15),-i*HS+6];
const idxOf=(exp,p)=>Math.round(-WY(geoAlt(exp,p))/HS);
function restSpot(i,m){if(i<=0)return {x:m?-76:-26,y:0};
  if(i===IDX_C1||i===IDX_C2)return {x:(m?-76:-26)+campDX(i),y:-i*HS}; // (the edge spot stays clear of the rock face at x -9)
  // (the top: the leader, first up, walks on to the far spot and the second stops by the edge, so nobody passes
  // anybody; far enough apart that the two, facing each other, never overlap)
  if(i>=IDX_TOP){const x=m?SX+12:SX+54;
    return {x,y:R0(peakTop(x))+2};}return null;}
// where the partner belays from while the leader is at li. The two swap leads each pitch, so a partner who has just led
// stays at the stance they reached (cur), well below the new leader; they only move down when a fall leaves them above
// it. Otherwise the stance is just below the team's last anchor (so a fall onto it never comes down through them) and
// eight holds below the leader, or the meadow or camp ledge with no anchor above it (a climber hanging lower than LOW
// holds up would have their boots in the ground)
const LOW=5;
function mateIdx(li,cur){if(li<=0||li===IDX_C1||li===IDX_C2||li>=IDX_TOP)return li;
  const base=li>IDX_C2?IDX_C2:li>IDX_C1?IDX_C1:0;
  if(cur!=null&&cur<=li-LOW&&(cur<=base||cur>=base+LOW+1))return cur;
  const an=FX.exp?idxOf(FX.exp,FX.exp.anchor||0):0,f=Math.min(li-8,an-4);
  return f-base>=LOW+1?f:base;}
// Each climber is drawn at their own place on the route. FX.A.me is the one higher up (the rope's leader, who the
// rope runs up to) and FX.A.mate the other; they swap when one overtakes the other. FX.own is this player's climber,
// which the camera keeps in view.
const isLedge=i=>i<=0||i===IDX_C1||i===IDX_C2||i>=IDX_TOP,ledgeBelow=i=>i>IDX_C2?IDX_C2:i>IDX_C1?IDX_C1:0;
function rigOfId(t,id){const L=lookOf(t,id);return FX.rigs.find(x=>x.L===L);}
// who is who (this player's climber, and the pair for the split view: P1 on the left): straight from the game state
function setOwn(t){if(!FX.rigs)return;const ids=memberIds(t);FX.own=rigOfId(t,S.uid)||null;FX.pair=ids.length>1?[rigOfId(t,ids[0]),rigOfId(t,ids[1])]:null;}
// who leads (the one higher up): A.me is the leader's slot, A.mate the second's. The swap is part of the story the
// scene plays, so it happens in the director's queue, at the moment the climb that changed it is shown, never while
// an earlier sequence is still placing them by their old roles
function leadOf(t){const ids=memberIds(t);if(ids.length<2)return rigOfId(t,ids[0]);
  const pa=posOf(t.exp,ids[0]),pb=posOf(t.exp,ids[1]);return pa!==pb?rigOfId(t,pa>pb?ids[0]:ids[1]):null;}
function setLead(t){if(!FX.rigs||t.round.phase==="map")return;setOwn(t);applyLead(leadOf(t));}
function applyLead(lead){if(!lead||lead===FX.A.me)return;
  FX.A={me:lead,mate:FX.A.me};
  // standing together on the meadow or a ledge, they trade places: the one now ahead steps up to the wall while the
  // other steps back behind them (drawn behind, so they pass rather than walk through each other)
  for(const x of FX.rigs){const rs=x.mode==="stand"&&!x.hidden&&x.rest(x.hi);if(rs&&Math.abs(rs.x-x.N.x)>3)x.walkTo(rs.x,48);}}
// the hold each climber belongs at: their own pitch's; on the same pitch of the wall, the second hangs a body length
// (five holds) below the first (never so low their boots would be in a ledge). Alone on the rope, the partner drawn with them
// follows as a belayer would
function rigTargets(t){const exp=t.exp,ids=memberIds(t),T=new Map(),A=FX.A;
  if(ids.length<2){const r=rigOfId(t,ids[0])||A.me,o=FX.rigs.find(x=>x!==r),ix=idxOf(exp,posOf(exp,ids[0]));T.set(r,ix);
    // (alone on the rope, the figure drawn as the partner is only company: it follows a pitch below, never left
    // standing at the bottom as if it were a second player who had stopped)
    const f=mateIdx(ix,null),base=ix>IDX_C2?IDX_C2:ix>IDX_C1?IDX_C1:0,g=ix-8;T.set(o,f===ix?ix:g-base>=LOW+1?g:base);return T;}
  const a=idxOf(exp,posOf(exp,ids[0])),b=idxOf(exp,posOf(exp,ids[1]));
  if(a===b&&!isLedge(a)){const lo=Math.max(a-6,ledgeBelow(a)+LOW),hi=Math.max(a,lo+6);T.set(A.me,hi);T.set(A.mate,lo);}
  else{T.set(rigOfId(t,ids[0]),a);T.set(rigOfId(t,ids[1]),b);}
  return T;}

/* ---------- climbers: side-view explorer sprites ----------
   Human proportions (head about a sixth of the body), seen side-on facing the wall, after the concept sheet.
   Every pose is rasterised once per climber into a grid of hard pixels and cached: each body part is a tapered
   capsule or ellipse lit from the upper left in three tones of its material, then given a dark outline, layer by
   layer (far limbs, pack, body, near limbs, head) so overlapping parts stay readable. Pose spots are in art
   pixels relative to the hips, facing right: hn/hf = near/far hand, fn/ff = near/far foot (ankle), lean tips the
   torso toward the wall in degrees, dy drops the body; feet stay planted unless the frame is airborne. */
const OUTLINE="#1c120e";
const SKIN={l:"#ffd9b4",m:"#f0b48a",d:"#c47c56"};
// player 1: a bearded lumberjack (red beanie, red-and-black plaid, jeans, brown boots, green pack);
// player 2: yellow bobble beanie, orange jacket, long auburn hair, navy trousers, a tan pack
const LOOK={
  me:{name:"me",top:{l:"#ea4a3c",m:"#c4262a",d:"#7e1418",plaid:1},sleeve:null,pants:{l:"#5574a0",m:"#385682",d:"#22375e"},boot:{l:"#b0703c",m:"#7c4622",d:"#4a2812"},
    hat:{l:"#f2564a",m:"#cc2a26",d:"#861a1a"},band:{l:"#c02424",m:"#9a1c1c",d:"#661010"},hair:{l:"#8e5c32",m:"#66401e",d:"#3e2612"},beard:1,
    pack:{l:"#86a24e",m:"#5e7832",d:"#3a4c1e"},roll:{l:"#d8b07a",m:"#a8804a",d:"#6e5028"},coil:"#e8792b"},
  mate:{name:"mate",top:{l:"#ffad66",m:"#e8792b",d:"#a8481a"},zip:1,pants:{l:"#55678e",m:"#3c4a6a",d:"#262f48"},boot:{l:"#9a6a44",m:"#6e4426",d:"#40240f"},
    hat:{l:"#ffe27a",m:"#f2b233",d:"#b5741c"},band:{l:"#e8a028",m:"#c4841a",d:"#8a5a10"},stripe:"#d23c2a",pom:{l:"#ffffff",m:"#efe3c4",d:"#bfb090"},
    hair:{l:"#a84a24",m:"#7a3418",d:"#4a1e0c"},long:1,freck:1,scarf:{l:"#5a9ae0",m:"#3c78b4",d:"#24507e"},
    pack:{l:"#d08a4a",m:"#a8682a",d:"#6e4218"},roll:{l:"#5aa86a",m:"#3c7a4a",d:"#24502c"},coil:"#d23c2a"}};
/* ---------- climber art (PixelLab): east-facing animation frames, mirrored to face west ----------
   Each climber has a climb clip, an idle (breathing) clip, a cheer clip and a front view for the HUD portrait.
   Until every frame has loaded, the painted sprites below stand in. */
// (fall: tipping back off the wall and flailing, its third frame doubles as hanging back in the harness on the rope;
// belay: braced, paying out rope at the waist; yank: dragged a stumbling step forward by a sudden pull on the rope)
const CLIMBER_ART={me:"lumberjack",mate:"woman"},CLIP_N={climb:12,idle:4,cheer:8,walk:6,work:6,fall:6,belay:6,yank:6};
const ART_POSE={hang:["climb",0],chalk:["climb",0],shake1:["climb",0],shake2:["climb",1],reachR:["climb",2],jump:["climb",3],
  pull:["climb",4],crouch:["climb",5],reachL:["climb",6],mantle:["climb",7],look:["idle",1],hop:["idle",3],
  yank1:["yank",1],yank2:["yank",2],yank3:["yank",3],yank4:["yank",4],yank5:["yank",5]};
const HANG_ART=["fall",2]; // hanging back in the harness
const TIE=[70,58];          // the front of the belt in the climbing frames (where the rope ties in)
// where the rope ties in on every frame of every clip, [x,y] pairs in clip order (the clips' extra frames after their
// own, as loadClimber appends them), measured from the art by art/tools/ties.py; the knot moves with the body
const TIE_GEO={"lumberjack":{"climb":[70,58,70,57,71,56,71,56,71,57,71,57,70,58,70,58,71,57,71,57,71,56,71,56,71,57,71,57,70,59,69,59,69,60,69,60,70,59,71,58,71,57,71,57,71,57,69,57,68,58,67,59,68,58,69,57,70,57,71,57],"fall":[66,56,65,55,68,54,57,68,55,73,54,76,68,54,67,56,65,53,66,55,66,57,68,60,65,53,68,54,68,54,64,53,64,53,64,53,64,53,64,53,64,53,64,53,64,53],"idle":[55,54,54,53,54,52,54,54,55,54,55,54,54,54,52,54,51,54,51,54,52,55,53,54,55,54,55,54,55,54,52,53,51,53,50,53,50,53,52,53,55,54,55,54,59,57,59,59,59,55,59,55,55,54,55,54,59,56,54,58,55,61,56,64,56,68,57,71,58,74,59,77,55,54,55,54,54,54,51,54,51,54,51,54,51,54,54,54,55,54],"walk":[54,53,53,53,53,52,55,54,54,53,53,55],"belay":[66,58,66,58,66,57,66,57,66,58,66,57],"yank":[66,58,68,55,73,55,76,60,75,61,73,60],"cheer":[75,68,75,67,73,60,70,62,71,63,71,64,73,63,75,68],"mantle":[71,62,72,53,74,39,79,34,84,37,87,37,85,38,78,53,78,53]},"woman":{"climb":[70,58,70,58,70,57,70,57,70,58,70,58,70,58,70,58,70,58,70,58,70,58,70,58,70,58,70,58,68,61,66,63,67,64,66,62,67,61,69,59,70,58,70,58,70,58,67,60,67,61,67,60,67,61,67,60,69,58,70,58],"fall":[63,58,63,59,65,56,56,58,53,59,50,65,65,56,65,56,64,56,63,56,65,50,62,55,63,56,64,56,65,56,61,55,59,54,59,54,60,56,58,54,60,55,61,54,60,54],"idle":[53,55,52,56,52,53,52,55,53,55,53,55,51,55,51,55,51,55,51,55,51,55,53,55,53,55,53,55,53,55,52,55,51,55,51,55,51,55,51,55,52,55,53,55,55,64,55,58,55,54,55,55,53,55,53,55,53,57,53,60,54,62,55,64,56,66,56,67,57,69,58,71,53,55,53,55,52,54,52,54,52,54,52,54,52,54,53,54,53,55],"walk":[54,54,54,53,54,54,53,53,51,55,51,55],"belay":[65,60,65,60,63,60,63,61,63,61,63,61],"yank":[63,59,62,58,63,57,72,60,74,65,73,64],"cheer":[73,67,73,66,71,65,70,65,70,66,71,68,71,68,73,67],"mantle":[71,63,70,54,69,53,74,48,80,48,83,50,79,51,77,52,76,52]}};
const tieOf=(who,k,i)=>{const a=TIE_GEO[who]&&TIE_GEO[who][k];return a&&a.length>i*2+1?[a[i*2],a[i*2+1]]:TIE;};
/* Climbing. The clip is twelve frames written as poses on fixed holds (js docs: the climb is built from real grips):
   in each half of the cycle one hand lets go and reaches up two holds, the opposite boot steps up two holds, and the
   body pulls up one hold while all four stay where they are; then the other side. In the frames the body stays put
   and the limbs move, so the game moves the sprite: by nothing while a hand or a boot moves, and up CYC_H pixels over
   the pull (half of it on each of its two frames), so whatever grips the rock stays still on it. The frame and the
   rise come from how far the climber has climbed. Hanging still, they show the whole grip of the last pull (both
   hands and both boots on the rock), never a hand in the air.
   Each frame is set across by its own wall line (CLIMB_GEO.wall: where its knees and boots meet the rock, measured
   from the art), so the body sits on the face; the holds are drawn where the hands close and the boots stand (grip:
   the reaching hand's top row on the frame it takes hold; sole: the standing boot's sole on a still frame). */
const CYC_H=12,CYC_PELV=58,CYC_RISE=[0,0,0,0,6,12],CLIMB_BOOT=96;
const CLIMB_GEO={"lumberjack":{"wall":[84,85,85,85,84,84,83,83,84,86,85,84],"grip":[19,17],"sole":102},"woman":{"wall":[83,83,83,83,83,84,84,84,83,84,84,83],"grip":[21,19],"sole":100}};
function climbPhase(y,still){const D=-y,h=Math.floor(D/CYC_H),odd=k=>((k%2)+2)%2;
  // (hanging still: the full grip nearest to where they are, so the pose holds steady through small drifts; settled
  // on that grip exactly, it is the very frame the climb ended on)
  if(still){const k=Math.round(D/CYC_H);return {f:odd(k-1)*6+5,rise:k*CYC_H};}
  // (on a hold exactly, a climber in motion is at the end of the half just climbed, not the start of the next: the same
  // frame and rise the still grip shows there, so arriving on a hold never flashes the next reach first)
  const D1=D-1e-6,h1=Math.floor(D1/CYC_H),sub=Math.min(5,Math.max(0,Math.floor((D1/CYC_H-h1)*6)));return {f:odd(h1)*6+sub,rise:h1*CYC_H+CYC_RISE[sub]};}
// the sprite's top left on the wall for a climber whose body is at y
// (the boots meet the face of the stage the climber is on: just above a camp the boots are still below the ledge's
// level, and the stage there is the one below, whose face lies a whole step further out; taking it put the climber
// in mid-air for their first moves off a camp, then snapped them onto the wall)
function climbAt(L,y,still){const g=CLIMB_GEO[L.art?.who||CLIMBER_ART[L.name]],P=climbPhase(y,still),top=-P.rise-CYC_PELV,b=top+CLIMB_BOOT;
  return {f:P.f,x:edgeL(b)+FACE[stageAt(Math.min(b,y))]+1-g.wall[P.f],y:top};}
const REST_N=9,REST_MS=1700; // the resting and dangling clips: nine frames each, the rest played once through
const TUMBLE_N=8;    // a long fall: flailing on a loop, after the dangle's frames in the fall clip
const SIT_N=9,SIT_DOWN=.9,SIT_UP=.55,SIT_AFTER=1.4; // sitting down to wait on a ledge (after the standing clips)
const SLUMP_N=9,SLUMP_MS=1500; // wrong again from the same stance: a slump and a shake of the head
// the pull-up onto a ledge: nine frames on a tall canvas, the first the hanging climb frame, the last standing up
// on top. `hang` is where the climb clip's frame sits in that canvas and `stand` where the idle clip's does.
/* The pull-up onto a ledge: nine frames written as poses from the climb's still grip (hands on the lip) to standing
   on top: the body rises while the boots walk up the face, the arms press out over the lip, a knee and then the
   other foot come onto the ledge, and they stand up. In the frames the body hardly rises (the pose engine keeps it
   near its box), so the game lifts the sprite: each frame's boots are where the planned rise has them (MANTLE_P,
   0 hanging to 1 on the surface) and it comes in over the ledge as planned (MANTLE_F, toward a stand just in from the
   tip). MANTLE_SK: where its first frame sits from the still climb frame, and each frame's sole row and boots' middle. */
const MANTLE_N=9,MANTLE_P=[0,.2,.4,.57,.73,.9,1,1,1],MANTLE_F=[0,0,.15,.42,.72,.95,1,1,1],MANTLE_IN=20;
// (the pull-up has weight: the frames don't share its time evenly. A beat hanging to gather, the heave and the press
// over the lip slow with the effort, then the knee comes up and they stand quickly)
const MANTLE_W=[1.7,1.15,1.3,1.5,1.25,.85,.75,.8,.9],MANTLE_CW=MANTLE_W.reduce((a,w)=>(a.push(a[a.length-1]+w),a),[0]);
function mantleK(k0){const t=k0*MANTLE_CW[MANTLE_N];let i=0;while(i<MANTLE_N-1&&MANTLE_CW[i+1]<=t)i++;return Math.min(.999,(i+(t-MANTLE_CW[i])/MANTLE_W[i])/MANTLE_N);}
const MANTLE_SK={"lumberjack":{"step":[105,97,86,83,83,85,85,83,83],"off":[0,5],"sole":[106,98,87,84,84,86,86,84,84],"foot":[76,75,72,72,78,80,80,76,76]},"woman":{"step":[104,95,84,82,82,83,83,83,83],"off":[0,4],"sole":[105,96,85,83,83,84,84,84,84],"foot":[76,78,76,72,76,79,78,76,76]}};
const GEST_FAST=3,STAND_N=9,STAND_MS=2000,LAND_N=5,LAND_MS=900; // standing: a look up the wall, a drink; and up from a hard landing
// the box round a frame's opaque pixels, measured once
// (a picture not in yet, or that failed, gets a stand-in box and is measured again once it's there)
const loaded=im=>!(im instanceof HTMLImageElement)||(im.complete&&im.naturalWidth>0);
function boxOf(im){if(im.bb)return im.bb;if(!loaded(im)||!im.width)return {x0:30,y0:8,x1:66,y1:95};const [,g]=mk(im.width,im.height);g.drawImage(im,0,0);
  const d=g.getImageData(0,0,im.width,im.height).data;let x0=1e9,y0=1e9,x1=-1,y1=-1;
  for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)if(d[(y*im.width+x)*4+3]>40){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  return im.bb={x0,y0,x1,y1};}
// the figure in a frame, measured once: the centre of its pixels (cx, cy), and its boots: the middle of the opaque
// pixels in its lowest rows (fx) and its sole (fy)
function figOf(im){if(im.fig)return im.fig;if(!loaded(im)||!im.width)return {cx:48,cy:52,fx:48,fy:96};const b=boxOf(im),[,g]=mk(im.width,im.height);g.drawImage(im,0,0);
  const d=g.getImageData(0,0,im.width,im.height).data;let sx=0,sy=0,n=0,f0=1e9,f1=-1;
  for(let y=b.y0;y<=b.y1;y++)for(let x=b.x0;x<=b.x1;x++)if(d[(y*im.width+x)*4+3]>40){sx+=x;sy+=y;n++;if(y>=b.y1-3){f0=Math.min(f0,x);f1=Math.max(f1,x);}}
  return im.fig=n?{cx:sx/n,cy:sy/n,fx:(f0+f1)/2,fy:b.y1+1}:{cx:im.width/2,cy:im.height/2,fx:im.width/2,fy:im.height};}
// (the placements that stand a figure on its boots, so a change between them keeps the boots still)
const footKind=k=>k.startsWith("feet:")&&!k.startsWith("feet:fall")&&!k.startsWith("feet:work");
const BLEND_S=.24;
// where a standing clip is placed across: its first frame's boots, set where the idle clip's are, so every standing
// clip (breathing, walking, belaying, cheering, stumbling) has the boots on the same spot and switching between them
// never slides the figure; the idle clip itself stays where its middle always put it. (Kneeling to work, and a fall,
// have no boots to stand on: those keep their middle.)
function clipX(A,k){const C=A.clipX||(A.clipX={});if(C[k]!=null)return C[k];const f=A.clips[k][0],b=boxOf(f);
  if(k==="fall"||k==="work"){const v=(b.x0+b.x1)>>1;if(loaded(f))C[k]=v;return v;}
  const i0=A.clips.idle[0],bi=boxOf(i0),v=figOf(f).fx-(figOf(i0).fx-((bi.x0+bi.x1)>>1));
  // (kept only once both pictures are in, so a frame still loading is measured again later)
  if(loaded(f)&&loaded(i0))C[k]=v;return v;}
// a climbing frame's reaching hand: the rightmost opaque pixel in the top quarter of its figure, and that row
function handOf(im){if(im.hand)return im.hand;const b=boxOf(im),[,g]=mk(im.width,im.height);g.drawImage(im,0,0);
  const d=g.getImageData(0,0,im.width,im.height).data,y1=b.y0+((b.y1-b.y0)>>2);let hx=b.x0,hy=b.y0;
  for(let y=b.y0;y<=y1;y++)for(let x=b.x1;x>hx;x--)if(d[(y*im.width+x)*4+3]>40){hx=x;hy=y;break;}
  return im.hand={x:hx,y:hy};}
// a climbing frame's toes: the rightmost opaque pixel in the lowest quarter of its figure, and that row
function feetOf(im){if(im.feet)return im.feet;const b=boxOf(im),[,g]=mk(im.width,im.height);g.drawImage(im,0,0);
  const d=g.getImageData(0,0,im.width,im.height).data,y0=b.y1-((b.y1-b.y0)>>2);let fx=b.x0,fy=b.y1;
  for(let y=y0;y<=b.y1;y++)for(let x=b.x1;x>fx;x--)if(d[(y*im.width+x)*4+3]>40){fx=x;fy=y;break;}
  return im.feet={x:fx,y:fy};}
// (a climber who changes character keeps the old art on screen until the new one has loaded, then swaps)
function loadClimber(L){const who=CLIMBER_ART[L.name],A={clips:{},ready:0,who};let left=1;if(!L.art||!L.art.ready)L.art=A;
  const done=()=>{A.ready=1;if(L.art!==A&&CLIMBER_ART[L.name]===who){L.art=A;if(typeof PORT!=="undefined")PORT.delete(L);if(typeof S!=="undefined")S.hudHtml=null;}};
  const img=src=>{left++;const im=new Image();im.onload=()=>{if(--left===0)done();};im.onerror=im.onload;im.src=src;return im;};
  for(const [k,n] of Object.entries(CLIP_N))A.clips[k]=Array.from({length:n},(_,i)=>img(asset(`assets/climbers/${who}/${k}/${i}.png`)));
  A.front=img(asset(`assets/climbers/${who}/south.png`));if(--left===0)done();
  // the extra clips ride at the end of the clips whose placement they share: both rests after the climb's frames
  // (hand up as in frame 3, then as in frame 7), the dangle after the fall's
  const extra=(dir,n,done)=>{const fr=[];let k=n;for(let i=0;i<n;i++){const im=new Image();im.onload=()=>{if(!--k)done(fr);};im.src=asset(`assets/climbers/${who}/${dir}/${i}.png`);fr.push(im);}};
  extra("dangle",REST_N,a=>extra("tumble",TUMBLE_N,b=>{A.clips.fall.push(...a,...b);A.dangle=1;A.tumble=1;}));
  extra("rest",REST_N,a=>{A.clips.climb.push(...a);A.rest=1;extra("yes",REST_N,b=>{A.clips.climb.push(...b);A.yes=1;});});
  extra("mantle",MANTLE_N,a=>{A.mantle=a;A.mantleAt=MANTLE_SK[who];});
  extra("look",STAND_N,a=>extra("drink",STAND_N,b=>extra("land",LAND_N,c=>extra("sit",SIT_N,d=>{A.clips.idle.push(...a,...b,...c,...d);A.stand=1;A.sit=1;extra("slump",SLUMP_N,e=>{A.clips.idle.push(...e);A.slump=1;});}))));}
loadClimber(LOOK.me);loadClimber(LOOK.mate);
/* the climbers a player can be. The two new ones are drawn over the first two's frames (the same poses, so the same
   grips on the rock and the same pull-up over a ledge), so they share those two's measurements */
for(const c of CHARS)if(c.base){CLIMB_GEO[c.id]=CLIMB_GEO[c.base];MANTLE_SK[c.id]=MANTLE_SK[c.base];TIE_GEO[c.id]=TIE_GEO[c.base];}
// (player one's climber and player two's)
function setChars(a,b){for(const [k,who] of [["me",a],["mate",b]]){if(!CHARS.some(c=>c.id===who)||CLIMBER_ART[k]===who)continue;CLIMBER_ART[k]=who;loadClimber(LOOK[k]);}}
// all of the climb's pictures are in (until then the scene draws simple stand-ins; the loading screen waits for this)
const artReady=()=>!!(ART.valley&&ART.rockLo&&ART.ledge&&ART.tent&&ART.trees[0]&&ART.trees[1]&&ART.ground&&LOOK.me.art.ready&&LOOK.mate.art.ready);
function ik(rx,ry,tx,ty,a,b,bend){let dx=tx-rx,dy=ty-ry,d=Math.hypot(dx,dy)||1e-4;const m=a+b-.01;if(d>m){tx=rx+dx/d*m;ty=ry+dy/d*m;d=m;}
  const ang=Math.atan2(ty-ry,tx-rx),j=ang+bend*Math.acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1));return [rx+Math.cos(j)*a,ry+Math.sin(j)*a,tx,ty];}
// sprite box and the hips' place in it; HANG is where the near hand sits (from the hips) when hanging on a hold
const SPR={W:76,H:100,hx:34,hy:58},HANG=[21,-46],LEG=38;
// a move up the wall over time 0..1: still while the hand reaches (the first 42%), then a smooth heave up
const REACH_PULL=k=>{if(k<.42)return 0;const t=(k-.42)/.58;return t*t*(3-2*t);};
const POSES={
  hang:  {hn:[21,-46],hf:[19,-36],fn:[13,22],ff:[10,11],lean:14},
  reachL:{hn:[22,-52],hf:[19,-30],fn:[13,26],ff:[13,8],lean:12,eff:1},
  reachR:{hn:[19,-30],hf:[22,-51],fn:[13,8],ff:[13,26],lean:12,eff:1},
  pull:  {hn:[21,-34],hf:[19,-37],fn:[14,6],ff:[11,11],lean:18,eff:1,dy:-2},
  crouch:{hn:[21,-40],hf:[19,-37],fn:[14,7],ff:[11,7],lean:20,eff:1,dy:3},
  jump:  {hn:[18,-50],hf:[21,-48],fn:[5,30],ff:[9,26],lean:6,eff:1,air:1},
  mantle:{hn:[24,-18],hf:[22,-20],fn:[16,-2],ff:[8,27],lean:34,eff:1},
  chalk: {hn:[21,-46],hf:[-3,3],fn:[13,22],ff:[10,11],lean:14},
  shake1:{hn:[21,-46],hf:[-6,13],fn:[13,22],ff:[10,11],lean:14},
  shake2:{hn:[21,-46],hf:[0,16],fn:[13,22],ff:[10,11],lean:14},
  stand: {hn:[7,10],hf:[-5,10],fn:[5,35],ff:[-3,35],lean:2},
  stand2:{hn:[7,11],hf:[-5,11],fn:[5,35],ff:[-3,35],lean:2,dy:1},
  hop:   {hn:[13,-6],hf:[6,-8],fn:[6,35],ff:[-2,35],lean:6,dy:4},
  look:  {hn:[15,-40],hf:[-5,10],fn:[5,35],ff:[-3,35],lean:-4,up:1},
  cheer1:{hn:[9,-50],hf:[-3,-48],fn:[6,32],ff:[-4,33],lean:0,dy:-8,air:1,joy:1},
  cheer2:{hn:[15,-38],hf:[-7,-36],fn:[5,35],ff:[-3,35],lean:0,joy:1},
  fall1: {hn:[-13,-38],hf:[18,-34],fn:[-10,22],ff:[13,19],lean:-12,oh:1},
  fall2: {hn:[-5,-46],hf:[19,-24],fn:[8,26],ff:[-13,16],lean:-6,oh:1}};
function hexRGB(h){const n=parseInt(h.slice(1,7),16);return [n>>16&255,n>>8&255,n&255];}
function tone(h,k){const c=hexRGB(h),t=k<0?[20,12,10]:[255,250,232],a=Math.abs(k);return "#"+c.map((v,i)=>Math.round(v+(t[i]-v)*a).toString(16).padStart(2,"0")).join("");}
const farOf=p=>({l:p.m,m:p.d,d:tone(p.d,-.35),plaid:p.plaid});
function pixelSprite(L,pose,o){
  const P=POSES[pose]||POSES.stand,{W,H}=SPR,out=new Array(W*H).fill(null);
  // a layer: parts painted with explicit light, then one dark outline around the layer's silhouette
  const layer=paint=>{const b=new Array(W*H).fill(null),set=(x,y,c)=>{x=Math.round(x);y=Math.round(y);if(x>=0&&y>=0&&x<W&&y<H&&c)b[y*W+x]=c;},
      get=(x,y)=>x>=0&&y>=0&&x<W&&y<H?b[y*W+x]:null;
    // the colour of a lit surface: n is the outward normal (unit-ish), light comes from the upper left
    const shade=(pal,nx,ny,x,y)=>{const li=-.6*nx-.8*ny;let k=li>.3?"l":li<-.32?"d":"m";
      if(pal.plaid){const a=((x|0)%4+4)%4===0,c=((y|0)%4+4)%4===1;if(a&&c)return "#2a1018";if(a||c)k=k==="l"?"m":k==="m"?"d":"d";}
      return pal[k];};
    // a tapered capsule from (x0,y0) radius r0 to (x1,y1) radius r1
    const cap=(x0,y0,x1,y1,r0,r1,pal)=>{const dx=x1-x0,dy=y1-y0,L2=dx*dx+dy*dy||1e-4,R=Math.max(r0,r1)+1;
      for(let y=Math.floor(Math.min(y0,y1)-R);y<=Math.ceil(Math.max(y0,y1)+R);y++)for(let x=Math.floor(Math.min(x0,x1)-R);x<=Math.ceil(Math.max(x0,x1)+R);x++){
        const t=clamp(((x-x0)*dx+(y-y0)*dy)/L2,0,1),cx=x0+dx*t,cy=y0+dy*t,r=lerp(r0,r1,t),ex=x-cx,ey=y-cy,d=Math.hypot(ex,ey);
        if(d<=r+.1)set(x,y,shade(pal,ex/(r||1),ey/(r||1),x,y));}};
    const ell=(cx,cy,rx,ry,pal,clip)=>{for(let y=Math.floor(cy-ry);y<=Math.ceil(cy+ry);y++)for(let x=Math.floor(cx-rx);x<=Math.ceil(cx+rx);x++){
        const ex=(x-cx)/rx,ey=(y-cy)/ry;if(ex*ex+ey*ey<=1.05&&(!clip||clip(x,y)))set(x,y,shade(pal,ex,ey,x,y));}};
    paint({set,get,cap,ell,shade});
    for(let i=0;i<W*H;i++){const x=i%W,y=(i/W)|0;
      if(b[i])out[i]=b[i];else if(get(x-1,y)||get(x+1,y)||get(x,y-1)||get(x,y+1))out[i]=OUTLINE;}};
  const dy=P.dy||0,hx=SPR.hx,hy=SPR.hy+dy,fy=SPR.hy+(P.air?dy:0),a=(P.lean||0)*Math.PI/180,rot=(x,y)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
  const at=(x,y)=>{const [u,v]=rot(x,y);return [hx+u,hy+v];};
  const [sx,sy]=at(1,-23),[nx,ny]=at(1,-26),[cx,cy]=[nx+1+Math.sin(a)*3,ny-7-(P.up?0:0)];
  const arm=(d,h,far)=>{const tx=hx+h[0],ty=hy+h[1],[ex,ey,wx,wy]=ik(sx,sy,tx,ty,14,13,ty<sy?-1:1),top=far?farOf(L.top):L.top,sk=far?farOf(SKIN):SKIN;
    d.cap(sx,sy,ex,ey,3.8,3.2,top);d.cap(ex,ey,wx,wy,3.2,2.7,top);
    const hx2=wx+(wx-ex)/13*2.5,hy2=wy+(wy-ey)/13*2.5;d.cap(wx-(wx-ex)/13*.5,wy-(wy-ey)/13*.5,hx2,hy2,1.6,2.2,sk);};
  const leg=(d,f,far)=>{const tx=hx+f[0],ty=fy+f[1],[kx,ky,ax,ay]=ik(hx,hy+2,tx,ty,17,17,-1),pt=far?farOf(L.pants):L.pants,bt=far?farOf(L.boot):L.boot;
    d.cap(hx,hy+2,kx,ky,4.8,4,pt);d.cap(kx,ky,ax,ay,4,3.3,pt);
    // a laced hiking boot pointing toward the wall, with a dark sole
    d.cap(ax-1,ay,ax+4,ay+1.5,3,2.4,bt);for(let x=Math.round(ax)-3;x<=Math.round(ax)+6;x++)d.set(x,Math.round(ay)+3,"#2a1a10");
    d.set(Math.round(ax)+1,Math.round(ay)-2,bt.l);};
  // far limbs first, a shade darker
  layer(d=>{arm(d,P.hf,1);});
  layer(d=>{leg(d,P.ff,1);});
  // the pack: a tall rucksack on the back with a rolled mat on top, a coiled rope and a side pocket
  layer(d=>{const [p0x,p0y]=at(-10,-4),[p1x,p1y]=at(-11,-25);d.cap(p0x,p0y,p1x,p1y,6.5,7,L.pack);
    const [fx,fy2]=at(-10,-26);d.ell(fx,fy2,6.5,3,{l:L.pack.m,m:L.pack.d,d:tone(L.pack.d,-.3)});
    const [r0x,r0y]=at(-16,-31),[r1x,r1y]=at(-4,-31);d.cap(r0x,r0y,r1x,r1y,2.6,2.6,L.roll);
    const [kx,ky]=at(-15,-8);for(let k=0;k<14;k++){const q=k/14*6.283;d.set(kx+Math.cos(q)*3.2,ky+Math.sin(q)*3.6,L.coil);}
    const [qx,qy]=at(-6,-6);d.ell(qx,qy,2.5,3.5,{l:L.pack.m,m:L.pack.d,d:tone(L.pack.d,-.3)});});
  // body: torso, harness and gear, the near leg, scarf
  layer(d=>{d.cap(hx,hy-2,sx,sy+2,6.8,8,L.top);
    if(L.zip){for(let k=0;k<22;k++){const [x,y]=at(6,-3-k);if(d.get(Math.round(x),Math.round(y)))d.set(x,y,L.top.d);}}
    // harness: a waist belt with a buckle, and carabiners clipped at the hip
    for(let x=-7;x<=7;x++){const [u,v]=at(x,1);d.set(u,v,"#34343c");const [u2,v2]=at(x,0);if(d.get(Math.round(u2),Math.round(v2)))d.set(u2,v2,"#4a4a54");}
    const [bx,by]=at(5,0);d.set(bx,by,"#c7ccd4");d.set(bx+1,by,"#c7ccd4");
    for(let i=0;i<(o.gear|0);i++){const [gx,gy]=at(-5+i*3,3),c=i%2?"#f2b233":"#c7ccd4";for(let k=0;k<4;k++)d.set(gx,gy+k,c);d.set(gx+1,gy+3,c);}
    // a pack strap over the shoulder
    for(let k=0;k<16;k++){const [x,y]=at(-2+k*.35,-22+k*1.1);d.set(x,y,tone(L.pack.d,-.2));}
    leg(d,P.fn,0);
    if(L.scarf){const fl=o.flap?1:0;d.cap(nx-4,ny+1,nx+4,ny+1,2,2,L.scarf);d.cap(nx-4,ny+2,nx-10,ny+5+fl,2,1.4,L.scarf);}});
  // the near arm goes over the body but under the head, so a raised arm never hides the face
  layer(d=>{arm(d,P.hn,0);});
  // head: skull, face in profile, hair or beard, then the beanie
  layer(d=>{const hr=L.hair;
    if(L.long){d.cap(cx-3,cy-2,cx-6,cy+14,4.2,3.4,hr);}
    d.cap(nx,ny+2,nx+1,ny-2,2.6,2.6,SKIN); // neck
    d.ell(cx,cy,6,7,{l:SKIN.l,m:SKIN.m,d:SKIN.m});for(let x=Math.round(cx)-1;x<=Math.round(cx)+4;x++)if(d.get(x,Math.round(cy)+6))d.set(x,Math.round(cy)+6,SKIN.d);
    // short hair at the back of the head and an ear
    if(!L.long)for(let y=cy-2;y<=cy+4;y++)for(let x=cx-6;x<=cx-2;x++)if(d.get(Math.round(x),Math.round(y)))d.set(x,y,d.shade(hr,(x-cx)/6,(y-cy)/7,x,y));
    if(L.long)for(let y=cy-2;y<=cy+3;y++)for(let x=cx-6;x<=cx-1;x++)if(d.get(Math.round(x),Math.round(y)))d.set(x,y,d.shade(hr,(x-cx)/6,(y-cy)/7,x,y));
    d.set(cx-1,cy+1,SKIN.d);d.set(cx-1,cy+2,SKIN.d);d.set(cx-2,cy+1,SKIN.m);
    // nose, eye and brow facing the wall
    const ex=cx+3,ey=cy-(P.up?2:0);
    d.set(cx+6,cy+1,SKIN.m);d.set(cx+7,cy+1,SKIN.d);d.set(cx+6,cy+2,SKIN.d);
    if(P.oh){d.set(ex,ey-1,"#ffffff");d.set(ex,ey,"#ffffff");d.set(ex+1,ey,OUTLINE);d.set(ex+1,ey-1,"#ffffff");}
    else if(o.blink||P.eff){d.set(ex,ey,OUTLINE);d.set(ex+1,ey,OUTLINE);}
    else{d.set(ex,ey,OUTLINE);d.set(ex,ey-1,OUTLINE);d.set(ex+1,ey-1,"#ffffff");}
    for(let x=ex-1;x<=ex+2;x++)d.set(x,ey-2-(P.eff?0:0),hr.d);
    if(L.freck){d.set(cx+3,cy+2,SKIN.d);d.set(cx+5,cy+2,SKIN.d);}
    // a full beard over jaw and chin, with the mouth showing through; otherwise just a mouth
    if(L.beard){for(let y=cy+1;y<=cy+9;y++)for(let x=cx-2;x<=cx+7;x++){const inHead=d.get(x,y),chin=y>cy+5&&x>=cx-1&&x<=cx+5-Math.max(0,y-cy-7)*2;
        if((inHead&&y>=cy+3&&x>=cx-1)||chin)d.set(x,y,d.shade(hr,(x-cx-2)/6,(y-cy-3)/6,x,y));}
      for(let x=cx+4;x<=cx+6;x++)d.set(x,cy+4,P.oh||P.joy?"#5a1a14":hr.d);}
    else{if(P.oh||P.joy){d.set(cx+5,cy+4,"#5a1a14");d.set(cx+6,cy+4,"#5a1a14");d.set(cx+5,cy+5,"#8c2a1d");}else{d.set(cx+5,cy+4,"#a04a3a");d.set(cx+6,cy+4,SKIN.d);}}
    // beanie: a dome over the crown, a ribbed fold-up band, an optional stripe and bobble
    d.ell(cx-1,cy-4,7,6.5,L.hat,(x,y)=>y<=cy-2);
    for(let x=Math.round(cx)-7;x<=Math.round(cx)+6;x++)for(let y=Math.round(cy)-3;y<=Math.round(cy)-1;y++){if(x>cx+5&&y>cy-2)continue;d.set(x,y,(x&1)?L.band.m:L.band.d);}
    if(L.stripe)for(let x=Math.round(cx)-7;x<=Math.round(cx)+5;x++)if(d.get(x,Math.round(cy)-6))d.set(x,Math.round(cy)-6,L.stripe);
    if(L.pom)d.ell(cx-3,cy-11,2.6,2.4,L.pom);});
  const [c,g]=mk(W,H);
  for(let i=0;i<W*H;i++)if(out[i]){g.fillStyle=out[i];g.fillRect(i%W,(i/W)|0,1,1);}
  return c;}
class Rig{
  constructor(L,hold,rest){this.L=L;this.hold=hold;this.rest=rest;this.mode="stand";this.N={x:0,y:0};this.v={x:0,y:0};
    this.h=[{x:0,y:0},{x:0,y:0}];this.hi=0;this.gx=0;this.gy=0;this.cheer=0;this.dizzy=0;this.fall=null;this.cnt=0;
    this.mv=null;this.clip=null;this.pose="stand";this.dir=1;this.idleAt=0;this.ph=Math.random()*6;this.cache=new Map();}
  pelvis(){return {x:this.N.x,y:this.N.y};}
  // where the rope ties in: the front of the harness, where the sprite was last drawn (see draw)
  tie(){return this.tieW||{x:this.N.x,y:this.N.y};}
  // the hang spot: N is the hips; the near hand sits HANG from them on hold i
  hangAt(i){const a=this.hold(i);return {x:a[0]-HANG[0],y:a[1]-HANG[1]};}
  play(frames,loop=-1){this.clip={frames:frames.map(([p,ms])=>[p,Math.max(40,ms)]),loop,i:0,t:0};this.pose=frames[0][0];}
  standLoop(){this.play([["stand",650],["stand2",650]],0);}
  // (ease, optional, shapes the move: it maps the time 0..1 to how far along the body is)
  slide(x,y,d,wait=0,ease=null){if(this.mode==="climb"&&Math.abs(y-this.N.y)>.5)this.lastDir=y<this.N.y?1:-1;this.mv={x0:this.N.x,y0:this.N.y,x1:x,y1:y,t:0,d:Math.max(d,.001),wait,ease};}
  // (still on the wall only once a move has really ended: between two moves of a climb there can be a frame with no
  // move under way, and taking that for stopped flashed the resting grip for a frame at every hold)
  isStill(){return !this.mv&&FX.time-(this.mvEnd??-9)>.3;}
  // the height the climbing cycle is read at: the body's own, shifted so that a climb starting from rest starts at the
  // top of a cycle (from the grip they hang on), whatever the hold's height; so the first move never jumps
  cy(){return this.N.y-(this.cOff||0);}
  cycSync(still){if(this.mode!=="climb"){this.cOff=0;this.wasStill=null;return;}
    if(!still&&this.wasStill!==false){const D=-this.N.y,k=Math.round((D+(this.cOff||0))/CYC_H);this.cOff=k*CYC_H-D;}this.wasStill=still;}
  // stopping on the wall: a move ends anywhere in the climbing cycle (holds and the cycle have different spacings),
  // but hanging still shows the full grip that ends a half of the cycle, so the climber finishes the half they're in,
  // the way they were going: the still pose then is the very frame they stopped on, with no snap
  settle(dir,msPerHalf){if(this.mode!=="climb"||this.mantling)return 0;dir=this.lastDir||dir; // (on the way it was going, never back)
    const D=-this.cy(),h=D/CYC_H,
    T=(Math.abs(h-Math.round(h))<.03?Math.round(h):dir<0?Math.floor(h):Math.ceil(h))*CYC_H,dy=Math.abs(T-D);
    if(dy<.3)return 0;const d=Math.max(.08,dy/CYC_H*msPerHalf/1000);this.slide(this.N.x,this.N.y-(T-D),d);return d*1000;}
  calm(){this.idleAt=FX.time+6+Math.random()*4;}
  standAt(x,y){this.after=null;this.stoodAt=FX.time;this.noSit=false;this.pend=null;this.gFast=0;this.mantling=false;this.mode="stand";this.fall=null;this.mv=null;this.gx=x;this.gy=y;this.N.x=x;this.N.y=y-LEG;this.standLoop();this.calm();this.pin();}
  grab(i){this.after=null;this.mode="climb";this.fall=null;this.mv=null;this.cOff=0;this.wasStill=null;this.hi=i;const p=this.hangAt(i);this.N.x=p.x;this.N.y=p.y;this.play([["hang",1e9]]);this.calm();this.pin();}
  // one move up the wall: the free hand reaches for the next hold while the body stays put, then the climber pulls
  // up onto it in one quick, eased heave (the climb clip plays across both halves, see artFrame)
  stepUp(d){const n=++this.hi,p=this.hangAt(n),ms=d*1000;this.mode="climb";this.slide(p.x,p.y,d);
    this.play([[n%2?"reachR":"reachL",ms*.5],["pull",ms*.5],["hang",1e9]]);this.calm();}
  dyno(d){const ms=d*1000;this.hi+=2;const p=this.hangAt(this.hi);this.mode="climb";this.slide(p.x,p.y,d*.6,d*.3);
    this.play([["crouch",ms*.3],["jump",ms*.6],["pull",ms*.1],["hang",1e9]]);this.calm();}
  stepDown(d){if(this.hi-2<0)return;const n=--this.hi,p=this.hangAt(n),ms=d*1000;this.slide(p.x,p.y,d);
    this.play([["pull",ms*.5],[n%2?"reachL":"reachR",ms*.5],["hang",1e9]]);this.calm();}
  reachFrom(i,d){const ms=d*1000,first=this.mode==="fall"?"pull":"hop";this.mode="climb";this.fall=null;this.hi=i;const p=this.hangAt(i);
    this.slide(p.x,p.y,d*.6,d*.4);this.play([[first,ms*.4],["jump",ms*.6],["hang",1e9]]);this.calm();}
  // over the edge and onto their feet. With the pull-up frames in, those play where the climber hangs (the body's
  // own point slides up meanwhile, for the rope and the camera); without them the body just slides up
  // (tip: the x of the ledge's outer edge, or null for the summit, where they just come up in front of them)
  topOut(x,y,d,tip){const A=this.L.art;
    if(A&&A.mantle&&this.mode==="climb"){const M=A.mantleAt,P=climbAt(this.L,this.cy(),true),x0=P.x+M.off[0],y0=P.y+M.off[1],n=MANTLE_N-1;
      const xe=(tip!=null?tip+MANTLE_IN:x0+M.foot[0]+22)-M.foot[n];
      this.mt={x0,y0,s0:y0+M.sole[0],xe,se:y,t0:FX.time,d};x=xe+M.foot[n];}else this.mt=null;
    this.mantling=true;this.slide(x,y-LEG,d,0,k=>k*k*(3-2*k));this.play([["mantle",d*600],["hop",1e9]]);}
  // the other way: from standing on a ledge, back down over its edge to hang on the wall under it, the pull-up's
  // frames played backwards (with no pull-up frames, a short slide down to the hold)
  lowerOff(i,tip,d){const A=this.L.art,p=this.hangAt(i);
    if(!(A&&A.mantle))return false;
    // (the pull-up's frames start from the still grip with the right hand high: lower to a hang with that grip)
    const hy=climbPhase(p.y,true).f===5?p.y:p.y+CYC_H,M=A.mantleAt,P=climbAt(this.L,hy,true),x0=P.x+M.off[0],y0=P.y+M.off[1],n=MANTLE_N-1;
    const xe=(tip!=null?tip+MANTLE_IN:x0+M.foot[0]+22)-M.foot[n];
    this.mode="climb";this.fall=null;this.hi=i;this.mantling=true;
    this.mt={x0,y0,s0:y0+M.sole[0],xe,se:this.N.y+LEG,t0:FX.time,d,rev:true};
    this.slide(p.x,hy,d,0,k=>k*k*(3-2*k));this.play([["mantle",d*600],["hang",1e9]]);return {hy,y:p.y,x:p.x};}
  // where a pull-up onto the ledge at tip ends, so a climb back down starts from the same spot
  lowerFrom(i,tip){const A=this.L.art,p=this.hangAt(i);if(!(A&&A.mantle))return null;const hy=climbPhase(p.y,true).f===5?p.y:p.y+CYC_H,M=A.mantleAt,P=climbAt(this.L,hy,true),n=MANTLE_N-1;
    const x0=P.x+M.off[0];return (tip!=null?tip+MANTLE_IN:x0+M.foot[0]+22)-M.foot[n]+M.foot[n];}
  // (hard: off a fall, they land in a crouch and get up slowly)
  land(x,y,hard){this.standAt(x,y);this.play(hard&&this.L.art&&this.L.art.stand?[["landed",LAND_MS],["stand",650],["stand2",650]]:[["hop",160],["stand",650],["stand2",650]],1);}
  // off the wall and down onto a ledge: the body eases across in a short hop, then stands
  dropTo(x,y,d){this.mantling=false;this.mode="stand";this.fall=null;this.gx=x;this.gy=y;this.slide(x,y-LEG,d);this.play([["hop",d*1000+160],["stand",650],["stand2",650]],1);this.calm();}
  // on a ledge: walk to x at a steady pace (facing the way they go; standing again on arrival), or kneel to work
  // facing dir; both return how long the walk takes in ms
  // (sitting down to wait, they get to their feet first: the walk starts once they're up, and the time returned
  // covers both)
  walkTo(x,speed=WALK){const d=Math.abs(x-this.N.x)/speed;if(d<.05){if(this.mode!=="walk")this.mode="stand";return 0;}
    if(this.mode==="stand"&&this.sit>.02){this.noSit=true;this.pend={x,speed};return (this.sit*SIT_UP+d)*1000;}
    // (in the middle of a look up the wall or a drink, the arm comes back down first, quickly: the gesture goes up and
    // back the same way, so from the matching frame on the way down it plays on at GEST_FAST times its pace, then
    // they walk)
    if(this.mode==="stand"&&this.gesturing()){const c=this.clip;if(c.t<STAND_MS/2)c.t=STAND_MS-c.t;this.gFast=GEST_FAST;this.pend={x,speed};
      return ((STAND_MS-c.t)/GEST_FAST/1000+d)*1000;}
    this.mode="walk";this.dir=x>this.N.x?1:-1;this.slide(x,this.N.y,d);this.gx=x;return d*1000;}
  gesturing(){return !!(this.clip&&(this.pose==="slook"||this.pose==="sdrink")&&this.clip.i===0&&this.L.art&&this.L.art.stand);}
  work(dir){this.mode="work";this.mv=null;this.dir=dir;}
  // off the wall: pushed out into the air (push, px/s away from the rock) with a little hop. With a rope anchor the
  // rope catches the climber len from it and they swing on it; with a floor instead they land on their feet there
  startFall(ax,ay,len,push=40,floor=null){this.mode="fall";this.mv=null;this.fall={ax,ay,len,caught:0,floor,t0:FX.time};
    this.v.y=-28;this.v.x=-push;this.play([["fall1",110],["fall2",110]],0);}
  // the belayer on the ground is dragged a stumbling step toward the climber, then braces again
  yank(){if(this.mode!=="stand")return this.jolt(5);const k=this.dir,x0=this.N.x;this.slide(x0+7*k,this.N.y,.12);
    // (then, on the scene's own clock, they step back to where they stood)
    this.after={t:FX.time+.26,fn:()=>{if(this.mode==="stand"&&!this.mv&&Math.abs(this.N.x-x0-7*k)<2)this.slide(x0,this.N.y,.45);}};
    // (the first half of the stumble only: further on, the clip carries the body so far forward it would jump back)
    this.play([["yank1",60],["yank2",80],["yank3",180],["yank2",140],["yank1",120],["stand",650],["stand2",650]],5);this.calm();}
  // a jolt on the wall: the body is snapped down a few pixels and springs back (see draw)
  jolt(a=6){this.joltT=FX.time;this.joltA=a;}
  // where the hands are in the world this frame (for chalk puffs)
  pin(){const P0=POSES[this.pose]||POSES.stand,hp=this.pelvis(),k=this.dir;
    this.h[0].x=hp.x+P0.hn[0]*k;this.h[0].y=hp.y+P0.hn[1];this.h[1].x=hp.x+P0.hf[0]*k;this.h[1].y=hp.y+P0.hf[1];}
  update(dt){
    if(this.after&&FX.time>=this.after.t){const f=this.after.fn;this.after=null;f();}
    const c=this.clip;
    if(c){c.t+=dt*1000*(this.gFast&&this.gesturing()?this.gFast:1);while(c.t>=c.frames[c.i][1]){c.t-=c.frames[c.i][1];if(c.i<c.frames.length-1)c.i++;else if(c.loop>=0)c.i=c.loop;else{c.t=0;break;}}
      const np=c.frames[c.i][0];if(np!==this.pose){if((np==="pull"||np==="hang")&&this.mode==="climb"&&this.pose!=="chalk"&&this.pose!=="rest"&&this.pose!=="yes"&&!this.pose.startsWith("shake"))sfx("grab");
        if(np==="chalk"&&this.mode==="climb")puff(this.h[0].x,this.h[0].y); // (a puff only when they chalk up)
        this.pose=np;}}
    if(this.mode==="fall"){const F=this.fall;this.v.y+=450*dt;this.N.x+=this.v.x*dt;this.N.y+=this.v.y*dt;
      // a floor (the meadow or a camp ledge): land on it, feet first, with a thud and a puff of dust
      if(F.floor!=null&&this.N.y>=F.floor){this.land(this.N.x,F.floor+LEG,true);this.dizzy=1.4;FX.shake=Math.max(FX.shake,.5);sfx("thud");pebbles(this);return;}
      if(F.ax!=null){const dx=this.N.x-F.ax,dy=this.N.y-F.ay,d=Math.hypot(dx,dy);
        // (slack while they're still above the anchor: they fall freely until they pass it)
        // the rope comes taut: it stretches a few pixels as it takes the weight (a stiff spring along the rope, damped
        // so it gives back only a little), the fall stops, and the belayer feels it; past the stretch it holds hard
        if(d>F.len&&dy>=0){const nx=dx/d,ny=dy/d,vr=this.v.x*nx+this.v.y*ny,x=d-F.len;
          if(!F.caught&&vr>0){F.caught=1;F.tc=FX.time;caught(this,vr);}
          const a=900*x+(vr>0?26:12)*vr;this.v.x-=nx*a*dt;this.v.y-=ny*a*dt;
          if(x>8){this.N.x=F.ax+nx*(F.len+8);this.N.y=F.ay+ny*(F.len+8);if(vr>0){this.v.x-=nx*vr;this.v.y-=ny*vr;}}}}
      // (swinging back in, the rock stops them: a soft bump off it)
      if(F.wall!=null&&this.N.x>F.wall){this.N.x=F.wall;if(this.v.x>0)this.v.x*=-.2;}
      const dm=Math.pow(.5,dt);this.v.x*=dm;this.v.y*=dm;}
    else if(this.mv){const m=this.mv;if(m.wait>0)m.wait-=dt;else{m.t+=dt;const k=Math.min(1,m.t/m.d),e=m.ease?m.ease(k):k;this.N.x=lerp(m.x0,m.x1,e);this.N.y=lerp(m.y0,m.y1,e);if(k>=1){this.mv=null;this.mvEnd=FX.time;};}}
    // (a walk ends a moment after the last step: a walk on at once, such as round a partner, then never shows a
    // standing frame in between)
    if(this.mode==="walk"&&!this.mv&&!this.pend&&FX.time-(this.mvEnd??-9)>.08){this.mode="stand";this.stoodAt=FX.time;this.noSit=false;this.standLoop();}
    // (the clips' sounds, in the game only: a footstep as each foot lands, a boot finding the rock on the wall, the
    // mallet coming down on a tent peg)
    if(FX.mode==="game"&&!this.hidden){const t=FX.time;let f=-1,k="";
      if(this.mode==="walk"){f=Math.floor(t*13+this.ph)%CLIP_N.walk;k=f===0||f===3?"step":"";}
      else if(this.mode==="climb"&&!this.mantling){f=climbPhase(this.cy(),this.isStill()).f;k=f%6===3?"scuff":f%6===1?"grab":"";}
      else if(this.mode==="work"){f=Math.floor(t*7+this.ph)%CLIP_N.work;k=f===3?"hammer":"";}
      if(f!==this.sndF){this.sndF=f;if(k)sfx(k);}}
    if(this.dizzy>0)this.dizzy-=dt;
    if(this.mode==="stand"){if(this.cheer>0){this.cheer-=dt;if(!(this.clip&&this.clip.joy)){this.play([["cheer1",170],["cheer2",170]],0);this.clip.joy=1;}if(this.cheer<=0)this.standLoop();}
      else if(this.clip&&this.clip.joy)this.standLoop();}
    if(!this.mv&&!this.pend&&(this.mode==="climb"||this.mode==="stand")&&this.cheer<=0&&FX.time>this.idleAt&&!RM.matches){this.calm();
      if(this.mode==="climb")this.play(this.L.art&&this.L.art.rest&&climbPhase(this.cy(),true).f===5?[["rest",REST_MS],["hang",1e9]]:Math.random()<.5?[["chalk",900],["hang",1e9]]:[["shake1",110],["shake2",110],["shake1",110],["shake2",110],["shake1",110],["shake2",110],["hang",1e9]]);
      // (on their feet with nothing to do, they look up the wall or take a drink; while belaying they just glance up)
      else if(this.sit>0);
      else if(this.pose==="stand"||this.pose==="stand2"){const o=FX.A&&(this===FX.A.me?FX.A.mate:FX.A.me),busy=!this.L.art||!this.L.art.stand||(o&&(o.mode==="climb"||o.mode==="fall"));
        this.play(busy?[["look",1600],["stand",650],["stand2",650]]:[[Math.random()<.5?"slook":"sdrink",STAND_MS],["stand",650],["stand2",650]],1);}}
    // on the wall they face it; on a ledge they face their partner
    const other=FX.A&&(this===FX.A.me?FX.A.mate:FX.A.me);
    // up on a ledge with the partner still well down the wall: after a moment they sit down to wait, and get to
    // their feet again as the partner comes up to the ledge
    {const want=this.mode==="stand"&&!this.noSit&&!this.mv&&this.cheer<=0&&!(this.dizzy>0)&&this.L.art&&this.L.art.sit&&!RM.matches&&other&&other!==this&&other.mode==="climb"&&other.N.y>this.N.y+96;
      this.sitHold=want?(this.sitHold||0)+dt:0;
      this.sit=this.mode!=="stand"?0:clamp((this.sit||0)+(this.sitHold>SIT_AFTER?dt/SIT_DOWN:-dt/SIT_UP),0,1);
      if(this.pend&&this.sit<=0&&!this.gesturing()){const p=this.pend;this.pend=null;this.gFast=0;this.walkTo(p.x,p.speed);}}
    // two on the same stretch of wall pass each other side by side on the face: the second, drawn first, is the one
    // further back, so it takes a little of the rock's shade while they overlap (never pushed off into the air)
    const back=other&&this===FX.A.mate&&this.mode==="climb"&&(other.mode==="climb"||other.mode==="fall")&&Math.abs(other.N.y-this.N.y)<80?1:0;
    this.behind=(this.behind||0)+(back-(this.behind||0))*(1-Math.exp(-dt*6));
    if(this.mode==="climb")this.dir=1;
    // (standing, they turn to their partner, but only once they've stood a moment: someone who has just landed or just
    // stopped, and is about to walk on, never flips round for a few frames and back)
    else if(this.mode==="stand"&&!this.mv&&FX.time-(this.mvEnd??-9)>.6&&FX.time-(this.stoodAt??-9)>.6&&other&&other!==this&&Math.abs(other.N.x-this.N.x)>4)this.dir=other.N.x>this.N.x?1:-1;
    this.pin();
  }
  // the PixelLab frame for this pose: climbing poses pick a frame of the climb clip, a fall flails through its
  // arms-up frames, standing breathes through the idle clip and cheering plays the cheer clip, both by the clock
  // On the wall the climb clip plays in step with the body: each move up runs half the cycle (one hand reaching,
  // pulling and the feet stepping up) while the body slides to the next hold, and the next move runs the other half
  // with the other hand, so a run of moves loops the whole clip smoothly. Hanging still holds the frame the last
  // move ended on (a shake-out flicks to the next one); a fall flails through the arms-up frames.
  artFrame(t){
    // jolted on the wall (the rope jerked): snapped back off the rock, arms out, for a moment before grabbing on again
    // (while a move off a ledge or a fall waits to start, the body keeps the frame it had, so it never dips first)
    if(this.mode==="climb"){const n=CLIP_N.climb,still=this.isStill();this.cycSync(still);const f=climbPhase(this.cy(),still).f;
      // (a shake-out or a fist pump, from the still grip, played through once)
      if((this.pose==="rest"||this.pose==="yes")&&this.clip&&this.L.art[this.pose]&&still&&f===5&&this.clip.t<REST_MS)
        return ["climb",(this.pose==="yes"?n+REST_N:n)+Math.min(REST_N-1,Math.floor(this.clip.t/REST_MS*REST_N))];
      return ["climb",f];}
    // a fall: tipping back off the wall (two frames), then flailing on a loop; once the rope has caught them, they
    // hang back in the harness
    if(this.mode==="fall"){const F=this.fall,ft=FX.time-(F?F.t0:0);
      if(F&&F.caught)return this.L.art.dangle?["fall",CLIP_N.fall+Math.floor((FX.time-(F.tc||0))*7)%REST_N]:HANG_ART;
      return ["fall",ft<.1?1:ft<.2?2:this.L.art.tumble?CLIP_N.fall+REST_N+Math.floor((ft-.2)*10)%TUMBLE_N:3+Math.floor((ft-.2)*11)%3];}
    // sitting down to wait, seated (shifting a little now and then), or getting back up
    if(this.mode==="stand"&&this.sit>0&&this.L.art.sit){const b=CLIP_N.idle+2*STAND_N+LAND_N;
      return ["idle",b+(this.sit>=1?(Math.floor(t*.9+this.ph)%5===0?SIT_N-2:SIT_N-1):Math.floor(this.sit*(SIT_N-1)))];}
    // on the ground or a ledge with the partner climbing above: braced, paying out the rope
    if(this.mode==="stand"&&(this.pose==="stand"||this.pose==="stand2"||this.pose==="look")&&this.cheer<=0){const o=FX.A&&(this===FX.A.me?FX.A.mate:FX.A.me);
      if(o&&(o.mode==="climb"||o.mode==="fall")&&o.N.y<this.N.y-30)return ["belay",Math.floor(t*5+this.ph)%CLIP_N.belay];}
    if(this.mode==="walk")return ["walk",Math.floor(t*13+this.ph)%CLIP_N.walk];
    if(this.mode==="work")return ["work",Math.floor(t*7+this.ph)%CLIP_N.work];
    // a quiet moment on their feet (a look up the wall, a drink), or getting up after landing hard
    if(this.clip&&this.L.art.stand){const at=n=>Math.min(n-1,Math.floor(this.clip.t/(this.pose==="landed"?LAND_MS:STAND_MS)*n));
      if(this.pose==="slook")return ["idle",CLIP_N.idle+at(STAND_N)];
      if(this.pose==="sdrink")return ["idle",CLIP_N.idle+STAND_N+at(STAND_N)];
      if(this.pose==="landed")return ["idle",CLIP_N.idle+2*STAND_N+at(LAND_N)];
      if(this.pose==="slump"&&this.L.art.slump)return ["idle",CLIP_N.idle+2*STAND_N+LAND_N+SIT_N+Math.min(SLUMP_N-1,Math.floor(this.clip.t/SLUMP_MS*SLUMP_N))];}
    const m=ART_POSE[this.pose];if(m)return m;
    if(this.pose.startsWith("cheer"))return ["cheer",Math.floor(t*12+this.ph)%CLIP_N.cheer];
    return ["idle",Math.floor(t*4+this.ph)%CLIP_N.idle];}
  // the sprite is placed by a different point on the wall (where the climb puts the frame), in a fall and on a ledge
  // (the feet), and its clips are drawn on canvases of different sizes with the figure in different places on them,
  // so switching from one placement to another can move the figure even though nothing moved in the world. The gap
  // is measured on the figure itself, never on the canvas: standing clips keep the boots where they were, and any
  // other change keeps the body's middle (the centre of its pixels) where it was; what's left eases out over a moment
  blit(g,img,px,py,kind,ox,oy){const wx=px-ox,wy=py-oy,L=this.lastDraw,a=figOf(img),feet=footKind(kind);
    const cur={kind,feet,cx:wx+a.cx,cy:wy+a.cy,fx:wx+a.fx,fy:wy+a.fy};
    if(L&&L.kind!==kind){const both=L.feet&&feet,dx=both?L.fx-cur.fx:L.cx-cur.cx,dy=both?L.fy-cur.fy:L.cy-cur.cy;
      // (a gap under a pixel and a half is just the pose; and a cut, far bigger, is not eased at all)
      this.blend=Math.abs(dx)+Math.abs(dy)>=1.5&&Math.abs(dx)+Math.abs(dy)<140?{dx,dy,t0:FX.time}:null;}
    let ex=0,ey=0;const B=this.blend;
    if(B){const k=(FX.time-B.t0)/BLEND_S;if(k>=1)this.blend=null;else{const s=1-smooth(k);ex=R0(B.dx*s);ey=R0(B.dy*s);}}
    for(const q of ["cx","fx"])cur[q]+=ex;for(const q of ["cy","fy"])cur[q]+=ey;
    this.lastDraw=cur;this.at=[px+ex,py+ey];if(FX.dry)return;
    // (one further back on the face: the sprite in a little of the rock's shade)
    const k=this.behind||0;if(k>.02){const [c,cg]=FX.shadeC&&FX.shadeC[0].width>=img.width&&FX.shadeC[0].height>=img.height?FX.shadeC:(FX.shadeC=mk(img.width,img.height));
      cg.globalCompositeOperation="copy";cg.drawImage(img,0,0);cg.globalCompositeOperation="source-atop";cg.fillStyle=`rgba(24,20,30,${(.32*k).toFixed(3)})`;cg.fillRect(0,0,img.width,img.height);
      g.drawImage(c,0,0,img.width,img.height,px+ex,py+ey,img.width,img.height);}else g.drawImage(img,px+ex,py+ey);}
  draw(g,t,ox,oy){if(this.hidden)return; // asleep in the tent
    // a jolt (the rope jerked) snaps the body down and lets it spring back over a third of a second
    // (and pulls it out from the wall a little, the way the rope tugs)
    const jt=FX.time-(this.joltT??-9),jd=jt<.35?this.joltA*Math.exp(-jt*9):0,jo=R0(jd*Math.cos(jt*28)),jx=-R0(jd*.7);
    const x=R0(this.N.x)+ox+jx,y=R0(this.N.y+(FX.sub||0))+oy+jo,A=this.L.art;
    if(this.mt&&this.mantling&&A&&A.mantle){const M=this.mt,S=A.mantleAt,k0=mantleK(clamp((FX.time-M.t0)/M.d,0,.999)),k=M.rev?.999-k0:k0,fi=k*MANTLE_N,i=Math.floor(fi),
        u=fi-i,j=Math.min(MANTLE_N-1,i+1),PF_=lerp(MANTLE_F[i],MANTLE_F[j],u),PP_=lerp(MANTLE_P[i],MANTLE_P[j],u),SO=lerp(S.sole[i],S.sole[j],u);
      // (a boot already stepping onto the ledge stands on its surface, never above it: step is the forward boot's sole)
      // (the body's path is continuous: between two frames it moves on toward the next frame's place, so each new pose
      // lands where the body already is rather than all the movement happening in one jump at the frame change)
      let X=R0(lerp(M.x0,M.xe,PF_)),Y=Math.max(R0(lerp(M.s0,M.se,PP_)-SO),M.se-S.step[i]);
      // (the first pull-up frame sits a few pixels from where the climbing frame left the body: that gap eases out
      // over a moment, as it does between any two clips, instead of snapping)
      {const a=figOf(A.mantle[i]),L=this.lastDraw;
        if(L&&L.kind!=="mantle"){const dx=L.cx-(X+a.cx),dy=L.cy-(Y+a.cy);this.mBlend=Math.abs(dx)+Math.abs(dy)>=1.5&&Math.abs(dx)+Math.abs(dy)<60?{dx,dy,t0:FX.time}:null;}
        const B=this.mBlend;if(B){const k=(FX.time-B.t0)/BLEND_S;if(k>=1)this.mBlend=null;else{const e=1-smooth(k);X+=R0(B.dx*e);Y+=R0(B.dy*e);}}
        // (handed on as the standing figure the next draw puts at the feet, so it joins up without a jump)
        this.lastDraw={kind:"mantle",feet:true,cx:X+a.cx,cy:Y+a.cy,fx:X+a.fx,fy:Y+a.fy};}
      if(!FX.dry)g.drawImage(A.mantle[i],X+ox,Y+oy);
      const tp=tieOf(A.who,"mantle",i);this.lastArt=["idle",0];this.tieW={x:X+tp[0],y:Y+tp[1]};return;}
    if(A&&A.ready){const [k,i]=this.lastArt=this.artFrame(t),fr=A.clips[k],b=boxOf(fr[0]),W=fr[0].width,flip=this.dir<0,key=`${A.who}|${k}|${i}|${flip}`; // (by character too: a climber who changes character never shows an old frame)
      let img=this.cache.get(key);
      if(!img){if(flip){const [c,cg]=mk(W,fr[i].height);cg.translate(W,0);cg.scale(-1,1);cg.drawImage(fr[i],0,0);img=c;}else img=fr[i];if(loaded(fr[i]))this.cache.set(key,img);}
      // on the wall the clip's raised hand and its wall-side edge sit on the hold; on a ledge the feet stand
      // LEG below the hips, the body centred on them (each clip anchored by its first frame, so it moves within it)
      // (on the wall the boots, not the reaching hand, set where the body sits: the toes go a few pixels into the
      // rock at their own height, so the climber hugs the face; a falling climber keeps the hand anchor)
      // (but out on the overhang under a camp ledge the rock at the boots lies well in from the hands, so there the
      // hands set it, as they do for the rope and the holds)
      // (on the wall: in steps with the frames, and far enough right that the reaching hand and the toes sit a
      // few pixels into the rock, so the climber is on the face, not beside it)
      // (on the wall: where the climb puts this frame, see climbAt; the rest and fist-pump frames, made from the still
      // grip, sit where it does)
      if(k==="climb"&&this.mode==="climb"&&!this.mantling){const P=climbAt(this.L,this.cy(),this.isStill());
        this.blit(g,img,P.x+ox+jx,P.y+R0(FX.sub||0)+oy+jo,"wall",ox,oy);}
      else if(k==="climb"){const P=climbAt(this.L,this.cy(),true);this.blit(g,img,P.x+ox,P.y+oy,"wall",ox,oy);}
      else{const cx=clipX(A,k);this.blit(g,img,x-R0(flip?W-1-cx:cx),y+LEG-b.y1,"feet:"+k+(flip?"<":">"),ox,oy);}
      // (the harness: the front of the belt as drawn on this very frame, mirrored with it)
      {const tp=tieOf(A.who,k,i);this.tieW={x:this.at[0]-ox+(flip?W-1-tp[0]:tp[0]),y:this.at[1]-oy+tp[1]};}}
    else{this.tieW=null;
      const P0=POSES[this.pose]||POSES.stand,blink=!P0.eff&&!P0.oh&&((t+this.ph*1.7)%3.9)<.13,flap=Math.floor(t*4+this.ph)%2,gear=this.gear|0;
      const key=`${this.pose}|${gear}|${blink?1:0}|${flap}|${this.dir}`;let img=this.cache.get(key);
      if(!img){const s=pixelSprite(this.L,this.pose,{gear,blink,flap});
        if(this.dir<0){const [c,cg]=mk(s.width,s.height);cg.translate(s.width,0);cg.scale(-1,1);cg.drawImage(s,0,0);img=c;}else img=s;
        this.cache.set(key,img);}
      if(!FX.dry)g.drawImage(img,x-(this.dir<0?SPR.W-SPR.hx:SPR.hx),y-SPR.hy);}
    if(FX.dry)return;
  }
}
/* ---------- rope: from the partner's harness through the clipped quickdraws to the leader's harness ----------
   A thin cord in the climbers' own tones: a one-pixel core with a one-pixel shade under it, no outline, so it sits in
   the picture the way the sprites do. Its slack tells the rule it stands for: level with each other it hangs in a
   soft loop, and the further apart the two are the straighter it runs, dead straight at the rope's limit (MAX_GAP
   pitches). It moves only when something happens: the slack eases to each new length (critically damped, so it
   settles without swinging), a fall caught on it pulls it straight for a moment, and a rope jerk straightens it with
   a twang. Spans keep their own slack by what they join (a harness, a hook, a ledge's lip), so a hook coming into
   the rope's path adds a span without disturbing the others. Standing together, it lies along the ground. */
const ROPE={l:"#ffc27a",m:"#e8792b",s:"#b3521a"};
// (the cord's three tones from the kit's colour: a little darker and greyer than the kit swatch, as a rope in the
// painted light is, and its shade darker still, so it never matches a jacket)
function ropeTones(){const k=ROPE.m+ROPE.s+ROPE.l;if(FX.ropeK===k)return FX.ropeT;
  const mix=(a,b,t)=>{const A=hexRGB(a),B=hexRGB(b);return "#"+A.map((v,i)=>R0(v+(B[i]-v)*t).toString(16).padStart(2,"0")).join("");},
    grey=(h,t)=>{const c=hexRGB(h),l=c[0]*.3+c[1]*.59+c[2]*.11;return "#"+c.map(v=>R0(v+(l-v)*t).toString(16).padStart(2,"0")).join("");};
  FX.ropeK=k;return FX.ropeT={l:grey(mix(ROPE.l,ROPE.m,.45),.2),m:grey(mix(ROPE.m,ROPE.s,.3),.2),s:grey(mix(ROPE.s,"#1c120e",.4),.15),k:mix(ROPE.s,"#1c120e",.55)};}
class Rope{
  constructor(){this.pins=[];this.spans=new Map();this.ground=null;this.P=[];}
  // pins: [{id,x,y}] from the second's harness to the leader's; o.slack 0..1 (how much give the rule leaves),
  // o.ground (the y they both stand on, or null), o.loose (paying out in a fall)
  update(pins,dt=0,o={}){this.pins=pins;this.ground=o.ground??null;const n=pins.length-1,seen=new Set();
    const ev=FX.time-(FX.ropeJerk??-9),taut=ev<(FX.ropeJerkKind==="catch"?.35:.6),h=Math.min(dt,.05);
    for(let i=0;i<n;i++){const a=pins[i],b=pins[i+1],key=a.id+">"+b.id,L=Math.hypot(b.x-a.x,b.y-a.y);seen.add(key);
      // (between two hooks on the wall the rope runs close to the rock; between a harness and the next pin it hangs)
      const free=(a.id==="mate"&&b.id!=="foot")||b.id==="me"||(b.id==="drop"&&a.id!=="foot")||a.id==="drop",cap=free?Math.min(10,1.5+L*.08):Math.min(2,.5+L*.02);
      let to=this.ground!=null?0:(o.slack??.5)*cap+(o.loose&&free?L*.12:0);if(taut)to=0;
      let s=this.spans.get(key);if(!s){this.spans.set(key,s={v:to,dv:0});continue;}
      // (straightening on a catch or a jerk is quick; giving slack back is slow, as a belayer pays it out)
      [s.v,s.dv]=damp(s.v,s.dv,to,taut?22:to>s.v?4.5:8,h);}
    for(const k of this.spans.keys())if(!seen.has(k))this.spans.delete(k);}
  // every pixel the rope passes through, in order from the second's harness to the leader's, as [x,y]
  points(ox,oy){const p=this.pins,out=[];if(!p||p.length<2)return out;
    const ev=FX.time-(FX.ropeJerk??-9),jerk=FX.ropeJerkKind!=="catch",tw=jerk&&ev<.6&&!RM.matches?3*(1-ev/.6)**2*Math.cos(ev*48):0,gy=this.ground;let lx=null,ly=null;
    for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],s=this.spans.get(a.id+">"+b.id),dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;
      // (a span on the ground hangs down to it and lies along it; one in the air bellies down, or, when it runs up the
      // wall, out from the rock)
      let nx,ny,sag;
      if(gy!=null){nx=0;ny=1;sag=Math.max(L*.5+14,gy+4-(a.y+b.y)/2);}
      else{let px=-dy/L,py=dx/L;if(py<0){px=-px;py=-py;}const v=clamp((Math.abs(dy)/L-.85)/.15,0,1);nx=px*(1-v)-v;ny=py*(1-v);const m=Math.hypot(nx,ny)||1;nx/=m;ny/=m;sag=s?s.v:0;}
      const mx=(a.x+b.x)/2+nx*sag*2,my=(a.y+b.y)/2+ny*sag*2,qx=-dy/L,qy=dx/L,n=Math.max(2,Math.ceil(L*1.5+sag*3));
      for(let k=0;k<=n;k++){const t=k/n,w=tw*Math.sin(Math.PI*t);
        let x=(1-t)*(1-t)*a.x+2*(1-t)*t*mx+t*t*b.x+qx*w,y=(1-t)*(1-t)*a.y+2*(1-t)*t*my+t*t*b.y+qy*w;
        if(gy!=null&&y>gy-1)y=gy-1+(hash(R0(x)>>2,91)<.3?-1:0); // (lying on the grass, over a tuft here and there)
        x=R0(x)+ox;y=R0(y)+oy;if(x===lx&&y===ly)continue;
        // (a stepped line, never a gap: a diagonal jump fills its corner, so the cord reads as one strand)
        if(lx!=null&&Math.abs(x-lx)+Math.abs(y-ly)>1)out.push([x,ly]);
        lx=x;ly=y;out.push([x,y]);}}
    return out;}
  // the cord: its shade a pixel under it, then the core; a fleck of light every few pixels, counted from the leader's
  // end so the pattern stays put on the cord as it grows or shortens (o.from/o.to keep only part of it, by distance
  // from the second's end, for one pane of the split view: o.fade thins its far end)
  draw(g,ox,oy,o={}){const P=this.P=this.points(ox,oy);if(!P.length)return;const T=ropeTones(),flash=FX.ropeJerkKind!=="catch"&&FX.time-(FX.ropeJerk??-9)<.09,N=P.length;
    const keep=i=>{if(o.from==null)return true;const d=o.fromEnd?N-1-i:i;if(d>o.len)return false;return d<o.len-o.fade||(d&1)===0;};
    g.fillStyle=T.s;for(let i=0;i<N;i++)if(keep(i))g.fillRect(P[i][0]+1,P[i][1]+1,1,1);
    for(let i=0;i<N;i++){if(!keep(i))continue;const [x,y]=P[i];g.fillStyle=flash?"#fff1cf":(N-1-i)%6===2?T.l:T.m;g.fillRect(x,y,1,1);}}
  // the knots, over the climbers: the cord's last few pixels into each harness and a small knot there, so it reads
  // as tied in, not drawn behind them
  knots(g,ox,oy){const P=this.P,p=this.pins;if(!P.length||!p||p.length<2)return;const T=ropeTones();
    for(const [a,b] of [[0,1],[P.length-1,-1]])for(let k=0;k<5;k++){const q=P[a+b*k];if(!q)break;g.fillStyle=T.s;g.fillRect(q[0]+1,q[1]+1,1,1);g.fillStyle=T.m;g.fillRect(q[0],q[1],1,1);}
    for(const e of [p[0],p[p.length-1]]){const x=R0(e.x)+ox,y=R0(e.y)+oy;rect(g,x-1,y-1,3,3,T.s);rect(g,x-1,y-1,2,2,T.m);dot(g,x-1,y-1,T.l);}}
}
/* ---------- particles and pop-up words ---------- */
function emit(p){if(FX.parts.length<300&&!RM.matches)FX.parts.push(p);}
function puff(x,y){for(let i=0;i<4;i++)emit({k:"chalk",x:x+(Math.random()-.5)*3,y:y+(Math.random()-.5)*2,vx:(Math.random()-.5)*8,vy:-2-Math.random()*4,g:-1,l:.7,m:.7});}
function pebbles(r){for(let i=0;i<6;i++)emit({k:"peb",x:r.N.x+(Math.random()-.5)*10,y:r.N.y-10,vx:(Math.random()-.5)*16,vy:-10-Math.random()*16,g:350,l:1.8,m:1.8});}
function pop(r,text){if(RM.matches)return;FX.pops.push({x:r.N.x,y:r.N.y-58,text,t:0});sfx("pop");}
// a pop-up word: the signs' 5-pixel font at twice its size, gold with a dark keyline (a lone "z" stays small)
function wordSprite(text){const key="w|"+text;let s=FX.text.get(key);if(s)return s;
  // (room above and below the letters for Turkish marks: the dots of İ Ö Ü, the breve of Ğ, the cedilla of Ç Ş)
  const k=text.length>1?2:1,w=PF.width(text),mk2=/[ÇŞĞÖÜİçşğöüi]/.test(upper(text))?3:0,H=7+mk2,[a,ag]=mk(w+2,H),y0=1+(mk2?2:0);
  for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]])PF.draw(ag,text,1+dx,y0+dy,INK);PF.draw(ag,text,1,y0,C.gold);
  const [c,g]=mk((w+2)*k,H*k);g.drawImage(a,0,0,(w+2)*k,H*k);if(k>1){g.globalCompositeOperation="source-atop";g.fillStyle="rgba(255,255,255,.35)";g.fillRect(0,0,c.width,5+(mk2?4:0));}
  FX.text.set(key,c);return c;}
function stepParts(dt){FX.parts=FX.parts.filter(p=>{p.l-=dt;p.vy+=p.g*dt;if(p.k==="conf"){p.vy=Math.min(p.vy,62);p.x+=Math.sin(FX.time*3+p.ph)*10*dt;}p.x+=p.vx*dt;p.y+=p.vy*dt;return p.l>0;});
  FX.pops=FX.pops.filter(p=>(p.t+=dt)<1.1);}
function drawParts(g,ox,oy,t){for(const p of FX.parts){const a=p.l/p.m,x=R0(p.x)+ox,y=R0(p.y)+oy;
  if(p.k==="chalk")rect(g,x,y,a>.5?2:1,a>.5?2:1,"#f4f1e8");
  // (confetti flutters: each scrap turns edge-on and back as it falls)
  else if(p.k==="conf"){const f=Math.floor(t*9+p.ph)%4;rect(g,x,y,f===1?1:2,f===3?1:2,p.c);}
  else rect(g,x,y,2,2,"#6e6a62");}
  for(const p of FX.pops){const k=p.t/1.1,s=wordSprite(p.text);if(k>.85&&Math.floor(t*16)%2)continue;
    g.drawImage(s,Math.max(4,Math.min(R0(p.x)+ox-(s.width>>1),FX.vw-s.width-4)),R0(p.y-k*14)+oy-(k<.12?R0((.12-k)*30):0));}}

/* ---------- camps, base camp and the summit ---------- */
// a wooden signpost: a small hand-cut board (notched corners, a lit top edge, grain, a nail at each end) lettered
// in the title screen's 5-pixel font, on a square post that pokes up behind it. `post` is how far the board's right
// end is from the post, `h` the post's height from the ground to the top of the board; snow caps both when asked.
// Returns the picture and where the post's foot is in it.
function signpost(text,h,o={}){const key=text+"|"+h+"|"+(o.snow?1:0)+"|"+(o.post??"");let S=(FX.signs||(FX.signs=new Map())).get(key);if(S)return S;
  const tw=PF.width(text),bw=tw+9,bh=11,top=3,post=o.post==null?bw>>1:bw-o.post,[c,g]=mk(bw+2,top+h+1);
  // the post: three pixels of wood between dark edges, lit on the left
  rect(g,post-2,1,5,top+h,INK);rect(g,post-1,2,1,top+h-1,C.woodL);rect(g,post,2,1,top+h-1,C.wood);rect(g,post+1,2,1,top+h-1,C.woodD);
  // the board
  const B=(x,y)=>x>=0&&y>=0&&x<bw&&y<bh&&!((x===0||x===bw-1)&&(y===0||y===bh-1));
  for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){if(!B(x,y))continue;
    const edge=!B(x-1,y)||!B(x+1,y)||!B(x,y-1)||!B(x,y+1);
    let col=edge?INK:y===1?C.woodL:y===bh-2?C.woodD:C.wood;
    if(!edge&&(y===2||y===bh-3)&&hash(x*7+y,text.length)<.3)col=y===2?C.woodL:C.woodD; // grain
    dot(g,1+x,top+y,col);}
  for(const nx of [2,bw-3])dot(g,1+nx,top+5,C.metalD);
  PF.draw(g,text,1+((bw-tw)>>1)+(tw%2?0:0),top+3,C.cream,"#3a2412");
  if(o.snow){for(let x=1;x<bw-1;x++){const d=hash(x,31)<.35?1:0;dot(g,1+x,top-1+d,C.snow);if(!d)dot(g,1+x,top,C.snowS);}
    rect(g,post-1,0,3,2,C.snow);dot(g,post+1,1,C.snowS);}
  S={c,fx:post,w:c.width,h:c.height};if(FX.signs.size>40)FX.signs.clear();FX.signs.set(key,S);return S;}
// (stood with the post's foot at x, on the ground at y)
function drawSign(g,S,x,y){g.drawImage(S.c,x-S.fx,y-S.h+1);}
// a pennant on the breeze: w by h pixels, four frames of a wave running along it, lit where it lifts
function pennant(w,h,col,key){const K="pen"+key;if(FX[K])return FX[K];const hi=tone(col,.3),lo=tone(col,-.3);
  return FX[K]=[0,1,2,3].map(f=>{const [c,g]=mk(w,h+4);
    for(let x=0;x<w;x++){const k=x/(w-1),ph=x/2.6-f*1.57,dy=Math.round(Math.sin(ph)*1.3*k),half=Math.max(1,Math.round((h/2)*(1-k*.8)));
      for(let y=-half;y<half;y++){const yy=2+(h>>1)+y+dy,edge=y===-half||y===half-1||x===w-1;
        dot(g,x,yy,edge?INK:Math.cos(ph)>.35?hi:Math.cos(ph)<-.5?lo:col);}}
    return c;});}
// a tent standing on the ground at y: the generated one once it has loaded, the painted one until then
function drawTent(g,x,y){if(ART.tent)g.drawImage(ART.tent,x,y-boxOf(ART.tent).y1-1);else g.drawImage(sprites().tent,x,y-12);}
// a camp shelf jutting from the cliff: the generated ledge (grassy for Camp I, snowy for Camp II) with its walkable
// top at the camp's height and its right end over the rock, or until it loads a painted slab; a sign and, once pitched, a tent
// the ledge as drawn: the image up to where its cliff slab starts, its back end at x=30 over the wall
const ledgeW=()=>ART.ledge?ART.ledgeW||ART.ledge.width:0,ledgeL=()=>30-ledgeW();
function campLayer(k,cy){if(FX.camps[k])return FX.camps[k];
  // (the buttress under the ledge, painted with the cliff, fills in between the ledge's back end and the wall)
  const x1=30,x0=Math.min(-176,ledgeL()-8),y0=cy-110,y1=cy+100,[c,g]=mk(x1-x0,y1-y0),X=x=>x-x0,Y=y=>y-y0,snow=k==="c2"&&!FX.noSnow;
  if(ART.ledge){const L=snow?ART.ledgeSnow:ART.ledge,W=ledgeW();g.drawImage(L,0,0,W,L.height,X(ledgeL()),Y(cy-ART.ledgeGround),W,L.height);}
  else for(let x=-170;x<x1;x++){const end=x<-160?(x+170)/10:1,th=R0((9+hash(x>>2,5)*4)*end);
    for(let y=0;y<=th;y++){let col=rockAt(x,cy+y+400);if(y===th)col=C.crack;else if(y>=th-1)col=C.rockD;
      if(y<=1)col=snow?(y?C.snowS:C.snow):(y?C.moss:C.mossL);if(y===2&&!snow&&hash(x,9)<.4)col=C.mossD;dot(g,X(x),Y(cy+y),col);}
    if(!snow&&hash(x,4)<.35)dot(g,X(x),Y(cy-1),hash(x,6)<.5?C.grassL:C.mossH);}
  // the ledge waits empty but for its sign: the team pitches its own camp when it gets here
  // (the sign stands at the ledge's far end, before where the tent will go)
  const sx=ART.ledge&&ART.ledgeWalk?ledgeL()+ART.ledgeWalk[0]+6:-122;
  drawSign(g,signpost(k==="c1"?tt("CAMP I"):tt("CAMP II"),46,{snow}),X(sx),Y(cy));
  return FX.camps[k]={c,x0,y0};}
// where things go on a camp ledge, from the ledge's walkable span: the tent at the outer end, where each climber
// kneels to work (one at each of its corners) and the tent's door
// (where things go on a camp's ledge: ix the camp, so its spots are in world x; 0 for the ledge's own x)
function campSpots(ix){const L=ART.ledge,T=ART.tent,dx=ix?campDX(ix):0;
  const walk0=(L&&ART.ledgeWalk?ledgeL()+ART.ledgeWalk[0]:-140)+dx,tb=T?boxOf(T):{x0:0,x1:70,y1:50},tw=tb.x1-tb.x0;
  // (the tent faces out of the screen, so its door is in the middle; one climber pegs out each corner)
  const tentL=walk0+22,tentR=tentL+tw;
  return {tentX:tentL-tb.x0,tentR,meWork:tentL+18,mateWork:tentR-18,door:tentL+(tw>>1)};}
// the tent at stage n of going up: 0 nothing, 1 the canvas and poles in a heap, and so on up to TENT_UP, pitched
function drawTentRise(g,x,y,n){if(n<=0)return;const T=ART.tent;
  if(n>=TENT_UP||!T||!ART.tentUp){if(n>=TENT_UP)drawTent(g,x,y);return;}
  g.drawImage(ART.tentUp[n-1],x,y-(boxOf(T).y1+1));}
// dust poofs: the generated cloud bursting and fading over about half a second, its foot at (x,y); until it loads,
// three cream puffs shrinking away
function poof(x,y,big){FX.poofs.push({x,y,t0:FX.time,big});sfx("pop");}
function drawPoofs(g,ox,oy){FX.poofs=FX.poofs.filter(p=>FX.time-p.t0<.5);
  for(const p of FX.poofs){const k=(FX.time-p.t0)/.5,P=ART.poof,ok=P&&P.every(im=>im.complete&&im.naturalWidth);
    if(ok){const im=P[Math.min(P.length-1,Math.floor(k*P.length))],b=boxOf(P[0]);g.drawImage(im,R0(p.x-((b.x0+b.x1)>>1))+ox,R0(p.y-b.y1-1)+oy);}
    else for(const [dx,r] of [[-7,5],[0,7],[7,5]])pdisc(g,R0(p.x+dx*(1+k))+ox,R0(p.y-6-k*6)+oy,Math.max(1,R0(r*(1-k))),C.cloud);}}
function drawCamp(g,k,cy,t,ox,oy){const L=campLayer(k,cy),ix=k==="c1"?IDX_C1:IDX_C2;ox+=campDX(ix);g.drawImage(L.c,L.x0+ox,L.y0+oy);
  const C2=FX.camp;if(!C2||C2.k!==k)return;const S=campSpots(0);
  drawTentRise(g,S.tentX+ox,cy+oy,C2.tent);
  // once the tent is up, in front of it: the cooking pot, a lantern at the door and the rope, coiled
  if(C2.tent>=TENT_UP){prop(g,"pot",S.tentR+4+ox,cy+1+oy);prop(g,"lantern",S.door-18+ox,cy+1+oy);prop(g,"coil",S.tentR-18+ox,cy+1+oy);}
}
// a camp prop standing on the ground at y, its left edge at x
function prop(g,n,x,y){const im=ART.props&&ART.props[n];if(im)g.drawImage(im,R0(x),R0(y)-im.height);}
// the base-camp meadow and the near pines, painted once per view width
const BASE_SIGN_X=-139,BASE_TENT_X=-264;
// a tree standing on the ground at y, its trunk at x (mirrored when asked)
function tree(g,i,x,y,flip){const T=ART.trees&&ART.trees[i];if(!T)return;const dx=R0(x)-(T.width>>1),dy=R0(y)-T.height;
  if(flip){g.save();g.translate(dx+T.width,dy);g.scale(-1,1);g.drawImage(T,0,0);g.restore();}else g.drawImage(T,dx,dy);}
// (kept for the last two views asked for: a split view paints the meadow from two places at once)
function baseLayer(ox=FX.ox,w=FX.vw){const hit=[FX.base,FX.base2].find(B=>B&&B.ox===ox&&B.w===w);if(hit)return hit;FX.base2=FX.base;
  const x0=-ox-8,x1=w-ox+8,y0=-215,y1=120,[c,g]=mk(x1-x0,y1-y0),X=x=>x-x0,Y=y=>y-y0;
  // distant pines first, then the meadow, then the big pines in front of the cliff foot
  // (once the generated pine is in, the generated treeline behind stands in for these painted ones)
  if(!ART.trees[0])for(let x=x0;x<-30;x+=9+(hash(x,1)*8|0)){const h=22+(hash(x,2)*26|0),s=pineSprite(h,x*7,{l:C.pineL,m:C.pine,d:C.pineD,h:C.pineH});g.drawImage(s,X(x)-(s.width>>1),Y(2-h));}
  // the generated meadow strip, its grass rising a few pixels above the ground line, soil below it
  if(ART.ground){const G=ART.ground,gy=-6-ART.groundTop;
    rect(g,0,Y(gy+ART.soilAt),x1-x0,y1-gy-ART.soilAt,ART.soil);
    for(let x=x0-((x0%G.width)+G.width)%G.width;x<x1;x+=G.width){g.drawImage(G,X(x),Y(gy));
    }
    // (below the strip the earth just darkens, in a few dithered steps, down into the dark)
    for(let k=0;k<5;k++){const yy=Y(gy+ART.soilAt+6+k*9);g.fillStyle=`rgba(6,5,9,${(.22+k*.17).toFixed(2)})`;g.fillRect(0,yy,x1-x0,y1);
      for(let x=(k&1)*2;x<x1-x0;x+=4)g.fillRect(x,yy-2,2,2);}}
  else for(let x=x0;x<x1;x++){const top=hash(x>>1,3)<.3?-1:0;
    for(let y=top;y<y1;y++){let col=y<=0?C.grassL:y<4?C.grass:y<7?(hash(x,y)<.5?C.grass:C.dirt):y<40?(hash(x,y)<.08?C.dirtD:C.dirt):C.dirtD;
      if(y>=1&&y<4&&hash(x*3,y)<.12)col=C.mossH;dot(g,X(x),Y(y),col);}
    if(hash(x,8)<.18)dot(g,X(x),Y(-2),C.grassL);}
  // the tent and the camp's signpost at its corner
  // (two tall trees stand behind the camp: the spruce out past the stores, the pine rising over the tent)
  tree(g,0,X(-360),Y(3),true);tree(g,1,X(-208),Y(3));
  drawTent(g,X(BASE_TENT_X),Y(0));
  drawSign(g,signpost(tt("BASE CAMP"),57,{post:7}),X(BASE_SIGN_X),Y(0));
  // (a supply crate by the tent's far corner, a lantern standing on it, the cooking pot beside it)
  prop(g,"crate",X(-290),Y(1));if(ART.props.crate)prop(g,"lantern",X(-287),Y(1-ART.props.crate.height+1));prop(g,"pot",X(-314),Y(1));
  return FX.base={c,x0,y0,ox,w};}
// a tall flag on the tip (a red pennant on a pole, in a little cairn), and a signpost down the left ridge
function drawSummit(g,t,ox,oy){const fx=SX-18,fy=R0(peakTop(fx))+1,fc=FX.flagC||C.red,F=pennant(15,9,fc,"summit"+fc);
  rect(g,fx+ox-1,fy-36+oy,3,37,INK);rect(g,fx+ox,fy-35+oy,1,35,C.metal);dot(g,fx+ox,fy-37+oy,INK);
  g.drawImage(F[RM.matches?0:Math.floor(t*6)%4],fx+2+ox,fy-37+oy);
  for(const [dx,dy,w,col] of [[-4,-2,4,C.metalD],[1,-3,5,C.metal],[-2,-5,4,"#9aa2b0"],[-5,0,11,INK]])rect(g,fx+dx+ox,fy+dy+oy,w,dy===0?1:2,col);
  // the sign's post stands on the ridge just in from the cliff edge (which leans right near the top), and its board
  // reaches out left over the drop so it never hides the flag
  const sx=Math.max(SX-62,rockEdge(TOPY)+6),sy=R0(peakTop(sx));drawSign(g,signpost(tt("SUMMIT"),18,{snow:!FX.noSnow,post:6}),sx+ox,sy+oy);}
// the route's hardware: a steel hanger bolted to the rock every few holds all the way up, and on the ones between
// the two climbers a quickdraw (a carabiner on the bolt, a short red sling, and the carabiner the rope runs through)
const QD=[0,9]; // where the rope runs, from the bolt
// a clipped hook: on the bolt-in-from-the-hold of its index, the rope running through its carabiner
const hookXY=(ch,i)=>{const b=boltXY(ch,i);return [b[0]+QD[0],b[1]+QD[1]];};
// the hooks the team has clipped into the wall (FX.hooks: the hold each one is at), where the rope is attached
// (and the quickdraw a fall with no hook hangs from, while they hang on it)
function drawHook(g,ox,oy){if(!FX.exp)return;for(const i of FX.hooks||[])drawHook1(g,ox,oy,i);if(FX.runner&&!FX.runner.hook)drawHook1(g,ox,oy,FX.runner.i);}
function drawHook1(g,ox,oy,i){const [bx,by]=boltXY(FX.exp.choice,i),x=bx+ox,y=by+oy;
  // (it pops in with a little drop when clipped)
  const k=i===FX.hookNew?clamp((FX.time-(FX.hookAt||0))/.25,0,1):1,d=-R0(5*(1-k)*(1-k));
  rect(g,x-2,y-2,5,5,INK);rect(g,x-1,y-1,3,3,C.metal);dot(g,x,y,INK);
  rect(g,x-1,y+2+d,3,5,INK);rect(g,x,y+2+d,1,5,C.red);
  rect(g,x-3,y+6+d,7,8,INK);rect(g,x-2,y+7+d,5,6,C.gold);rect(g,x-1,y+8+d,3,4,INK);dot(g,x-2,y+7+d,"#fff1cf");dot(g,x+2,y+12+d,"#b5741c");}
// The holds: where the climb puts a hand or a boot, the face's edge has a knob or a nub of its own rock standing out
// (lit on top, dark beneath, snow-capped high up): a knob for each hand to close round, a smaller nub for each boot.
// The climb is the same for both climbers, so they are where each of them grips (see climbAt). Only the near hand's
// and boot's are drawn (each every other hold: the far ones are behind the body), so the edge reads as rough rock,
// not a ladder. None just under a camp's lip, which is the ledge's own rock.
function holds(g,ox,oy,vy0,vy1){if(!FX.exp||FX.mode!=="game"||!FX.A)return;const G=CLIMB_GEO.lumberjack,top=Math.min(FX.A.me.N.y,FX.A.mate.N.y);
  const k0=Math.floor(-(vy1+40)/CYC_H/2)*2,k1=Math.ceil(-(vy0-40)/CYC_H);
  for(let k=k0;k<=k1;k+=2){const base=-k*CYC_H-CYC_PELV;
    for(const [y0,hand] of [[base+G.grip[0]+2,1],[base-CYC_H+G.sole,0]]){const y=R0(y0);if(y>-8||y<TOPY+30||[-IDX_C1*HS,-IDX_C2*HS].some(c=>y>=c-2&&y<c+40))continue;
      if(y<vy0-6||y>vy1+6)continue;
      const e=rockEdge(y),snowy=uOf(y)>ZONE_HIGH&&!FX.noSnow,out=hand?3:2,h=hand?3:2,x=e-out+ox,yy=y+oy,lit=snowy?C.snow:"#a08a6c",mid=snowy?C.snowS:"#7d6a52";
      rect(g,x,yy,out+1,h,mid);rect(g,x,yy,out+1,1,lit);rect(g,x,yy+h,out+1,1,"#2a1e16");
      if(hand&&y>top-20)dot(g,x+1,yy,"#f4f1e8");}}}
/* ---------- setup, loop and frame ---------- */
function ensureScene(){
  const cv=$("#topo");if(!cv)return false;if(FX.cv===cv)return true;
  // (a tap on the scene while camp is being made or broken runs it on faster)
  // (and once a climb has played out, a tap goes on to the next question)
  cv.addEventListener("pointerdown",()=>{if(FX.campBusy&&!FX.skipCamp){FX.skipCamp=true;sfx("pop");}else if(typeof tapNext==="function")tapNext();});
  FX.cv=cv;FX.g=cv.getContext("2d");FX.mode="";FX.state=null;for(const w of FX.tw||[])w.res(false);FX.tw=[];dirReset();FX.cam=null;FX.parts=[];FX.pops=[];FX.rope=new Rope();FX.label=null;FX.pins=[];
  // one canvas pixel per art pixel, scaled up by a whole number: about 300 art pixels tall on any screen
  // (the pixel scale is chosen so the part of the screen left for the climb holds about two climbers' height: on a
  // wide screen the question panel takes the bottom half, on the big screen a column down the right, on a phone
  // the bottom sheet; whole pixels only, never below 2)
  // (on a phone, whose screen has two or three device pixels to each CSS pixel, the scale is a whole number of
  // device pixels instead: every art pixel is still a crisp block of the screen's own pixels, but the scale can be
  // 1.33 or 1.5 CSS pixels where whole CSS pixels would jump from 1 to 2. The part of a phone's screen above the
  // question sheet (two fifths of its height and up) then holds about 280 art pixels: two climbers a pitch apart fit in it
  // together, where at 2 CSS pixels they rarely did and the view kept splitting)
  const box=cv.parentElement||cv,fit=()=>{const r=box.getBoundingClientRect(),W=Math.max(1,r.width),H=Math.max(1,r.height),tv=document.body.classList.contains("tv");
    const wide=W>=900&&H>=521,openH=wide?H-200:H,dpr=window.devicePixelRatio||1;
    // (on the big screen, the scale that fits two climbers three pitches apart, about 420 art pixels, in one view)
    let px=tv&&wide?Math.max(2,Math.floor(openH/420)):Math.max(2,Math.round(Math.min(openH/(wide?280:300),(wide?W*.62:W)/190)));
    if(!wide&&!tv&&dpr>=1.75){const k=Math.max(Math.ceil(dpr),Math.round(Math.min(H*.42/280,W/190)*dpr));px=k/dpr;}
    // (zoomed out while the two are far apart: a whole device pixel less per art pixel for each step, down to half the
    // usual size at most and never below two device pixels, so the art stays crisp all the way; see updateCam)
    {const k=Math.round(px*dpr),kmin=tv?k:Math.max(dpr>=1.75?2:1,Math.ceil(k*.5));FX.zoomMax=k-kmin;FX.pxBase=px;FX.dpr=dpr;
      if(FX.zoom>0)px=Math.max(kmin,k-Math.min(FX.zoom,FX.zoomMax))/dpr;}
    if(W===FX.W&&H===FX.H&&px===FX.px&&FX.layers)return;FX.W=W;FX.H=H;FX.px=px;FX.vw=Math.ceil(W/px);FX.vh=Math.ceil(H/px);
    cv.width=FX.vw;cv.height=FX.vh;cv.style.width=FX.vw*px+"px";cv.style.height=FX.vh*px+"px";FX.g.imageSmoothingEnabled=false;
    FX.layers=makeLayers(FX.vw,FX.vh);FX.areaAt=0;FX.base=null;
    const ww=FX.vw+60;if(ww>(FX.wallW||0)){FX.wallW=ww;FX.chunks.clear();FX.chunkGen=(FX.chunkGen||0)+1;}};
  FX.fit=fit;fit();try{new ResizeObserver(fit).observe(box);}catch(e){addEventListener("resize",fit);}
  FX.visible=true;
  try{const io=new IntersectionObserver(es=>{if(es[0].target!==FX.cv){io.disconnect();return;}FX.visible=es[0].isIntersecting;});io.observe(cv);}catch(e){}
  const btn=$("#sndBtn");if(btn){const sync=()=>btn.setAttribute("aria-pressed",SND.on?"true":"false");sync();
    btn.onclick=()=>{SND.on=!SND.on;LS.set("sound",SND.on);sync();if(SND.on)sndStart();if(typeof sndVolumes==="function")sndVolumes();};}
  // (where each stands on the meadow, a ledge or the top depends on their role: the leader by the wall, the belayer back)
  const me=new Rig(LOOK.me,i=>holdXY(FX.exp.choice,i),null),mate=new Rig(LOOK.mate,i=>holdXY(FX.exp.choice,i),null);
  for(const r of [me,mate])r.rest=i=>restSpot(i,FX.A&&FX.A.me===r?0:1);
  FX.A={me,mate};FX.rigs=[me,mate];FX.fxEl=$("#fx");
  if(!FX.raf)FX.raf=requestAnimationFrame(frame);
  if(!FX.pre){FX.pre=1;prefetch();}
  return true;
}
function stepAmbient(dt){
  FX.nextBird-=dt;if(FX.nextBird<0&&!RM.matches){FX.nextBird=14+Math.random()*16;FX.birds.push({x:-12,y:.12+Math.random()*.3,v:11+Math.random()*6,n:1+(Math.random()*3|0),t:0});}
  FX.birds=FX.birds.filter(b=>{b.x+=b.v*dt;b.t+=dt;return b.x<FX.vw+30;});
  const c=FX.cam;if(!c)return;
  const cp=FX.camp;
  // while the team sleeps, a "z" drifts up from the tent now and then
  if(cp&&cp.sleep&&!RM.matches&&(FX.nextZ=(FX.nextZ||0)-dt)<0){FX.nextZ=1.4;const S=campSpots(cp.ix);FX.pops.push({x:S.door+8,y:cp.cy-6,text:"z",t:0});}
}
// the part of the window the cards and bar leave open, in CSS px: the camera frames the climb inside it
// (below the HUD when it shows, so the portraits and the altitude box never sit over the leader)
function sceneArea(){const W=FX.W,H=FX.H,wide=W>=900,hud=$("#hud"),hb=hud&&!hud.hidden?hud.getBoundingClientRect().bottom+8:0,
    top=Math.max(64,hb),m=$("#main");let a={x:0,y:top,w:W,h:H-top};
  // (beside the lobby's column on wide screens; above the bottom question panel in a climb and on phones)
  const r=m&&m.getBoundingClientRect(),dock=m&&m.classList.contains("game2");
  // (a phone on its side has the panel as a column down the left edge instead: the climb is framed beside it)
  // (and on the big screen the panel is a column down the right edge: the climb has the rest, full height)
  if(r&&r.width>0&&r.height>0){if(r.width<W*.7&&r.left>W*.4){a.w=Math.max(240,r.left-8);a.y=Math.max(64,hb);a.h=H-a.y;}
    else if((wide&&!dock)||r.width<W*.7){a.x=Math.min(W-240,r.right+8);a.w=W-a.x;}
    // (under a panel along the bottom, the space left changes with every phase: a short count, the answers, the
    // result. Framing the climb in whatever was left re-centred the view each time, so it panned up and down all
    // through a round. The climb is framed in the smallest space seen at this screen size instead, the one the
    // tallest panel leaves, and the view holds still whatever the panel does)
    else{const open=Math.max(150,r.top-top),k=W+"x"+H,M=FX.areaMin;
      if(!M||M.k!==k)FX.areaMin={k,h:open};else if(open<M.h)M.h=open;
      a.h=Math.max(150,FX.areaMin.h);}}
  // (a first-climb tip laid over the climb takes its part of the view: the climbers are framed clear of it)
  const co=$("#coach");if(co&&!co.hidden&&co.parentNode===document.body){const c=co.getBoundingClientRect();
    if(c.width&&c.left>a.x+240&&c.left<a.x+a.w)a.w=Math.min(a.w,c.left-8-a.x);
    else if(c.height&&c.right>a.x&&c.left<a.x+a.w&&c.top>a.y+150&&c.top<a.y+a.h)a.h=Math.min(a.h,c.top-8-a.y);}
  return a;}
// a critically damped spring: eases into a move and settles without overshoot (implicit, so stable at any dt)
function damp(x,v,to,w,dt){const f=1+2*dt*w,hw=dt*w*w,d=1/(f+dt*hw);return [(f*x+dt*v+dt*hw*to)*d,(v+hw*(to-x))*d];}
/* The camera frames both climbers together, centred on the pair. When they don't fit in the open part of the screen
   it zooms out, a crisp step at a time (see setZoom), and zooms back in once they've been comfortably close for a
   moment with nothing moving. If even the furthest step can't hold both (small, low-density phones on the tallest
   pitches), it keeps the player's own climber in view and a tag at the screen's edge points to the partner. Only the
   big screen, which follows nobody in particular, still splits in two (player one left, player two right). */
const SPLIT_OUT=.6,MARGIN_X=34,HEAD=58,FEET=48,ZOOM_IN=1.2,ZOOM_EASE=.55;
/* Zooming out instead of splitting: when the pair doesn't fit, the camera steps out to the next smaller crisp scale
   (FX.zoom steps, applied in the scene's fit) until they do, and only splits if they still don't at the furthest step
   (small, low-density screens). It steps back in once they have been comfortably close for a moment. The canvas is
   redrawn at the new scale at once; the camera's screen-side numbers are rescaled so the pair stays where it is on
   the screen, and a CSS scale eases from the old size to the new one, so the change reads as a smooth zoom. */
function zoomPx(s){const k=Math.round(FX.pxBase*FX.dpr),kmin=Math.round(FX.pxBase*FX.dpr)-FX.zoomMax;return Math.max(kmin,k-s)/FX.dpr;}
function setZoom(s,pairX){const p0=FX.px;FX.zoom=s;FX.fit();const p1=FX.px;if(p1===p0)return false;const r=p0/p1;
  const re=(cam,ox)=>{if(cam){cam.my*=r;cam.mv=0;}return ox==null?ox:(pairX+ox)*r-pairX;};
  FX.oxF=re(FX.cam,FX.oxF);FX.oxV=0;FX.ox=R0(FX.oxF);if(FX.aS){FX.aS.y*=r;FX.aS.h*=r;}
  if(FX.split&&FX.split.panes)for(const P of FX.split.panes){P.cam.my*=r;P.cam.mv=0;P.oxF=(P.r.N.x+P.oxF)*r-P.r.N.x;P.oxV=0;}
  const cv=FX.cv;if(cv&&!RM.matches&&FX.cam){const ox=(pairX+FX.oxF)*p1,oy=FX.cam.my*p1;
    cv.style.transition="none";cv.style.transformOrigin=`${Math.round(ox)}px ${Math.round(oy)}px`;cv.style.transform=`scale(${r})`;void cv.offsetWidth;
    cv.style.transition=`transform ${ZOOM_EASE}s cubic-bezier(.3,.7,.3,1)`;cv.style.transform="";}
  return true;}
function updateCam(dt){const me=FX.A.me,mt=FX.A.mate,now=performance.now(),cam0=FX.cam?{...FX.cam}:null,ox0=FX.oxF;
  if(now-FX.areaAt>250||!FX.area){FX.area=sceneArea();FX.areaAt=now;}
  // (the open part of the screen changes size when the cards below change: the view follows that change over a
  // moment instead of being pushed to it in one frame)
  const A=FX.area,px=FX.px,k8=Math.min(1,dt*7);
  if(FX.aS==null||Math.abs(FX.aS.y-A.y/px)>400){FX.aS={y:A.y/px,h:A.h/px};}else{FX.aS.y+=(A.y/px-FX.aS.y)*k8;FX.aS.h+=(A.h/px-FX.aS.h)*k8;}
  const ax=A.x/px,ay=FX.aS.y,aw=A.w/px,ah=FX.aS.h,summit=FX.focus==="summit",game=FX.mode==="game";
  // (at a camp the view centres the wide ledge in the open part of the screen, so the tent is never under the cards;
  // likewise at base camp, from the tent out to the wall, while both stand there)
  const atBase=!FX.camp&&me.mode==="stand"&&mt.mode==="stand"&&me.hi<=0&&mt.hi<=0;
  // (the view follows the face a climber is on, so each stage's face sits where the first one does)
  const faceOf=r=>game?FACE[stageAt(r.mode==="stand"?r.N.y+LEG-4:r.N.y+20)]:0;
  if(FX.fxEl){const s=FX.fxEl.style,v=[A.x,A.y,A.w,A.h].map(n=>Math.round(n)+"px");if(s.width!==v[2]||s.height!==v[3]||s.top!==v[1]||s.left!==v[0]){s.left=v[0];s.top=v[1];s.width=v[2];s.height=v[3];}}
  const vis=[me,mt].filter(r=>!r.hidden);
  // do the two fit together, head to boots and side to side?
  const top=Math.min(me.N.y,mt.N.y)-HEAD,bot=Math.max(me.N.y,mt.N.y)+FEET,span=Math.abs(me.N.x-mt.N.x)+2*MARGIN_X;
  const two=game&&FX.pair&&!summit&&!FX.camp&&!me.hidden&&!mt.hidden;
  // (first the zoom: out at once to the nearest step where they fit, in again after a moment comfortably close at the
  // step closer in; a change takes effect from the next frame, the canvas having just been rebuilt at the new scale)
  if(game&&!document.body.classList.contains("tv")&&FX.pxBase){const fitAt=(s,f)=>{const q=px/zoomPx(s);return bot-top<=(ah*q)*f-4&&span<=(aw*q)*f-4;};
    const pairX0=vis.length?vis.reduce((a,r)=>a+r.N.x,0)/vis.length:me.N.x,z=FX.zoom||0;
    if(two&&!fitAt(z,1)&&z<FX.zoomMax){let s=z;while(s<FX.zoomMax&&!fitAt(s,1))s++;FX.zoomT=0;if(setZoom(s,pairX0))return;}
    // (in only once nothing is moving, so a climb in progress never sees the view go in and straight back out)
    else if(z>0&&!DIR.busy&&!me.mv&&!mt.mv&&(!two||fitAt(z-1,two?.85:1))){FX.zoomT=(FX.zoomT||0)+dt;if(FX.zoomT>ZOOM_IN){FX.zoomT=0;if(setZoom(z-1,pairX0))return;}}
    else FX.zoomT=0;}
  else if(!game&&FX.zoom>0&&FX.pxBase){FX.zoomT=0;setZoom(0,me.N.x);}
  const fits=!two||(bot-top<=ah-4&&span<=aw-4),comfy=!two||(bot-top<=ah*.85&&span<=aw*.9);
  // (split at once when they don't fit, so no frame ever has one of them off the screen; join after a moment)
  // (on a phone or a computer the view never splits now: zoomed out as far as it goes, the camera keeps the player's
  // own climber in view and a tag at the edge of the open area points the way to the partner, see paint. The big
  // screen, which follows nobody in particular, still splits)
  const tvS=document.body.classList.contains("tv");FX.offPair=two&&!fits&&!tvS;
  if(!two||!tvS)FX.splitK=0;else if(!fits)FX.splitK=1;else if(comfy)FX.splitK=Math.max(0,(FX.splitK||0)-dt/SPLIT_OUT);
  if(FX.splitK>=1&&!FX.split){FX.split={t0:FX.time,panes:null};}
  else if(FX.splitK<=0&&FX.split){
    // (joining again: the whole view takes over from the player's own pane, where it is, and eases on from there)
    const S=FX.split,P=S.panes&&(S.panes.find(q=>q.r===FX.own)||S.panes[0]);
    if(P&&FX.cam){FX.cam.y=P.cam.y;FX.cam.v=0;FX.oxF=P.oxF+P.x;FX.oxV=0;}
    FX.split=null;FX.joinT=FX.time;}
  // the whole view (always kept: it's what shows when they're together, and drives the wind and the confetti)
  // (on a wide screen the pair is centred across the view, half valley and half wall; on a phone, with less room, the
  // wall's edge sits a little left of the middle)
  const pairX=vis.length?vis.reduce((a,r)=>a+r.N.x,0)/vis.length:me.N.x;
  const oxT=FX.camp?ax+aw/2-(ledgeL()+30+2*campDX(FX.camp.ix))/2:atBase?ax+aw/2+104:FX.W>=900?ax+aw/2-pairX-6:ax+aw*.38-(faceOf(me)+faceOf(mt))/2;
  if(FX.oxF==null||!FX.cam){FX.oxF=oxT;FX.oxV=0;}else[FX.oxF,FX.oxV]=damp(FX.oxF,FX.oxV||0,oxT,2.8,dt);
  // (and sideways, whatever the easing does, both stay inside it: the view is carried with them at its edges)
  if(vis.length&&!summit){let lo=-1e9,hi=1e9;for(const r of vis){lo=Math.max(lo,ax+MARGIN_X-r.N.x);hi=Math.min(hi,ax+aw-MARGIN_X-r.N.x);}
    if(lo<=hi){const k=clamp(FX.oxF,lo,hi);if(k!==FX.oxF){FX.oxF=k;FX.oxV=0;}}}
  FX.ox=R0(FX.oxF);
  // up and down: the middle of the pair (a little below it, so there's more sky over the leader)
  let fy=summit?TOPY-30:vis.length?(Math.min(...vis.map(r=>r.N.y))+Math.max(...vis.map(r=>r.N.y)))/2-5:me.N.y;
  let y=clamp(fy,TOPY-120+(ah/2),60-(ah/2));
  // (a small dead zone: within it the view holds still and the climbers are seen moving up the screen)
  if(FX.cam&&!summit){const dz=ah*.06,d=y-FX.cam.y;y=Math.abs(d)<=dz?FX.cam.y:y-Math.sign(d)*dz;}
  if(!FX.cam||Math.abs(y-FX.cam.y)>900)FX.cam={y,v:0,my:ay+ah/2,mv:0};
  else{const c=FX.cam;[c.y,c.v]=damp(c.y,c.v,y,4,dt);[c.my,c.mv]=damp(c.my,c.mv,ay+ah/2,6,dt);}
  // (and both stay inside the open area, hat to boots: the view is carried along with them at its edges; if even
  // that can't hold both, it's split, and this view keeps to this player's climber, or on the big screen the middle)
  if(!summit&&vis.length){const c=FX.cam;let lo=-1e9,hi=1e9;for(const r of vis){hi=Math.min(hi,r.N.y-HEAD+(c.my-ay));lo=Math.max(lo,r.N.y+FEET-(ay+ah-c.my));}
    if(lo<=hi){const k=clamp(c.y,lo,hi);if(k!==c.y){c.y=k;c.v=0;}}
    else if(FX.own&&!document.body.classList.contains("tv")){const r=FX.own,h2=r.N.y-HEAD+(c.my-ay),l2=r.N.y+FEET-(ay+ah-c.my);if(l2<=h2){const k=clamp(c.y,l2,h2);if(k!==c.y){c.y=k;c.v=0;}}}}
  // split: two panes, each with its own camera following its climber (on the wall, the face sits a little right of
  // the pane's middle, since the climber hangs off its left side; on a ledge they are centred), and each climber is
  // held inside their pane, hat to boots and side to side
  if(FX.split){const S=FX.split,pw=Math.floor(aw/2);
    // (each pane starts from the whole view as it was, so neither climber jumps on the screen; it then eases to its
    // own framing)
    if(!S.panes)S.panes=FX.pair.map((r,k)=>({r,cam:cam0?{y:cam0.y,v:0,my:cam0.my,mv:0}:{y:r.N.y-4,v:0,my:ay+ah/2,mv:0},oxF:null,oxV:0,fresh:1}));
    S.panes.forEach((P,k)=>{const r=P.r;P.x=R0(ax)+(k?pw+1:0);P.w=k?R0(aw)-pw-1:pw;
      const oT=r.mode==="stand"?P.w/2-r.N.x:P.w*.62-faceOf(r);
      if(P.oxF==null){P.oxF=P.fresh&&ox0!=null?ox0-P.x:oT;P.oxV=0;P.fresh=0;}else[P.oxF,P.oxV]=damp(P.oxF,P.oxV,oT,3,dt);
      {const lo=Math.min(MARGIN_X,P.w/2)-r.N.x,hi=P.w-Math.min(MARGIN_X,P.w/2)-r.N.x;if(lo<=hi){const kx=clamp(P.oxF,lo,hi);if(kx!==P.oxF){P.oxF=kx;P.oxV=0;}}}
      P.ox=R0(P.oxF);
      const c=P.cam,ty=clamp(r.N.y-4,TOPY-120+(ah/2),60-(ah/2));[c.y,c.v]=damp(c.y,c.v,ty,5,dt);[c.my,c.mv]=damp(c.my,c.mv,ay+ah/2,6,dt);
      const hi=r.N.y-HEAD+(c.my-ay),lo=r.N.y+FEET-(ay+ah-c.my);if(lo<=hi){const k2=clamp(c.y,lo,hi);if(k2!==c.y){c.y=k2;c.v=0;}}});}
  FX.shake*=Math.exp(-dt*4);}
// the rope's path for this frame. The climbers are placed first (drawn with nothing painted), so the rope starts from
// the harness exactly where this frame puts it, never a frame behind. It runs from the second's harness up through
// the hooks clipped between the two (and one just above a leader who has dropped onto it) to the leader's harness:
// off a leader on the wall it first drops down from the harness, between them and the rock, so it never cuts
// behind their pack; from a leader up on a ledge it comes over the ledge's lip; while camp is up it is coiled away
function ropePins(){const A=FX.A,ch=FX.exp.choice,pm=A.mate.tie(),pl=A.me.tie(),R=FX.runner;if(FX.camp)return [];
  // (the hooks that lie between the two on the wall, in order from the second's end; a climber hanging from a hook
  // or a quickdraw after a fall has the rope through it right next to them, whichever end they are)
  const lo=Math.max(pm.y,pl.y)-6,hi=Math.min(pm.y,pl.y)+6,mids=[];
  for(const i of FX.hooks||[]){if(R&&R.i===i)continue;const h=hookXY(ch,i);if(h[1]<lo&&h[1]>hi)mids.push({id:"hook:"+i,x:h[0],y:h[1]});}
  mids.sort((a,b)=>pm.y>pl.y?b.y-a.y:a.y-b.y);
  const pins=[{id:"mate",x:pm.x,y:pm.y},...mids];
  // (from a belayer standing back from the wall, to a leader on it: the rope runs to the foot of the wall and up the
  // face, as a real rope does, never as a line straight across the open air between them)
  if(A.mate.mode==="stand"&&A.me.mode==="climb"&&!mids.length&&Math.abs(pm.x-pl.x)>14&&pm.y>pl.y+40)
    pins.push({id:"foot",x:Math.max(pl.x+1,rockEdge(pm.y-10)-1),y:pm.y+5});
  if(A.me.mode==="climb"&&pm.y>pl.y+8&&!mids.length&&!R){const ft=pins.find(q=>q.id==="foot");
    pins.push({id:"drop",x:ft?Math.max(pl.x+1,rockEdge(pl.y+20)-1):pl.x+1,y:Math.min(pl.y+20,(pl.y+pm.y)/2)});}
  if(A.me.mode==="stand"&&A.me.hi>0&&A.me.hi<IDX_TOP&&(A.mate.mode==="climb"||A.mate.mode==="fall")&&pm.y>pl.y+30)pins.push({id:"lip",x:LEDGE_TIP+campDX(A.me.hi)+3,y:-A.me.hi*HS+1});
  pins.push({id:"me",x:pl.x,y:pl.y});
  if(R&&(R.r===A.me||R.r===A.mate)){const q={id:"runner",x:R.x,y:R.y};if(R.r===A.me)pins.splice(pins.length-1,0,q);else pins.splice(1,0,q);}
  return pins;}
// how many pitches up the route a height is, with the fraction of the way to the next
function pitchAtY(exp,y){const n=typeof total==="function"?total(exp):0;let y0=0;
  for(let p=1;p<=n;p++){const y1=-idxOf(exp,p)*HS;if(y>=y1)return p-1+(y0-y)/Math.max(1,y0-y1);y0=y1;}return n;}
// the give the rope's rule leaves: all of it level with each other, none at MAX_GAP pitches apart
function ropeSlack(){const A=FX.A,lim=typeof MAX_GAP==="number"?MAX_GAP:3,gap=Math.abs(pitchAtY(FX.exp,A.me.N.y)-pitchAtY(FX.exp,A.mate.N.y));
  return clamp(1-(gap-.25)/(lim-.25),0,1);}
function ropeStep(dt){const A=FX.A,c=FX.cam;
  if(c){const oyF=c.my-c.y;FX.sub=oyF-R0(oyF);}
  FX.dry=true;try{A.mate.draw(FX.g,FX.time,0,0);A.me.draw(FX.g,FX.time,0,0);}finally{FX.dry=false;}
  const pins=ropePins(),up=r=>r.mode==="climb"||r.mode==="fall",was=FX.ropeSlack;FX.pins=pins;FX.ropeSlack=ropeSlack();
  // (the rope coming tight as the two reach its limit: a quiet creak, once; not on a jerk or a catch, which have their own)
  if(FX.mode==="game"&&was>.08&&FX.ropeSlack<=.02&&pins.length&&FX.time-(FX.ropeJerk??-9)>1)sfx("creak");
  FX.rope.update(pins,dt,{slack:FX.ropeSlack,ground:!up(A.me)&&!up(A.mate)?Math.max(A.me.gy,A.mate.gy):null,
    loose:A.me.mode==="fall"&&!(A.me.fall&&A.me.fall.caught)});}
function frame(now){
  const cv=FX.cv;if(!cv||!cv.isConnected){FX.raf=0;FX.cv=null;return;}
  if(!FX.campBusy)FX.skipCamp=false;
  // (the scene's pace: faster while sequences are queued up behind the one playing, or camp is being skipped; the
  // pace eases to its new rate over about a third of a second, so the climbers never lurch into or out of it)
  const want=Math.max(FX.campBusy&&FX.skipCamp?4:1,DIR.q.length?1.8:1),raw=Math.min(.05,Math.max(0,(now-(FX.last||now))/1000));
  FX.speed=FX.speed==null?want:FX.speed+(want-FX.speed)*Math.min(1,raw*8);if(Math.abs(FX.speed-want)<.01)FX.speed=want;
  let dt=raw*FX.speed;FX.last=now;
  // (the rope lab in test.html: the scene slowed, or paused and stepped a frame at a time)
  if(FX.lab){if(FX.lab.pause){dt=FX.lab.step>0?(FX.lab.step--,1/60):0;}else dt*=FX.lab.rate||1;}
  FX.time+=dt;FX.dt=dt;const t=FX.time;
  for(const w of FX.tw.slice()){
    if(w.ch&&FX.ch[w.ch]!==w.id){FX.tw.splice(FX.tw.indexOf(w),1);w.res(false);continue;}
    w.el=(w.el||0)+dt*1000;const k=w.ms?clamp(w.el/w.ms,0,1):1;w.fn(k);if(k>=1){FX.tw.splice(FX.tw.indexOf(w),1);w.res(true);}}
  const A=FX.A;
  if(FX.exp){A.me.update(dt);A.mate.update(dt);}
  stepParts(dt);stepAmbient(dt);updateCam(dt);if(FX.exp)ropeStep(dt);
  FX.storm=(FX.storm||0)+((FX.stormOn?1:0)-(FX.storm||0))*Math.min(1,dt*1.5);
  if(typeof windAt==="function")windAt(FX.mode==="game"&&FX.cam?Math.max(uOf(FX.cam.y),FX.storm):0,!!FX.camp);
  if(FX.visible&&!document.hidden)paint(t);
  FX.raf=requestAnimationFrame(frame);
}
// paint rock chunks near the camera when the browser is idle, so climbing never stalls on them
// the prefetcher: between frames, a few milliseconds at a time, it paints the chunks two screens around the view,
// nearest first, so the climb almost never meets a chunk that isn't ready
function prefetch(){const idle=window.requestIdleCallback;
  const step=dl=>{const c=FX.cam,until=performance.now()+(dl&&dl.timeRemaining?Math.min(dl.timeRemaining(),8):5);
    if(c&&FX.cv){let B=FX.build;
      if(B&&(B.gen!==FX.chunkGen||FX.chunks.has(B.ci)))B=FX.build=null;
      if(!B){const [n1,n2]=chunkRange(c.y-2*FX.vh-CHK,c.y+2*FX.vh+CHK),mid=chunkRange(c.y,c.y)[0],todo=[];
        for(let ci=n1;ci<=n2;ci++)if(!FX.chunks.has(ci))todo.push(ci);todo.sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid));
        if(todo.length)B=FX.build={ci:todo[0],it:paintChunkGen(todo[0]),gen:FX.chunkGen};}
      while(B&&performance.now()<until){const r=B.it.next();if(r.done){FX.chunks.set(B.ci,r.value);if(FX.chunks.size>24)FX.chunks.delete(FX.chunks.keys().next().value);FX.build=B=null;}}}
    if(idle)idle(step,{timeout:200});else setTimeout(()=>step(null),16);};
  if(idle)idle(step,{timeout:200});else setTimeout(()=>step(null),16);}
function paint(t){
  const g=FX.g,w=FX.vw,h=FX.vh;if(!FX.cam||!FX.exp)return;
  const S=FX.split;if(!S||!S.panes){paintView(t,FX.cam,FX.ox,w,h);if(FX.offPair)paintOffTag();return;}
  // split: each half painted with its own camera, clipped to its pane; a divider and a tag on each
  for(const P of S.panes){g.save();g.beginPath();g.rect(P.x,0,P.w,h);g.clip();g.translate(P.x,0);paintView(t,P.cam,P.ox,P.w,h,P);g.restore();}
  const k=clamp((FX.time-S.t0)/.3,0,1),A=FX.area,px=FX.px,ay=R0(A.y/px),ah=R0(A.h/px),dx=S.panes[1].x-1,len=R0(h*smooth(k));
  // (the divider is the rope between the two panes: straight when it's tight, a gentle wave while it has give)
  {const T=ropeTones(),amp=(FX.ropeSlack||0)*1.5;rect(g,dx-2,0,5,len,INK);
    for(let y=0;y<len;y++){const x=dx+R0(Math.sin(y/11)*amp);g.fillStyle=T.s;g.fillRect(x+1,y,1,1);g.fillStyle=y%6===2?T.l:T.m;g.fillRect(x,y,1,1);}}
  S.panes.forEach((P,i)=>{const tag="P"+(i+1),x=P.x+5,y=ay+5,wd=PF.width?PF.width(tag):12;
    rect(g,x-2,y-2,wd+12,11,INK);rect(g,x-1,y-1,wd+10,9,i?"#e8a33b":"#c4262a");rect(g,x+1,y+1,3,5,C.cream);
    PF.draw(g,tag,x+6,y+1,C.cream);});}
// the partner out of view (above or below the open area): a tag at that edge, straight above or below them, in their
// player colour with an arrow pointing their way, so the player always knows where the other end of the rope is
function paintOffTag(){const g=FX.g,own=FX.own||FX.A.me,r=FX.pair&&FX.pair.find(x=>x!==own);if(!r||r.hidden||!FX.cam)return;
  const A=FX.area,px=FX.px,ay=R0(A.y/px),ax=R0(A.x/px),aw=R0(A.w/px),oy=R0(FX.cam.my-FX.cam.y),sy=r.N.y+oy;
  // (the camera plans for the smallest open space this screen has, but the tag goes by what is really in sight now:
  // the climb down to the top of the question sheet as it is at this moment)
  let vb=(A.y+A.h)/px;{const pn=document.getElementById("panel"),pr=pn&&pn.getBoundingClientRect(),cr=FX.cv.getBoundingClientRect();
    if(pr&&pr.height&&pr.width>cr.width*.6&&pr.top>cr.top+cr.height*.25)vb=Math.max(vb,(pr.top-cr.top)/px);}
  const ah=R0(vb)-ay,up=sy-HEAD*.5<ay,down=sy-HEAD*.4>ay+ah;if(!up&&!down)return;
  const i=FX.pair.indexOf(r),tag="P"+(i+1),wd=PF.width?PF.width(tag):12,bw=wd+16,bh=11;
  const x=clamp(R0(r.N.x+FX.ox)-(bw>>1),ax+3,ax+aw-bw-3),y=up?ay+4:ay+ah-bh-4;
  // (a gentle bob toward them, none for reduced motion)
  const b=RM.matches?0:R0(Math.sin(FX.time*4)*1.2)*(up?-1:1);
  rect(g,x-1,y-1+b,bw+2,bh+2,INK);rect(g,x,y+b,bw,bh,i?"#e8a33b":"#c4262a");PF.draw(g,tag,x+3,y+2+b,C.cream);
  // the arrow: a small solid triangle in cream after the tag's letters
  const tx=x+wd+7,ty=y+2+b;for(let k=0;k<4;k++){const yy=up?ty+1+k:ty+5-k;g.fillStyle=C.cream;g.fillRect(tx+3-k,yy,1+2*k,1);}}
// one view of the scene: camera c, the wall's across offset ox, w by h canvas pixels from the view's left edge
// (pane: one half of the split view, which shows only its own climber's end of the rope, fading out toward the
// divider; the divider carries the rope between them)
function paintView(t,c,ox0,w,h,pane){
  const g=FX.g;
  // (a shake is a jolt along the blow, mostly up and down, dying away: the same in both halves of a split view, and
  // none at all for anyone who asks for less motion)
  const sa=RM.matches?0:FX.shake*2.6,sp=FX.time*34,sx=R0(sa*.35*Math.sin(sp*1.3)),sy=R0(sa*Math.cos(sp));
  // screen = world + (ox, oy): every offset is a whole pixel, so nothing ever shimmers
  const oyF=c.my-c.y,ox=ox0+sx,oy=R0(oyF)+sy,vy0=-oy,vy1=h-oy,u=uOf(c.y);
  // the valley sinks as the team climbs: each layer by its own share of the camera's height
  const climb=-c.y,art=ART.valley;
  if(art)drawValley(g,w,h,climb);else drawSky(g,w,h,u);
  // drifting clouds stay in the open sky (over the backdrop, only above its peaks)
  const cloudMax=h*.7;
  for(let k=0;k<6;k++){const cx=R0(((hash(k,1)*w*1.6+t*(1.2+hash(k,3)*1.5))%(w*1.6))-w*.3),cy=R0(h*(.08+hash(k,4)*.3)+climb*.03);
    if(cy<cloudMax)drawCloud(g,cx,cy,.8+hash(k,2)*.6,k);}
  if(!art)for(const L of FX.layers){const y=R0(climb*L.par);if(y<h)g.drawImage(L.c,0,y);}
  if(vy1>-215){const B=baseLayer(ox0,w);g.drawImage(B.c,B.x0+ox,B.y0+oy);}
  const [c1,c2]=chunkRange(vy0,vy1);for(let ci=c1;ci<=c2;ci++){const c=chunk(ci);g.drawImage(c,(c.x0||0)-CHK_X0+ox,-(ci+1)*CHK+oy);}
  for(const [kk,ix] of [["c1",IDX_C1],["c2",IDX_C2]]){const y=-ix*HS;if(y>vy0-70&&y<vy1+30)drawCamp(g,kk,y,t,ox,oy);}
  if(vy0<TOPY+60)drawSummit(g,t,ox,oy);
  // birds cross in front of the mountain (drawn after all of it, the wall and the valley's ranges too, so they never
  // pass behind or into the rock), and behind the climbers
  for(const b of FX.birds)for(let i=0;i<b.n;i++)g.drawImage(sprites().bird[Math.floor(b.t*7+i*1.3)%4],R0(b.x-i*13),R0(b.y*h+(i%2?5:-2)*i+Math.sin(b.t*1.4+i)*2));
  // the next pitch's goal: a little gold pennant pinned to the rock at the route, with the pitch's number beside it
  // (outlined, so it reads against the busy granite)
  if(FX.label){const i=FX.label.i,[hx,hy]=holdXY(FX.exp.choice,i),x=hx+6+ox,y=hy+oy,txt=FX.label.text,F=pennant(9,7,C.gold,"goal");
    rect(g,x-1,y-12,3,13,INK);rect(g,x,y-11,1,11,C.metal);g.drawImage(F[RM.matches?0:Math.floor(t*6)%4],x+2,y-13);
    for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1],[1,1]])PF.draw(g,txt,x+13+dx,y-9+dy,INK);PF.draw(g,txt,x+13,y-9,C.cream);}
  // (the climbers keep the camera's fraction of a pixel, so the one it follows holds still on screen rather than
  // flickering a pixel up and down as their rounding and the camera's take turns)
  FX.sub=oyF-R0(oyF);
  holds(g,ox,oy,vy0,vy1);drawHook(g,ox,oy);
  FX.rope.draw(g,ox,oy,pane?{from:1,fromEnd:pane.r===FX.A.me,len:70,fade:16}:{});
  FX.A.mate.draw(g,t,ox,oy);FX.A.me.draw(g,t,ox,oy);FX.rope.knots(g,ox,oy);
  drawPoofs(g,ox,oy);
  if(FX.night>0)drawNight(g,w,h,t,ox,oy);
  if(FX.storm>.01)drawStorm(g,w,h,t);
  drawParts(g,ox,oy,t); // (after the night, so the sleepers' z's stay bright)
}
// a storm on the wall (a wall event): the light goes grey and rain drives across in slanting streaks
function drawStorm(g,w,h,t){const k=FX.storm;g.fillStyle=`rgba(30,38,52,${(.30*k).toFixed(3)})`;g.fillRect(0,0,w,h);
  // each drop falls its whole way down along one slanting line, then starts again somewhere new: never a jump mid-fall
  g.fillStyle=`rgba(200,214,232,${(.5*k).toFixed(3)})`;const n=Math.round(70*k),H=h+40;
  for(let i=0;i<n;i++){const sp=150+hash(i,31)*60,ph=t*sp+hash(i,33)*H,cyc=Math.floor(ph/H),y=ph-cyc*H-20,x0=hash(i,cyc*7+1)*(w+80);
    for(let j=0;j<7;j++){const yy=y-j,xx=x0-yy*.32;if(xx>=0&&xx<w&&yy>=0&&yy<h)g.fillRect(R0(xx),R0(yy),1,1);}}}
// night at camp: the whole scene sinks into deep blue, stars come out over the valley, and the tent and its
// lantern glow through it
function drawNight(g,w,h,t,ox,oy){const n=FX.night,cp=FX.camp;
  g.fillStyle=`rgba(6,10,32,${(.66*n).toFixed(3)})`;g.fillRect(0,0,w,h);
  const edge=ox-20;for(let i=0;i<70;i++){const sx=R0(hash(i,21)*w),sy=R0(hash(i,22)*h*.55);if(sx>edge)continue;
    if(hash(i,23)*1.3>n)continue;const tw=Math.sin(t*2+i*1.7)>.7;dot(g,sx,sy,tw?"#ffffff":"#c9d6f2");}
  if(!cp)return;const S=campSpots(cp.ix),cy=cp.cy;
  // (the tent glows through the dark only once both are inside it; while they still stand at its door, redrawing
  // it would show it through them)
  if(cp.tent>0&&cp.sleep){g.globalAlpha=.55*n;drawTentRise(g,S.tentX+ox,cy+oy,cp.tent);g.globalAlpha=1;}
  // (the lantern at the tent door burns through the night)
  if(cp.tent>=TENT_UP&&ART.props&&ART.props.lantern){const lx=S.door-12+ox,ly=cy-9+oy;
    for(const [r,a] of [[13,.10],[8,.16],[4,.22]]){g.globalAlpha=a*n;pdisc(g,lx,ly,r,"#ffd27a");}g.globalAlpha=1;prop(g,"lantern",S.door-18+ox,cy+1+oy);}}

/* ---------- overlays: pixel title cards, captions and confetti ---------- */
function title(text,sub,tone){const fx=$("#fx");if(!fx)return;fx.querySelectorAll(".tcard").forEach(x=>x.remove());
  const el=document.createElement("div");el.className="tcard "+(tone||"");
  el.innerHTML=`<b>${[...text].map((ch,i)=>`<span style="--i:${i}">${ch===" "?"&nbsp;":esc(ch)}</span>`).join("")}</b>${sub?`<small>${esc(sub)}</small>`:""}`;
  fx.appendChild(el);setTimeout(()=>el.remove(),2700);}
function caption(text){const fx=$("#fx");if(!fx)return;fx.querySelectorAll(".cap").forEach(x=>x.remove());
  const el=document.createElement("div");el.className="cap";el.textContent=text;fx.appendChild(el);setTimeout(()=>el.remove(),2900);}
// confetti: scraps of colour let go across the top of the view, drawn on the scene's own pixel grid
function confetti(n=28){const c=FX.cam;if(!c||RM.matches)return;const cols=[C.red,C.gold,"#2f8f8a",C.cream,"#9bd16a"],top=-R0(c.my-c.y);
  for(let i=0;i<n*2&&FX.parts.length<300;i++)FX.parts.push({k:"conf",x:Math.random()*FX.vw-FX.ox,y:top-6+Math.random()*FX.vh*.3,vx:(Math.random()-.5)*14,vy:14+Math.random()*30,g:60,
    l:3.5+Math.random()*2,m:6,c:cols[i%cols.length],ph:Math.random()*6});}

/* ---------- sequences ---------- */
// the time for each move up or down the wall (one hold): one steady pace for every climb, however long, in every
// mode, so each reach, step and pull reads, and a climber never hurries
// (and on the ground and on ledges, a brisk walk)
const WALK=46;
const HOLD_MS=650,stepMsFor=()=>HOLD_MS;
function place(r,i){const rs=r.rest(i);if(rs){r.standAt(rs.x,rs.y);r.hi=i;}else r.grab(Math.max(i,2));}
function placeTeam(exp,li){FX.exp=exp;FX.camp=null;FX.night=0;FX.leaving=null;FX.A.me.hidden=FX.A.mate.hidden=false;
  for(const r of [FX.A.me,FX.A.mate])r.lastDraw=r.blend=null; // (a placement is a cut, not a move)
  place(FX.A.me,li);place(FX.A.mate,mateIdx(li));}
/* ---------- camp: pitched on arrival, slept in through the night, packed away in the morning ---------- */
const campOf=ix=>ix===IDX_C1?"c1":ix===IDX_C2?"c2":null;
// the team has both arrived on the ledge: they kneel at the tent's two corners (the one further in at the far
// corner, so neither walks through the other) and pitch it; dusk falls, and they walk to the door and turn in
// (making camp and breaking it take a while: a tap on the scene runs them on four times faster; campBusy marks them)
async function makeCamp(ix,ch="main"){FX.campBusy=true;if(!RM.matches)caption(tt("Tap to skip"));try{return await makeCamp0(ix,ch);}finally{FX.campBusy=false;}}
async function makeCamp0(ix,ch="main"){const k=campOf(ix);if(!k)return true;const A=FX.A,S=campSpots(ix),cy=-ix*HS;
  const [me,mate]=A.me.N.x<=A.mate.N.x?[A.me,A.mate]:[A.mate,A.me]; // (one at each corner of the tent)
  FX.camp={k,ix,cy,tent:0,sleep:false};FX.leaving=null;const cp=FX.camp;
  const walk=Math.max(me.walkTo(S.meWork),mate.walkTo(S.mateWork));if(!(await wait(walk+150,ch)))return false;
  me.work(1);mate.work(-1);
  // the canvas and poles are thrown down in a puff of dust, and the tent rises between the two of them
  // (each beat kept, none drawn out: the whole evening, from the ledge to the tent zipped shut, about four seconds)
  if(!(await wait(220,ch)))return false;poof(S.door,cy,true);
  for(let n=1;n<=TENT_UP;n++){cp.tent=n;if(n===TENT_UP)sfx("thud");if(!(await wait(n===1?240:120,ch)))return false;}
  if(!(await wait(260,ch)))return false;
  me.standAt(me.N.x,cy);mate.standAt(mate.N.x,cy);if(!(await wait(180,ch)))return false;
  if(!(await play(1100,p=>{FX.night=smooth(p);},ch)))return false;
  const w2=Math.max(me.walkTo(S.door),mate.walkTo(S.door+6));if(!(await wait(w2+100,ch)))return false;
  me.hidden=mate.hidden=true;FX.camp.sleep=true;sfx("zip");return true;}
// the next pitch starts from camp: dawn breaks, the team comes out, the partner packs the tent away from its far
// corner while the leader waits by the door, and both walk back toward the wall, the leader ahead,
// so nobody passes anybody. Both climbers' moves wait on the same morning.
function leaveCamp(ch="main"){if(!FX.camp)return Promise.resolve(true);if(FX.leaving)return FX.leaving;
  FX.campBusy=true;return FX.leaving=(async()=>{try{return await leave0();}finally{FX.campBusy=false;}})();
  async function leave0(){const A=FX.A,me=A.me,mate=A.mate,cp=FX.camp,ix=cp.ix,S=campSpots(ix);
    me.hidden=mate.hidden=false;cp.sleep=false;me.standAt(S.door+8,cp.cy);mate.standAt(S.door,cp.cy);me.hi=mate.hi=ix;
    if(!(await play(900,p=>{FX.night=1-smooth(p);},ch)))return false;
    const w=mate.walkTo(S.meWork);if(!(await wait(w+100,ch)))return false;
    // the tent comes down the way it went up, and its heap is packed away in a puff of dust
    mate.work(1);
    for(let n=TENT_UP-1;n>=1;n--){if(!(await wait(n===TENT_UP-1?220:110,ch)))return false;cp.tent=n;}
    if(!(await wait(200,ch)))return false;cp.tent=0;poof(S.door,cp.cy,true);if(!(await wait(180,ch)))return false;
    mate.standAt(mate.N.x,cp.cy);const w3=Math.max(me.walkTo(me.rest(ix).x),mate.walkTo(mate.rest(ix).x));
    if(!(await wait(w3+100,ch)))return false;
    me.standAt(me.rest(ix).x,cp.cy);mate.standAt(mate.rest(ix).x,cp.cy);FX.camp=null;FX.night=0;return true;}}
async function climbRig(r,to,ms,id,ch="main"){
  const ok=()=>FX.ch[ch]===id,lead=r===FX.A.me;
  if(FX.camp&&to!==FX.camp.ix&&!(await leaveCamp(ch)))return false;
  if(to<r.hi)return downRig(r,to,ms,id,ch);
  // (still walking somewhere on the ledge, such as trading places with the partner: finish the walk first)
  while(r.mode==="walk"){if(!(await wait(50,ch)))return false;}
  // from the meadow or a ledge: walk over to the foot of the rock, then reach up onto it, high enough that the boots
  // clear the ground
  if(r.mode==="stand"){if(to<=r.hi)return ok();const first=Math.min(to,r.hi+LOW),hp=r.hangAt(first);
    if(Math.abs(hp.x-4-r.N.x)>6){const d=r.walkTo(hp.x-4,40);if(!(await wait(d,ch)))return false;}
    // (sitting, they stand up before reaching for the rock)
    if(r.sit>.02){r.noSit=true;if(!(await wait(r.sit*SIT_UP*1000+40,ch)))return false;}
    const rd=clamp(Math.abs(r.hangAt(first).y-r.N.y)/150,.4,.75);r.reachFrom(first,rd);if(!(await wait(rd*1000+40,ch)))return false;}
  // (onto a ledge the last move is the pull over its tip, not a move up to the ledge level, which lies back by the wall)
  const last=r.rest(to)?to-1:to;
  // (a run of moves has a rhythm: the first is a little slower, as they commit to it, the middle ones flow, the last
  // eases into the stance; about the same time in all)
  for(let k=0,n=Math.max(0,last-r.hi);r.hi<last;k++){const f=n<3?1:k===0?1.16:k===n-1?1.1:.93,d=ms*f;
    r.stepUp(d/1000);if(!(await wait(d,ch)))return false;}
  {const d=r.rest(to)?0:r.settle(1,ms*CYC_H/HS);if(d&&!(await wait(d,ch)))return false;}
  // onto a ledge: the route comes up under its outer tip, so they pull straight up over the tip and walk in: to the
  // spot by the wall, or, if their partner already stands there, to the one short of it (so nobody passes anybody)
  const rs=r.rest(to);
  if(rs&&r.mode==="climb"){const o=r===FX.A.me?FX.A.mate:FX.A.me,there=(o.mode==="stand"||o.mode==="walk")&&(o.hi===to||(to>=IDX_TOP&&o.hi>=IDX_TOP)),spot=restSpot(to,there?1:0);
    // (the top has no single pitch number, and the partner may still be walking up the ridge: the spot is taken)
    // (the top: they come up over the rock's real edge there, which leans out, and stand on the slope just in from it)
    const topTip=to>=IDX_TOP?rockEdge(TOPY-8):null,ey=to>=IDX_TOP?R0(peakTop(topTip+MANTLE_IN))+2:spot.y;
    // (the pull-up starts from the still grip with the right hand high; if they hang on the other one, one more
    // half of the climb brings them to it)
    if(r.L.art&&r.L.art.mantle&&climbPhase(r.cy(),true).f!==5){const d=HOLD_MS*CYC_H/HS/1000;r.slide(r.N.x,r.N.y-CYC_H,d);if(!(await wait(d*1000+20,ch)))return false;}
    const top=to>=IDX_TOP,d=r.L.art&&r.L.art.mantle?(top?1.9:1.25):.45;
    // (the last move of the climb: a breath and a dip of chalk before the heave over the summit's edge)
    if(top){puff(r.N.x+5,r.N.y-38);sfx("chalk");if(!(await wait(320,ch)))return false;}
    sfx("mantle");r.topOut(r.N.x,ey,d,top?topTip:LEDGE_TIP+campDX(to));if(top)wait(d*420,ch).then(z=>z&&sfx("hup"));if(!(await wait(d*1000,ch)))return false;
    r.land(r.N.x,ey);r.hi=to;sfx("step");if(!(await wait(to>=IDX_TOP?520:140,ch)))return false;
    // (the top: up the slope to their own spot on it, the second beyond the first, step by step over the ridge)
    if(to>=IDX_TOP){const tx=spot.x,dir=tx>r.N.x?1:-1;r.mode="walk";r.dir=dir;
      for(let x=r.N.x;dir*(tx-x)>0;){const nx=dir>0?Math.min(tx,x+6):Math.max(tx,x-6),d=Math.abs(nx-x)/30;
        r.mode="walk";r.slide(nx,R0(peakTop(nx))+2-LEG,d);r.gx=nx;if(!(await wait(d*1000,ch)))return false;x=nx;}
      r.standAt(tx,R0(peakTop(tx))+2);}
    // (straight in from the edge, so a partner coming up behind has room)
    if(to<IDX_TOP&&Math.abs(r.N.x-spot.x)>3){const d=r.walkTo(spot.x);if(!(await wait(d,ch)))return false;}
    if(!(await wait(220,ch)))return false;}
  return ok();
}
async function downRig(r,to,ms,id,ch){const ok=()=>FX.ch[ch]===id,rs=r.rest(to),stop=rs?to+LOW:to;
  if(r.mode==="stand"){const at=Math.max(r.hi,stop+1),tip=r.rest(r.hi)&&r.hi<IDX_TOP?LEDGE_TIP+campDX(r.hi):null;
    // (on a ledge: walk to its edge, where a pull-up onto it ends, and lower off it; elsewhere, take the hold)
    const fx=r.rest(r.hi)?r.lowerFrom(at,tip):null;
    if(fx!=null){if(Math.abs(fx-r.N.x)>3){const d=r.walkTo(fx,40);if(d&&!(await wait(d,ch)))return false;}
      const L=r.lowerOff(at,tip,1.1);if(!(await wait(1100,ch)))return false;r.mantling=false;r.mt=null;
      if(L&&L.hy!==L.y){r.slide(L.x,L.y,.3);if(!(await wait(320,ch)))return false;}r.grab(at);}
    else r.grab(at);}
  while(r.hi>stop){r.stepDown(ms/1000);if(!(await wait(ms,ch)))return false;}
  if(!rs){const d=r.settle(-1,ms*CYC_H/HS);if(d&&!(await wait(d,ch)))return false;}
  if(rs){r.dropTo(rs.x,rs.y,.3);if(!(await wait(320,ch)))return false;r.land(rs.x,rs.y);r.hi=to;sfx("thud");if(!(await wait(400,ch)))return false;}
  return ok();}
// the rope catches a falling climber: it snaps taut and twangs, the view jolts and the partner is dragged by it
function caught(r,vr){FX.ropeJerk=FX.time;FX.ropeJerkKind="catch";FX.shake=Math.max(FX.shake,clamp(vr/160,.3,.8));sfx("catch");if(r===FX.own)buzz("catch");
  const o=r===FX.A.me?FX.A.mate:FX.A.me;o.yank();if(r.catchWord)pop(r,r.catchWord);r.catchWord=null;}
// a fall. Slipping with a hook clipped, the climber drops a body length, the rope catches them and they swing back
// to the rock. Without one they fall to the anchor: past a bolt on the wall the rope catches them below it, and
// they hang and swing a moment before climbing back to it; down to the meadow or a camp they land on their feet
// the push away from the wall that brings a fall from (x, y) down to the floor at (tx, floor): the fall's own motion
// (see Rig.update) run ahead at 60 steps a second, for a push found by halving
function pushTo(x,y,tx,floor){const land=p=>{let X=x,Y=y,vx=-p,vy=-28;const h=1/60;for(let n=0;n<900&&Y<floor;n++){vy+=450*h;X+=vx*h;Y+=vy*h;const d=Math.pow(.5,h);vx*=d;vy*=d;}return X;};
  let a=10,b=160;if(land(a)<=tx)return a;if(land(b)>=tx)return b;
  for(let k=0;k<20;k++){const m=(a+b)/2;if(land(m)>tx)a=m;else b=m;}return (a+b)/2;}
async function fallRig(r,anchor,back,id,ch,hook,hookIdx){
  const rs=r.rest(anchor),near=r===FX.A.me;pebbles(r);if(near&&!hook)sfx("whistle");sfx("woosh");
  // (well out from the wall over the meadow, so the fall clears a partner on the rock below; only a little over a
  // camp ledge, so it lands on it)
  // (down to the meadow, the push out from the wall is the one that lands them on their own spot there, so they
  // never come down on top of their partner)
  // (onto a camp ledge too: the push that lands them on their own spot there, clear of a partner on the wall)
  if(rs&&!hook){if(r.mode==="climb"){r.jolt(3);if(!(await wait(90,ch)))return false;}
    r.startFall(null,null,0,pushTo(r.N.x,r.N.y,rs.x,rs.y-LEG),rs.y-LEG);
    // (on the feet again: a moment dazed, then back to where they stand at camp)
    while(r.mode==="fall"){if(!(await wait(60,ch)))return false;}
    if(!(await wait(LAND_MS+500,ch)))return false;const d=r.walkTo(rs.x);if(d&&!(await wait(d,ch)))return false;
    r.hi=anchor;return ok();}
  // (caught below an anchor, the rope holds them a little out from the wall, so they hang clear of a partner below)
  // (onto a clipped hook: the rope runs through its carabiner, so they drop past it by as far as they were above
  // it, and the rope catches them below it)
  // (they hang from a real point on the rope: the clipped hook, or, with none, a quickdraw on the bolt at the hold
  // the fall stops at, which shows while they hang on it. The swing is about a point as far out from that pin as the
  // harness is from the hips, so the rope runs straight from the harness up to the pin, never off into the air; but
  // never further in than where they hang on the rock, and the rock stops a swing back into it)
  const hp=hookIdx!=null?hookXY(FX.exp.choice,hookIdx):null,ri=hook?Math.max(1,r.hi-1):anchor;
  let pin=hp;if(!pin){pin=hookXY(FX.exp.choice,ri);FX.hookNew=ri;FX.hookAt=FX.time;}
  FX.runner={i:hp?hookIdx:ri,x:pin[0],y:pin[1],r,hook:!!hp};
  const off=r.tie().x-r.N.x,ax=Math.min(pin[0]-off,r.N.x),ayy=pin[1],wallX=r.N.x+1;
  if(hook||hp)r.catchWord=tt("HOOK HELD!");
  // (the slip: a hand comes off and the body drops a few pixels before it leaves the wall)
  if(r.mode==="climb"){r.jolt(3);if(!(await wait(90,ch)))return false;}
  r.startFall(ax,ayy,hook?Math.hypot(r.N.x-ax,r.N.y-ayy)+10:30,hook?22:60);r.fall.wall=wallX;
  // (hanging: the swings die away, then they reach back to the rock)
  {const t0=FX.time;for(;;){if(!(await wait(60,ch)))return false;const el=FX.time-t0,F=r.fall;
    if(el>(hook?2:2.6)||(F&&F.caught&&el>(hook?.9:1.4)&&Math.hypot(r.v.x,r.v.y)<14))break;}}
  // (then the rope brings them in: the point they hang from eases in over the rock, so they swing in and come to rest
  // with their boots against the face, and only then reach up for the holds)
  {const F=r.fall;if(F&&F.ax!=null&&F.wall!=null){const a0=F.ax;
    if(!(await play(380,k=>{F.ax=lerp(a0,F.wall+2,smooth(k));},ch)))return false;
    if(!(await wait(160,ch)))return false;}}
  // (the reach back to the holds takes as long as the distance asks, at about a climber's own pace: a fixed time
  // made a long way back a dash)
  {const i=clamp(Math.round(-(r.N.y+HANG[1])/HS),2,IDX_TOP-1),p=r.hangAt(i),d=clamp(Math.hypot(p.x-r.N.x,p.y-r.N.y)/70,.42,.9);
    r.reachFrom(i,d);if(!(await wait(d*1000+(hook?40:220),ch)))return false;}
  if(FX.runner&&FX.runner.r===r)FX.runner=null;
  return climbRig(r,back,HOLD_MS,id,ch);
  function ok(){return FX.ch[ch]===id;}
}
// reaching the summit is a celebration; reaching a camp is quieter: a title, then the team gets to work
function arrive(name,exp,to){if(typeof buzz==="function")buzz("arrive");const top=name==="summit";title(top?tt("SUMMIT!"):upper(tt(name)),`${fmt(mAlt(exp,to*HS/WK+ALT.base))} m`,"camp");
  if(top){confetti();sfx("summit");FX.A.me.cheer=2.6;}else sfx("thud");}
// a round plays out: a beat while both chalk up; the rope jerks whoever it holds back; whoever got it wrong comes
// off (onto the hook, the rope or down to the anchor); whoever got it right climbs to their next pitch, the higher
// one first; and if that brings both onto a camp ledge or the top, they arrive
// the hold a hook clipped at pitch p is on: just under the hands of a climber hanging there (none on a ledge)
const hookIdxAt=(exp,p)=>{const i=idxOf(exp,p);return i>1&&i!==IDX_C1&&i!==IDX_C2&&i<IDX_TOP?i-1:null;};
/* THE DIRECTOR. The climbers' moves come as sequences (a result played out, a climb to new places, the summit,
   breaking camp). Each one starts from where the last one left the climbers, so they run strictly one after another:
   a new one waits in the queue until the one before has finished, and while any wait the whole scene plays faster
   (catch-up) so it never falls far behind the game. Only a real cut (opening a team, a new mountain: snap, the
   lobby's demo) cancels what is under way, through the channel id; no sequence is ever cut off in the middle. */
const DIR={q:[],busy:false,gen:0};
function enqueue(fn){DIR.q.push(fn);if(!DIR.busy)pump();}
async function pump(){const gen=DIR.gen;DIR.busy=true;
  while(DIR.q.length&&gen===DIR.gen){const fn=DIR.q.shift(),id=FX.ch.main;try{await fn(id);}catch(e){console.error(e);}}
  if(gen===DIR.gen)DIR.busy=false;}
// (a cut: whatever is queued is dropped, what is under way is cancelled, and a fresh queue starts; a sequence whose
// tweens were thrown away with the old canvas can never hold the new queue up)
function dirReset(){DIR.q.length=0;DIR.gen++;DIR.busy=false;FX.ch.main++;FX.runner=null;}
async function runEvent(exp,o,t){
  const id=FX.ch.main,A=FX.A,ok=()=>FX.ch.main===id,T=rigTargets(t);
  const who=memberIds(t).map(u=>({r:rigOfId(t,u),x:(o.pl||{})[u]||{}})).filter(w=>w.r);
  for(const w of who)puff(w.r.N.x+5,w.r.N.y-38);sfx("chalk");if(!(await wait(SUSPENSE_MS)))return;
  if(typeof revealNow==="function")revealNow(t.round.id); // (the panel shows how it went as the climb starts)
  // the rope jerk: the one too far ahead is snapped back onto their holds, the rope twangs, their partner feels it
  const held=who.find(w=>w.x.held);
  if(held){const hr=held.r,y0=hr.N.y,up=hr.mode==="climb";
    if(up){hr.slide(hr.N.x,y0-9,.36);sfx("hup");if(!(await wait(360)))return;}
    FX.ropeJerk=FX.time;FX.ropeJerkKind="jerk";FX.shake=Math.max(FX.shake,1.8);sfx("boing");sfx("thud");pebbles(hr);pebbles(hr);pop(hr,tt("ROPE JERK!"));
    if(up)hr.slide(hr.N.x,y0,.1);
    caption(tt("Rope jerk! {n} pitches ahead is as far as the rope goes",{n:MAX_GAP}));
    hr.jolt(up?14:6);const other=who.find(w=>w!==held);if(other){other.r.yank();if(other.r.mode==="climb")other.r.jolt(8);}
    if(!(await wait(950)))return;}
  const side=[];
  for(const w of who.filter(w=>w.x.fall)){const r=w.r,tg=T.get(r);
    // still on the meadow or a ledge: a wrong answer doesn't get them onto the rock at all. They stay where they stand,
    // shoulders down, and it doesn't hold the partner up.
    if(r.mode==="stand"){caption(tt("Wrong answer. No way up this time"));
      if(r.L.art&&r.L.art.slump){r.play([["slump",SLUMP_MS],["stand",650],["stand2",650]],1);r.calm();}}
    else if(w.x.caught||tg>=r.hi){caption(w.x.caught?tt("Wrong hold, but the hook holds"):tt("Wrong hold!"));if(!(await fallRig(r,r.hi-1,r.hi,id,"main",true,w.x.caught?hookIdxAt(exp,w.x.to):null)))return;}
    else{title(tt("WHOOPS!"),w.x.hooked?tt("Onto the hook at {alt} m",{alt:fmt(mAlt(exp,tg*HS/WK+ALT.base))}):tt("Down to {alt} m",{alt:fmt(mAlt(exp,tg*HS/WK+ALT.base))}),"bad");
      if(!(await fallRig(r,tg,tg,id,"main",false,w.x.hooked?hookIdxAt(exp,w.x.to):null)))return;}}
  const ups=who.filter(w=>!w.x.fall&&T.get(w.r)>w.r.hi).sort((a,b)=>T.get(b.r)-T.get(a.r));
  const jobs=ups.map((w,k)=>wait(k*700).then(z=>z&&climbRig(w.r,T.get(w.r),stepMsFor(T.get(w.r)-w.r.hi),id)));
  for(const j of [...jobs,...side])if(!(await j))return;
  // both right, both up: a fist in the air
  if(who.length>1&&who.every(w=>w.x.ok&&w.x.to>w.x.from)&&!o.arrived)for(const w of who){const r=w.r;
    if(r.mode==="climb"&&r.L.art&&r.L.art.yes&&climbPhase(r.cy(),true).f===5){r.play([["yes",REST_MS],["hang",1e9]]);r.calm();}else if(r.mode==="stand")r.cheer=.9;}
  // (anyone not yet where they belong, such as the partner drawn beside a lone climber, moves there)
  for(const r of FX.rigs){const tg=T.get(r);if(ok()&&tg!=null&&r.hi!==tg&&r.mode!=="fall"&&!(await climbRig(r,tg,HOLD_MS,id)))return;}
  if(o.arrived&&ok()){const to=idxOf(exp,exp.pitch);arrive(o.arrived,exp,to);
    if(o.arrived==="summit")A.mate.cheer=1.8;else if(campOf(to))await makeCamp(to);}
}
async function runSummit(t){const A=FX.A,id=FX.ch.main;
  for(const r of FX.rigs)if(r.hi<IDX_TOP||r.mode!=="stand"){if(!(await climbRig(r,IDX_TOP,HOLD_MS,id)))return;}
  title(tt("TOP OF THE WORLD!"),`${MT(t.exp).name} · ${fmt(mAlt(t.exp,ALT.top))} m`,"camp");confetti(44);sfx("summit");
  A.me.cheer=3.2;if(!(await wait(400)))return;A.mate.cheer=3;}
async function runDemo(){ // lobby: a rope team climbs the whole cliff on a loop
  dirReset();const id=FX.ch.main,A=FX.A,ok=()=>FX.ch.main===id,tot=total(DEMO);
  placeTeam(DEMO,0);if(RM.matches)return;
  while(ok()){placeTeam(DEMO,0);FX.cam=null;if(!(await wait(1500)))return;
    for(let p=0;p<tot;p++){const to=idxOf(DEMO,p+1),ms=stepMsFor(to-A.me.hi),f=wait(700).then(r=>r&&climbRig(A.mate,mateIdx(to),ms,id));
      if(!(await climbRig(A.me,to,ms,id)))return;
      if(p===2&&!(await fallRig(A.me,A.me.hi-1,A.me.hi,id,"main",true)))return;
      if(to>=IDX_TOP){A.me.cheer=2;pop(A.me,tt("SUMMIT!"));}
      if(!(await f))return;
      if(to>=IDX_TOP){A.mate.cheer=1.6;if(!(await wait(2600)))return;}
      else if(campOf(to)){if(!(await makeCamp(to))||!(await wait(2200)))return;}
      else if(!(await wait(600)))return;}
    if(!(await wait(2500)))return;}}
// (opened or reloaded while the team is at a camp: the camp is already up and they are asleep in it)
function snap(exp,t){dirReset();const A=FX.A,ix=idxOf(exp,exp.pitch);placeTeam(exp,ix);
  A.me.gear=exp.rope;if(t.round.phase==="summit"){A.me.cheer=2;A.mate.cheer=2;}
  else if(campOf(ix)){FX.camp={k:campOf(ix),ix,cy:-ix*HS,tent:TENT_UP,sleep:true};FX.night=1;A.me.hidden=A.mate.hidden=true;}
  else for(const [rg,tg] of rigTargets(t))if(rg&&tg!==ix)place(rg,tg); // (each at their own pitch)
  FX.cam=null;}

function drawTopo(t){
  if(!ensureScene())return;
  if(!t){FX.focus="me";FX.label=null;FX.lit={c1:1,c2:1};FX.litAt={};FX.A.me.gear=3;
    if(FX.mode!=="lobby"){FX.mode="lobby";FX.exp=DEMO;setChars("lumberjack","woman");FX.cam=null;runDemo();}return;}
  const exp=t.exp,r=t.round;FX.exp=exp;setOwn(t);
  if(typeof charOf==="function"){const ids=memberIds(t),a=charOf(t,ids[0]);setChars(a,ids[1]?charOf(t,ids[1]):(a==="woman"?"lumberjack":"woman"));}
  // (the team's kit: its rope colour and summit flag)
  if(typeof ropeOf==="function"){Object.assign(ROPE,ropeOf(t).c);FX.flagC=flagOf(t).c;}FX.stormOn=r.phase==="answer"&&r.ev==="storm";
  // the hooks in the wall, each where it was clipped; a new one drops in with a word from whoever clipped it
  {const hs=(exp.hooks||[]).map(p=>hookIdxAt(exp,p)).filter(i=>i!=null),old=FX.hooks||[],fresh=hs.filter(i=>!old.includes(i));
    if(fresh.length&&FX.mode==="game"&&r.phase==="answer"&&FX.hooksOf===exp.n){FX.hookNew=fresh[fresh.length-1];FX.hookAt=FX.time;if(r.hookBy!==(typeof S!=="undefined"&&S.uid))sfx("clip");const who=rigOfId(t,r.hookBy);if(who)pop(who,tt("CLIPPED!"));}
    FX.hooks=hs;FX.hooksOf=exp.n;}
  const reached=Math.max(idxOf(exp,exp.pitch),idxOf(exp,exp.anchor));
  for(const [k,ix] of [["c1",IDX_C1],["c2",IDX_C2]]){const on=reached>=ix;if(on&&!FX.lit[k]&&FX.mode==="game")FX.litAt[k]=FX.time+1.6;FX.lit[k]=on;}
  FX.focus=r.phase==="summit"?"summit":"me";
  const tot=total(exp);
  // (the goal marker stands at this player's own next pitch, while there is one to climb to)
  const mine=posOf(exp,memberIds(t).includes(S.uid)?S.uid:memberIds(t)[0]);
  FX.label=r.phase!=="summit"&&mine<tot&&mine<capOf(exp)?{i:idxOf(exp,mine+1),text:`P${stageOf(exp,mine).i+1}`}:null;
  const st={n:exp.n,m:exp.m||"",pitch:exp.pitch,pos:memberIds(t).map(u=>posOf(exp,u)).join(","),res:r.phase==="reveal"?r.resolvedAt:null,phase:r.phase,gear:exp.rope};
  const prev=FX.state;FX.state=st;
  // (the mountain sets the snow line: the wall is repainted when it changes)
  const sn=MT(exp).snow;if(FX.snow!==sn){FX.snow=sn;FX.chunks.clear();FX.chunkGen=(FX.chunkGen||0)+1;FX.camps={};}
  {const M=MAPS.find(M=>M.steps.flat().includes(exp.m)),th=M&&THEMES[M.id]?M.id:null;
    if(FX.theme!==th){FX.theme=th;loadTheme(th);FX.chunks.clear();FX.chunkGen=(FX.chunkGen||0)+1;FX.camps={};FX.base=null;FX.signs=null;}}
  if(FX.mode!=="game"||!prev||prev.n!==st.n||prev.m!==st.m){FX.mode="game";FX.litAt={};if(r.phase!=="map"){FX.leadWant=leadOf(t);applyLead(FX.leadWant);}snap(exp,t);return;}
  // (a change of lead goes into the queue, ahead of the sequence that shows it)
  if(r.phase!=="map"){const L=leadOf(t);if(L&&L!==FX.leadWant){FX.leadWant=L;enqueue(()=>applyLead(L));}}
  // spent hooks leave the rack at once; a restock waits until the leader has pulled onto the camp ledge
  if(st.gear<prev.gear)FX.A.me.gear=st.gear;
  else if(st.gear>prev.gear)wait(2600,null).then(z=>{if(!z||FX.mode!=="game"||!FX.state||FX.state.n!==st.n||FX.state.gear!==st.gear)return;const me=FX.A.me;me.gear=st.gear;pop(me,tt("GEAR RESTOCKED!"));sfx("restock");});
  if(st.res&&st.res!==prev.res&&r.result){const res=r.result;enqueue(()=>runEvent(exp,res,t));}
  else if(st.pos!==prev.pos)enqueue(async id=>{const T=rigTargets(t);for(const rg of [FX.A.me,FX.A.mate]){const tg=T.get(rg);if(tg!=null&&tg!==rg.hi&&!(await climbRig(rg,tg,HOLD_MS,id)))return;}});
  if(st.phase==="summit"&&prev.phase!=="summit")enqueue(()=>runSummit(t));
  // morning: once the route on is picked, the team packs up camp before the next pitch
  else if(prev.phase==="camp"&&st.phase!=="camp")enqueue(()=>FX.camp?leaveCamp():true);
}
