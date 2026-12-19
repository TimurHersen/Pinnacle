// Loads the game's rule code (js/data, js/rules, js/core, js/ui: the files that used to be game.js and climber.js) into a sandbox with just enough of a browser
// stubbed in for the files to run, and hands back the functions the tests need. No dependencies. The files are ES
// modules; here their import lines and export words are taken out and they run one after another in one shared scope
// (in the browser's order for these files), which is how they behaved as plain scripts.
const vm=require("vm"),fs=require("fs"),path=require("path");
// (an import is one statement at the top of a file, over one or more lines; export only ever prefixes a declaration)
const plain=src=>src.replace(/^import [^;]*;\n/gm,"").replace(/^export (?=(async |const |let |function|class ))/gm,"");
module.exports=function load(){
  const noop=()=>{},el=()=>null;
  const document={addEventListener:noop,querySelector:el,querySelectorAll:()=>[],visibilityState:"hidden",documentElement:{},body:{classList:{add:noop,remove:noop,toggle:noop,contains:()=>false}}};
  const store=new Map();
  const ctx={console,Math,Date,JSON,setTimeout:noop,clearTimeout:noop,setInterval:noop,clearInterval:noop,document, // (no timers: nothing here waits)
   
    window:{},navigator:{},location:{origin:"",pathname:"/",search:"",hash:""},history:{replaceState:noop},
    localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v))},
    addEventListener:noop,fetch:()=>Promise.reject(new Error("no network in tests")),EventSource:function(){},
    clamp:(v,a,b)=>Math.max(a,Math.min(b,v))}; // (clamp lives in js/scene/state.js, which draws and isn't loaded here)
  vm.createContext(ctx);
  for(const f of ["core/i18n","lang/tr","data/content","data/roads","data/road-paths","data/quiz","rules/quiz-gen","core/store","core/base","rules/route","rules/progress","rules/road","rules/questions","rules/judge","rules/camp","rules/actions","ui/sheet-motion","ui/settings","ui/lobby","net/session","ui/icons","ui/portraits","ui/menu","ui/join-notice","ui/render","ui/panels","ui/map-panel","ui/camp-summit","ui/radio","ui/report","ui/panel-wiring","ui/tips","core/tick","data/wardrobe","rules/wardrobe","rules/inventory","rules/merge","rules/words","rules/prize-time","rules/profile","rules/points","rules/badges","net/leaderboards","ui/kit","ui/profile-summary","ui/climber-select","ui/profile-panel"])vm.runInContext(plain(fs.readFileSync(path.join(__dirname,"..","js",f+".js"),"utf8")),ctx,{filename:f+".js"});
  return vm.runInContext(`({QUIZ,MOUNTAINS,SEG0_TIERS,FORKS,MAX_GAP,S,fixTeam,newExp,lens,total,posOf,capOf,needsChoice,tierAt,
    pickQuiz,genQuiz,genById,quizById,PEAKS,charOf,dailyMtn,dailyQuiz,dayOf,profMerge,weekOf,applyOutcome,judge,ascentScore,ascentStars,startPitch,memberIds,MAPS,isOpen,mapDone,mapOpen,currentMap,progress,stopState,roadOf,drive,stopIndex,checkRoad,roadCacheClear,ROADS,ROAD_PATHS,setAllOpen,ITEMS,oddsFor,drawPrize,drawPrizes,takePrize,mergeWardrobe,fitWear,newPrize,prizeStage,pickOf,PRIZE,inventory,outfitsOf,wornBy,wearDefs,equip,unequip,adoptWear,ownedDefs,spares,mergeCheck,mergeOdds,mergeId,doMerge,MERGE,fits,itemById,isRude,cleanText,campState,drawAt,drawDone,newDraw,CAMP_WAIT,DRAW_MS,DRAW_HOLD})`,ctx);
};
