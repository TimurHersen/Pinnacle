/* Pinnacle's service worker: the game opens fast and works on a weak connection once it has been played.
   Pictures, fonts and sounds (versioned by ?art= / their file names) come from the cache first; the page, scripts
   and styles (versioned by ?code=) come from the network first, with the cached copy when there is no network.
   Nothing from other hosts (the database, sign-in, Google Fonts) is touched. Raise VERSION to drop old caches. */
const VERSION="pinnacle-2";
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(VERSION).then(c=>c.addAll(["./","index.html","manifest.webmanifest"]).catch(()=>{})));});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=="GET"||u.origin!==location.origin||u.search.includes("test"))return;
  const art=/\/assets\//.test(u.pathname);
  e.respondWith(art
    ?caches.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(VERSION).then(c=>c.put(r,cp));}return res;}))
    :fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(VERSION).then(c=>c.put(r,cp));}return res;}).catch(()=>caches.match(r).then(hit=>hit||caches.match("index.html"))));});
// (a "your partner joined" notification, tapped: back to the game's open window, or a new one)
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(cs=>{
  const c=cs.find(x=>x.url.startsWith(self.registration.scope));return c?c.focus():self.clients.openWindow("./");}));});
