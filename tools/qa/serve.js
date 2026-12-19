// A static server over the repository for the length of one script (no long-running server needed).
// require('./serve.js')(port) -> Promise<server>; call server.close() at the end.
const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../..'),T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.json':'application/json','.woff2':'font/woff2','.svg':'image/svg+xml'};
// CSSUSE=<file>: index.html gets tools/qa/css-probe.js, and the rules it reports as applied are gathered in <file>
// (redesign T22; read with tools/qa/css-usage.js)
const USE=process.env.CSSUSE;
function gather(q,r){let b='';q.on('data',c=>b+=c);q.on('end',()=>{try{const d=JSON.parse(b),o=fs.existsSync(USE)?JSON.parse(fs.readFileSync(USE,'utf8')):{all:{},used:[]};
  Object.assign(o.all,d.all);o.used=[...new Set([...o.used,...d.used])];o.wins=[...new Set([...(o.wins||[]),...(d.wins||[])])];o.seen=[...new Set([...(o.seen||[]),...(d.seen||[])])];fs.writeFileSync(USE,JSON.stringify(o));}catch(e){}r.end();});}
module.exports=(port=+(process.env.PORT||8123))=>new Promise((res,rej)=>{const s=http.createServer((q,r)=>{if(USE&&q.url==='/__cssuse')return gather(q,r);let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(!f.startsWith(ROOT)){r.writeHead(403);return r.end();}if(f.endsWith(path.sep))f+='index.html';
  fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}if(USE&&f.endsWith(path.sep+'index.html'))d=String(d).replace('</body>','<script src="tools/qa/css-probe.js"></script></body>');
  r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});r.end(d);});});
  s.on('error',rej);s.listen(port,'127.0.0.1',()=>res(s));});
