const V='atlas-33dc2114';
// Serves stored files first, so the atlas opens with no connection.
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const list=await(await fetch('files.json',{cache:'no-store'})).json(),c=await caches.open(list.v);
 await c.addAll(['./',...list.files.map(f=>f[0]).filter(f=>!f.startsWith('relief/')||f==='relief/base.json')].map(f=>new Request(f,{cache:'reload'})));self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==V&&k.startsWith('atlas-'))await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith((async()=>{const hit=await caches.match(e.request,{ignoreSearch:true});if(hit)return hit;
  const r=await fetch(e.request);if(r.ok&&u.pathname.includes('/relief/')){(await caches.open(V)).put(e.request,r.clone())}return r})());
});
