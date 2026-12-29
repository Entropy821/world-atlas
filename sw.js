const V='atlas-1bd47181';
// Serves stored files first, so the atlas opens with no connection.
// An update keeps every file already on the phone that hasn't changed, so nothing has to be downloaded twice.
const hash=async r=>[...new Uint8Array(await crypto.subtle.digest('SHA-1',await r.arrayBuffer()))].map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,10);
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const list=await(await fetch('files.json',{cache:'no-store'})).json(),c=await caches.open(V),old=(await caches.keys()).filter(k=>k!==V&&k.startsWith('atlas-')),need=['./','files.json'];
 for(const[f,,h]of list.files){if(await c.match(f))continue;let kept=false;
  for(const k of old){const r=await(await caches.open(k)).match(f);if(r&&await hash(r.clone())===h){await c.put(f,r);kept=true;break}}
  if(!kept&&(!f.startsWith('relief/')||f==='relief/base.json'))need.push(f)}
 await c.addAll(need.map(f=>new Request(f,{cache:'reload'})));self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k!==V&&k.startsWith('atlas-'))await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 e.respondWith((async()=>{const hit=await caches.match(e.request,{ignoreSearch:true});if(hit)return hit;
  const r=await fetch(e.request);if(r.ok&&u.pathname.includes('/relief/')){(await caches.open(V)).put(e.request,r.clone())}return r})());
});
