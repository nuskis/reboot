// Cache only public app-shell assets, never private data or API responses.
const CACHE='reboot-shell-0.14.4';
const FILES=['./','./index.html','./style.css?v=0.14.4',...['app','catalog','care-planning','core','economy','economy-planning','economy-dashboard','economy-ui','food','food-ui','home-catalog','home-planning','goal-maintenance','goals-ui','goals','navigation','planner','planning-cache','routines','sync-compare','sync-config','sync-merge','sync-ui','sync-storage','sync'].map(n=>'./'+n+'.js?v=0.14.4')];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('reboot-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url),scope=new URL(self.registration.scope);
 if(e.request.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 const relative='./'+u.pathname.slice(scope.pathname.length)+u.search;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match('./index.html'))));return;}
 if(FILES.includes(relative))e.respondWith(caches.open(CACHE).then(async c=>(await c.match(relative))??fetch(e.request)));
});

