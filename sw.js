const CACHE='forge-training-v1.17';const ASSETS=['./','./index.html','./workout-timing.js?v=1.17','./workout-timing.css?v=1.17','./manifest.webmanifest','./icon-192.png','./icon-512.png','./nutrition.js?v=1.16','./afcd-foods.js?v=1','./sushi-train-foods.js?v=2','./sushi-train-README.md','./meal-photo.js?v=1','./afcd-README.md','./nutrition.css?v=1.16','./barcode.js','./evolt.js?v=1.11','./review.js?v=1.11','./review.css?v=1.11'];self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('forge-training-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){let copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy)).catch(()=>{});}return r}).catch(()=>caches.match(e.request).then(r=>r||(e.request.mode==='navigate'?caches.match('./index.html'):Response.error()))))});

self.addEventListener('notificationclick',e=>{
  if(e.notification.tag!=='forge-meal-check')return;
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(clients=>{
    const client=clients.find(c=>c.url.startsWith(self.registration.scope));
    return client?client.focus():self.clients.openWindow(self.registration.scope);
  }));
});
