// Which phrases the game shows (tt("…") and tn(n,"…","…") in js/*.js) have no entry in a language's dictionary yet,
// and which dictionary entries nothing uses any more. Run from the repository root: node tools/i18n/missing.js [tr]
// (phrases built at run time, such as a map theme + " questions", are listed in DYNAMIC below so they aren't reported)
const fs=require("fs"),path=require("path"),lang=process.argv[2]||"tr";
global.I18N={};eval(fs.readFileSync(`js/lang/${lang}.js`,"utf8").replace(/^import [^;]*;\n/gm,""));const D=I18N[lang]; // (the dictionary is a module: its import line is taken out to run it here)
const used=new Set();
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?(e.name==="lang"?[]:walk(path.join(d,e.name))):e.name.endsWith(".js")?[path.join(d,e.name)]:[]);
for(const f of walk("js").filter(f=>!f.endsWith("i18n.js"))){const s=fs.readFileSync(f,"utf8");
  for(const m of s.matchAll(/\btt\(\s*"((?:[^"\\]|\\.)*)"/g))used.add(m[1].replace(/\\"/g,'"').replace(/\\'/g,"'"));
  for(const m of s.matchAll(/\btn\([^,]+,\s*"((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)"/g)){used.add(m[1]);used.add(m[2]);}}
const DYNAMIC=k=>/ questions$|^\{name\} |^(Camp I|Camp II|the summit|summit|extra \w+|easy|medium|hard|expert)$/.test(k)||k==="{name} ";
const missing=[...used].filter(k=>!(k in D)&&k!=="{name} ");
const unused=Object.keys(D).filter(k=>!used.has(k)&&!DYNAMIC(k));
console.log(`${lang}: ${Object.keys(D).length} entries, ${used.size} phrases in the code`);
console.log(`missing (${missing.length}):`);for(const k of missing)console.log("  "+JSON.stringify(k));
console.log(`not used by the code (${unused.length}, often content: map texts, badges, peaks, places):`);for(const k of unused.slice(0,400))console.log("  "+JSON.stringify(k));
