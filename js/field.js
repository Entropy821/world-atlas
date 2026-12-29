'use strict';
// Waypoints, tracks, GPS, measuring, and moving them in and out as GPX.

/* ---------- storage on this device ---------- */
let dbp;const idb=()=>dbp??=new Promise((ok,no)=>{const r=indexedDB.open('atlas',1);r.onupgradeneeded=()=>['items','maps','tiles','photos'].forEach(s=>r.result.createObjectStore(s));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function tx(s,mode,f){const d=await idb();return new Promise((ok,no)=>{const t=d.transaction(s,mode),r=f(t.objectStore(s));t.oncomplete=()=>ok(r?.result);t.onerror=t.onabort=()=>no(t.error)})}
const put=(s,k,v)=>tx(s,'readwrite',o=>o.put(v,k)),pull=(s,k)=>tx(s,'readonly',o=>o.get(k)),wipe=(s,k)=>tx(s,'readwrite',o=>o.delete(k)),pullAll=s=>tx(s,'readonly',o=>o.getAll());

/* ---------- items: {id,kind:'wp'|'trk',name,col,note,ll|pts,made,t,del} ---------- */
const items=new Map(),COL=['#b3124f','#1673d1','#2e7d32','#d9822b','#6b3fa0','#14242b'];
const live=()=>[...items.values()].filter(i=>!i.del).sort((a,b)=>b.made-a.made);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
let cloud=null,cloudBad=false; // the Claude preview can also keep a copy with the artifact
async function save(i,quiet){
 i.t=Date.now();items.set(i.id,i);drawItems();
 let ok=true;try{await put('items',i.id,i)}catch(e){ok=false;console.warn(e)}
 const c=await toCloud(i);if(!ok&&!c&&!quiet)toast('This couldn’t be stored. Export it as GPX before closing.');return ok||c;
}
async function toCloud(i){if(!cloud)return false;try{const j=JSON.stringify(i);if(j.length>400000)throw Error('too large');await cloud.doc('items/'+i.id).set({t:i.t,j});return true}catch(e){cloudBad=true;console.warn('cloud',e);return false}}
async function loadItems(){
 try{for(const i of await pullAll('items'))items.set(i.id,i)}catch(e){console.warn(e)}drawItems();
 const d=await self.claude?.use?.('db').catch(()=>null);if(!d)return;
 try{const s=await d.collection('items').get(),seen=new Map();s.docs.forEach(x=>{const v=x.data();try{const i=JSON.parse(v.j);seen.set(i.id,i.t);const m=items.get(i.id);if(!m||m.t<i.t){items.set(i.id,i);put('items',i.id,i).catch(()=>{})}}catch{}});
  cloud=d;if(!s.metadata?.fromCache)for(const i of items.values())if(!(seen.get(i.id)>=i.t))await toCloud(i);drawItems();if(location.hash==='#field')pageField()}catch(e){console.warn('cloud',e)}
}
function drawItems(){if(!map?.getSource('wp'))return;const L=live().filter(i=>!i.hide);
 map.getSource('wp').setData(fc(L.filter(i=>i.kind==='wp'),i=>pt(...i.ll,{id:i.id,n:i.name,c:i.col})));
 map.getSource('trk').setData(fc(L.filter(i=>i.kind==='trk'),i=>({type:'Feature',properties:{id:i.id,c:i.col},geometry:{type:'MultiLineString',coordinates:i.pts.map(s=>s.map(p=>[p[0],p[1]]))}})))}

/* ---------- coordinates ---------- */
let fmt=store.get('fmt','dd');const FMT={dd:'Decimal degrees',dms:'Degrees, minutes, seconds',utm:'UTM (WGS 84)'};
const R=6371008.8,rad=d=>d*Math.PI/180;
const dist=(a,b)=>{const u=Math.sin(rad(b[1]-a[1])/2),v=Math.sin(rad(b[0]-a[0])/2);return 2*R*Math.asin(Math.sqrt(u*u+Math.cos(rad(a[1]))*Math.cos(rad(b[1]))*v*v))};
const bearing=(a,b)=>{const d=rad(b[0]-a[0]),y=Math.sin(d)*Math.cos(rad(b[1])),x=Math.cos(rad(a[1]))*Math.sin(rad(b[1]))-Math.sin(rad(a[1]))*Math.cos(rad(b[1]))*Math.cos(d);return(Math.atan2(y,x)*180/Math.PI+360)%360};
const len=pts=>pts.reduce((s,g)=>{for(let i=1;i<g.length;i++)s+=dist(g[i-1],g[i]);return s},0);
const kmm=v=>v<1000?nf(v)+' m':nf(v/1000,v<1e5?2:0)+' km';
const utmDef=(z,south)=>`+proj=utm +zone=${z}${south?' +south':''} +datum=WGS84 +units=m`;
function fmtLL([x,y],f=fmt){
 if(f==='utm'&&Math.abs(y)<=84){const z=Math.min(60,Math.floor((x+180)/6)+1),[e,n]=proj4('WGS84',utmDef(z,y<0),[x,y]);return`${z}${'CDEFGHJKLMNPQRSTUVWXX'[Math.floor((y+80)/8)]||'X'} ${Math.round(e)} E ${Math.round(n)} N`}
 if(f==='dms'){const q=(v,p,n)=>{let s=Math.round(Math.abs(v)*36000)/10,d=Math.floor(s/3600),m=Math.floor((s-d*3600)/60);return`${d}°${String(m).padStart(2,'0')}′${(s-d*3600-m*60).toFixed(1).padStart(4,'0')}″ ${v<0?n:p}`};return q(y,'N','S')+', '+q(x,'E','W')}
 return y.toFixed(5)+', '+x.toFixed(5)}
const place=ll=>fmtLL(ll);
function parseLL(s){ // "45.5, -73.6", "45°30′N 73°36′W" or "18T 611000 5040000"
 s=s.trim().toUpperCase().replace(/[−–]/g,'-').replace(/\bO\b|O$/g,'W');let m;
 if(m=s.match(/^(\d{1,2})\s*([C-HJ-NP-X])\s+(\d{5,7}(?:\.\d+)?)\s*(?:M?E)?[\s,]+(\d{1,8}(?:\.\d+)?)\s*(?:M?N)?$/)){if(+m[1]<1||+m[1]>60)return null;return proj4(utmDef(+m[1],m[2]<'N'),'WGS84',[+m[3],+m[4]])}
 if(m=s.match(/^(-?\d+(?:\.\d+)?)\s*°?\s*([NS])?[\s,;]+(-?\d+(?:\.\d+)?)\s*°?\s*([EW])?$/)){if(!m[1].includes('.')&&!m[3].includes('.')&&!s.includes(',')&&!m[2])return null;const y=+m[1]*(m[2]==='S'?-1:1),x=+m[3]*(m[4]==='W'?-1:1);return Math.abs(y)<=90&&Math.abs(x)<=180?[x,y]:null}
 const p=[...s.matchAll(/(\d+(?:\.\d+)?)\s*°\s*(?:(\d+(?:\.\d+)?)\s*[′'’]\s*)?(?:(\d+(?:\.\d+)?)\s*(?:″|"|”|''))?\s*([NSEW])/g)];
 if(p.length===2){const v=q=>(+q[1]+(+q[2]||0)/60+(+q[3]||0)/3600)*(/[SW]/.test(q[4])?-1:1),a=p.find(q=>/[NS]/.test(q[4])),b=p.find(q=>/[EW]/.test(q[4]));if(a&&b&&Math.abs(v(a))<=90&&Math.abs(v(b))<=180)return[v(b),v(a)]}
 return null}

/* ---------- cards and the edit form ---------- */
const from=ll=>me?`<p>${kmm(dist(me.ll,ll))} from you, bearing ${Math.round(bearing(me.ll,ll))}°</p>`:'';
const dateOf=t=>new Date(t).toLocaleString('en-CA',{dateStyle:'medium',timeStyle:'short'});
function trackLine(i){const el=[];i.pts.forEach(s=>s.forEach(p=>p[2]!=null&&el.push(p[2])));let up=0,down=0,b=el[0];for(const e of el)if(Math.abs(e-b)>=8){e>b?up+=e-b:down+=b-e;b=e}
 const ts=i.pts.flat().map(p=>p[3]).filter(Boolean),d=ts.length>1?ts.at(-1)-ts[0]:0;return[kmm(len(i.pts)),d>0&&(d>=36e5?Math.floor(d/36e5)+' h ':'')+Math.round(d%36e5/6e4)+' min',el.length>1&&`+${nf(up)} m, −${nf(down)} m`].filter(Boolean).join(', ')}
async function itemCard(i){if(!i)return;
 showCard(`<h2>${esc(i.name)}</h2>${i.kind==='wp'?`<p>${place(i.ll)}${i.ele!=null?', '+m(i.ele):''}</p>${from(i.ll)}`:`<p>${trackLine(i)}</p>`}<p>${dateOf(i.made)}</p>${i.note?`<p class="nt">${esc(i.note)}</p>`:''}<div id="ph"></div><button class="go" id="ed">Edit</button>`);
 $('ed').onclick=()=>edit(i);const b=i.photo&&await pull('photos',i.id).catch(()=>0);if(b&&$('ph')){const im=new Image;im.src=URL.createObjectURL(b);im.alt='Photo of '+i.name;$('ph').append(im)}}
async function pointCard(ll){
 showCard(`<h2 id="pN">Point</h2><p>${place(ll)}</p>${from(ll)}<button class="go" data-mark="${ll}">Add a waypoint</button><button class="go alt" id="pS">Statistics map</button>`);
 let c=null;$('pS').onclick=()=>openStat(c,'dens');
 map.getSource('draw').setData(fc([ll],p=>pt(...p,{})));const n=$('pN'),w=await whereIs(ll);c=w.c;if(document.contains(n))n.textContent=[w.r?.n,c?.n].filter((v,i,a)=>v&&a.indexOf(v)===i).join(', ')||'Open water'}
function goItem(i){location.hash='map';$('page').hidden=true;if(i.hide){i.hide=false;save(i)}if(i.kind==='wp')map.flyTo({center:i.ll,zoom:Math.max(map.getZoom(),11),duration:calm?0:1200});else{const b=new maplibregl.LngLatBounds();i.pts.flat().forEach(p=>b.extend([p[0],p[1]]));map.fitBounds(b,{padding:70,maxZoom:15,duration:calm?0:1200})}itemCard(i)}
function newWp(ll,ele){const n=live().filter(i=>i.kind==='wp').length+1;edit({id:uid(),kind:'wp',name:'Waypoint '+n,col:store.get('col',COL[0]),note:'',ll,ele:ele??null,made:Date.now()},true)}
function edit(i,fresh){
 const el=$('sheet');let col=i.col,photo,gone=false;
 el.innerHTML=`<i class="grip"></i><div class="shd"><h2>${fresh?'New':'Edit'} ${i.kind==='wp'?'waypoint':'track'}</h2><button class="lk" id="eX">Cancel</button></div>
 <label class="fd">Name<input class="f" id="eN" maxlength="120"></label><div class="cols" role="group" aria-label="Colour">${COL.map((c,k)=>`<button style="background:${c}" data-c="${c}" aria-label="Colour ${k+1}" aria-pressed="${c===col}"></button>`).join('')}</div>
 ${i.kind==='wp'?`<label class="fd">Coordinates<input class="f" id="eC" autocapitalize="characters" autocorrect="off"></label><label class="fd">Elevation (m)<input class="f" id="eE" inputmode="decimal"></label>`:`<p>${trackLine(i)}</p>`}
 <label class="fd">Notes<textarea class="f" id="eT" rows="4"></textarea></label>${i.kind==='wp'?`<label class="fd">Photo${i.photo?' (replaces the saved one)':''}<input type="file" id="eP" accept="image/*"></label>`:''}
 <p id="eM" class="er" role="alert"></p><button class="go" id="eS">Save</button>${fresh?'':'<button class="go alt" id="eD">Delete</button>'}`;
 $('eN').value=i.name;$('eT').value=i.note||'';if(i.kind==='wp'){$('eC').value=fmtLL(i.ll);$('eE').value=i.ele??''}
 const was=$('eC')?.value;showSheet(()=>$('eS').click()); /* tapping the map keeps what was typed */ $('eX').onclick=()=>drop(el,hideSheet);
 el.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{col=b.dataset.c;el.querySelectorAll('[data-c]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
 $('eS').onclick=async()=>{
  if(i.kind==='wp'){if($('eC').value!==was){const ll=parseLL($('eC').value);if(!ll)return $('eM').textContent='Those coordinates couldn’t be read. Try 45.5, -73.6 or 18T 611000 5040000.';i.ll=ll}
   const e=$('eE').value.trim().replace(',','.');if(e&&isNaN(+e))return $('eM').textContent='Elevation must be a number in metres.';i.ele=e?+e:null;
   const f=$('eP').files[0];if(f)try{await put('photos',i.id,await shrink(f));i.photo=true}catch(e){return $('eM').textContent='The photo couldn’t be saved. Remove it and save again.'}}
  i.name=$('eN').value.trim()||i.name;i.note=$('eT').value.trim();i.col=col;store.set('col',col);await save(i);hideSheet();if(location.hash==='#field')pageField();else itemCard(i)};
 if($('eD'))$('eD').onclick=async()=>{if(!gone){gone=true;$('eD').textContent='Tap again to delete for good';return}await save({id:i.id,kind:i.kind,del:true,made:i.made,name:''});wipe('photos',i.id).catch(()=>{});hideSheet();if(location.hash==='#field')pageField()};
}
async function shrink(f){const u=URL.createObjectURL(f),im=new Image;im.src=u;await im.decode();const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=im.naturalWidth*k;c.height=im.naturalHeight*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);return new Promise(r=>c.toBlob(r,'image/jpeg',.85))}

/* ---------- placing and measuring ---------- */
let path=[];
function setMode(k){mode=k;$('cross').hidden=k!=='mark';hideSheet();closeSearch();document.body.classList.toggle('busymode',!!k);if(k!=='draw'){path=[];map.getSource('draw').setData(empty)}if(!k){$('card').hidden=true;panel=''}}
function startMark(){setMode('mark');showCard(`<h2>New waypoint</h2><p>Move the map so the spot is under the cross.</p><p id="mC"></p><button class="go" id="mS">Mark this spot</button>${gps?'<button class="go alt" id="mG">Mark my position</button>':''}`);
 const up=()=>{if($('mC'))$('mC').textContent=fmtLL(map.getCenter().wrap().toArray())};up();map.on('move',up);
 const end=()=>{map.off('move',up);setMode('')};$('card').querySelector('.x').onclick=end;$('mS').onclick=()=>{const c=map.getCenter().wrap().toArray();end();newWp(c)};
 if($('mG'))$('mG').onclick=()=>gps.getCurrentPosition(p=>{end();newWp([p.coords.longitude,p.coords.latitude],p.coords.altitude==null?null:Math.round(p.coords.altitude))},gpsErr,{enableHighAccuracy:true,timeout:20000})}
function startDraw(){setMode('draw');drawCard()}
function drawCard(){
 map.getSource('draw').setData({type:'FeatureCollection',features:[...path.map(p=>pt(...p,{})),...(path.length>1?[{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:path}}]:[])]});
 const n=path.length;showCard(`<h2>${n>1?kmm(len([path])):'Measure or draw'}</h2><p>${n>1?`Last leg ${kmm(dist(path[n-2],path[n-1]))}, bearing ${Math.round(bearing(path[n-2],path[n-1]))}°`:n?'Tap the next point.':'Tap the map to add points.'}</p><div class="two" style="grid-template-columns:1fr 1fr;margin-top:12px"><button class="go alt" id="dU"${n?'':' disabled'}>Undo</button><button class="go" id="dS"${n>1?'':' disabled'}>Save as track</button></div>`);
 $('card').querySelector('.x').onclick=()=>setMode('');$('dU').onclick=()=>{path.pop();drawCard()};
 $('dS').onclick=()=>{const p=path.map(q=>[...q,null,null]);setMode('');edit({id:uid(),kind:'trk',name:'Track '+(live().filter(i=>i.kind==='trk').length+1),col:COL[1],note:'',pts:[p],made:Date.now()},true)}}
function fieldTap(e){if(held){held=false;return true}if(mode==='draw'){path.push(e.lngLat.wrap().toArray());drawCard();return true}if(mode==='mark')map.easeTo({center:e.lngLat});return mode==='mark'||mode==='geo'}
let held=false; // the finger lifting after a long press must not count as a tap
function holdToMark(){let t,a;const c=map.getCanvasContainer(),stop=()=>clearTimeout(t);
 c.addEventListener('touchstart',e=>{stop();if(e.touches.length>1||mode||statMode)return;const b=c.getBoundingClientRect(),q=e.touches[0];a=[q.clientX,q.clientY];t=setTimeout(()=>{held=true;pointCard(map.unproject([a[0]-b.left,a[1]-b.top]).wrap().toArray())},550)},{passive:true});
 c.addEventListener('touchmove',e=>{const q=e.touches[0];if(!a||Math.hypot(q.clientX-a[0],q.clientY-a[1])>9)stop()},{passive:true});c.addEventListener('touchend',()=>{stop();if(held)setTimeout(()=>held=false,400)});c.addEventListener('touchcancel',stop);
 map.on('contextmenu',e=>{if(!mode&&!statMode&&!('ontouchstart'in self))pointCard(e.lngLat.wrap().toArray())})}

/* ---------- GPS ---------- */
const gps=!framed&&navigator.geolocation||null;let me=null,watch=null,follow=false,rec=null,lock=null;
const gpsErr=e=>showCard(`<h2>No position</h2><p>${e.code===1?'Allow location for this app in Settings, Privacy, Location Services.':'Your phone couldn’t get a position. Try again with a clear view of the sky.'}</p>`);
function ring([x,y],r){const c=[];for(let i=0;i<=40;i++){const a=i/40*2*Math.PI;c.push([x+Math.cos(a)*r/(111320*Math.cos(rad(y))),y+Math.sin(a)*r/110540])}return[c]}
function track(on){if(!gps)return;if(!on){if(watch!=null&&!rec){gps.clearWatch(watch);watch=null}return}if(watch!=null)return;
 watch=gps.watchPosition(p=>{const c=p.coords;me={ll:[c.longitude,c.latitude],acc:c.accuracy,alt:c.altitude};
  map.getSource('me').setData({type:'FeatureCollection',features:[{type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:ring(me.ll,me.acc)}},pt(...me.ll,{})]});
  if(follow)map.easeTo({center:me.ll,zoom:Math.max(map.getZoom(),13)});
  if(rec&&c.accuracy<=35){const s=rec.pts.at(-1),l=s.at(-1);if(!l||dist(l,me.ll)>=Math.max(5,c.accuracy/3)){s.push([...me.ll.map(v=>+v.toFixed(6)),c.altitude==null?null:Math.round(c.altitude*10)/10,p.timestamp]);save(rec,true)}}
  if($('recT'))$('recT').textContent=rec?trackLine(rec):''},e=>{if(e.code===1||!me){follow=false;gpsErr(e);if(!rec){gps.clearWatch(watch);watch=null}}},{enableHighAccuracy:true,maximumAge:2000,timeout:30000})}
async function awake(){try{lock=await navigator.wakeLock?.request('screen')}catch{}}
function recBar(){$('rec').hidden=!rec}
function startRec(){location.hash='map';rec={id:uid(),kind:'trk',name:'Track '+new Date().toLocaleDateString('en-CA'),col:COL[0],note:'',pts:[[]],made:Date.now()};$('card').hidden=true;follow=true;track(true);awake();recBar();toast('Keep the atlas open: iPhones stop web apps from recording once the screen locks.')}
async function stopRec(){const r=rec;rec=null;lock?.release?.();recBar();track(false);if(r.pts.flat().length>1){await save(r);edit(r)}else{items.delete(r.id);wipe('items',r.id).catch(()=>{});drawItems();toast('No track saved: the phone never got a good enough position.')}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&rec){awake();if(rec.pts.at(-1).length)rec.pts.push([])}}); // a gap starts a new segment instead of a false straight line

/* ---------- GPX ---------- */
const xe=s=>String(s).replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
function gpx(L){const w=i=>`<wpt lat="${i.ll[1]}" lon="${i.ll[0]}">${i.ele!=null?`<ele>${i.ele}</ele>`:''}<time>${new Date(i.made).toISOString()}</time><name>${xe(i.name)}</name>${i.note?`<desc>${xe(i.note)}</desc>`:''}</wpt>`;
 const t=i=>`<trk><name>${xe(i.name)}</name>${i.note?`<desc>${xe(i.note)}</desc>`:''}${i.pts.filter(s=>s.length).map(s=>`<trkseg>${s.map(p=>`<trkpt lat="${p[1]}" lon="${p[0]}">${p[2]!=null?`<ele>${p[2]}</ele>`:''}${p[3]?`<time>${new Date(p[3]).toISOString()}</time>`:''}</trkpt>`).join('')}</trkseg>`).join('')}</trk>`;
 return`<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="World atlas" xmlns="http://www.topografix.com/GPX/1/1">\n${L.filter(i=>i.kind==='wp').map(w).join('\n')}\n${L.filter(i=>i.kind==='trk').map(t).join('\n')}\n</gpx>`}
async function exportGpx(){const L=live();if(!L.length)return toast('Nothing to export yet.');const name='atlas-'+new Date().toLocaleDateString('en-CA')+'.gpx',data=gpx(L);
 if(framed){try{const d=await self.claude?.use?.('downloads');if(!d)throw 0;await d.save({filename:name,data})}catch(e){console.warn(e);toast('The file wasn’t saved. Try again, or open the atlas in a browser.')}return}
 const f=new File([data],name,{type:'application/gpx+xml'});if(navigator.canShare?.({files:[f]}))return navigator.share({files:[f]}).catch(()=>{});
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;a.click()}

/* ---------- the + menu and the Saved page ---------- */
const act=(id,ic,t,d)=>`<button class="act" id="${id}">${ico[ic]}<span><b>${t}</b><small>${d}</small></span></button>`;
function addMenu(){
 openSheet('Add',act('aW','pin','Waypoint','Mark a spot with a name, notes and a photo')+act('aD','line','Measure or draw','Tap points to get a distance, or save them as a track')+(gps?act('aR','rec',rec?'Stop recording':'Record a track',rec?'Save what was recorded so far':'Follow your GPS while the atlas is open'):'')+act('aI','imp','Import','GeoPDF, GeoTIFF, KMZ, KML, GPX, GeoJSON, or a photo of a map'));
 const go=f=>()=>{hideSheet();f()};$('aW').onclick=go(startMark);$('aD').onclick=go(startDraw);$('aI').onclick=go(pickFiles);if($('aR'))$('aR').onclick=go(()=>rec?stopRec():startRec())}
let tab='wp';
function pageField(){
 const L=live(),n={wp:L.filter(i=>i.kind==='wp'),trk:L.filter(i=>i.kind==='trk'),map:[...maps.values(),...areas.values()]};
 const none={wp:['No waypoints yet','Press and hold anywhere on the map, or use the + button.'],trk:['No tracks yet','Use the + button on the map to draw or record one, or import a GPX file.'],map:['No maps yet','Import a GeoPDF, GeoTIFF, KMZ, or a photo of any map. To keep the Basic map offline, choose it on the map and tap Save an area offline.']}[tab];
 $('page').innerHTML=`<header><h1>Saved</h1><button class="ib" id="fI" aria-label="Import">${ico.imp}</button><button class="ib" id="fX" aria-label="Export waypoints and tracks as GPX">${ico.out}</button></header>
 ${seg('fT',[['wp','Waypoints'],['trk','Tracks'],['map','Maps']],tab)}
 <div class="list">${n[tab].map(x=>tab==='map'&&x.kind==='area'?`<div class="row"><button class="nm" data-a="${x.id}"><b>${esc(x.name)}</b><small>Basic map offline, ${x.detail}, ${nf(x.size/1e6,1)} MB</small></button><button class="ib" data-ad="${x.id}" aria-label="Options for ${esc(x.name)}">${ico.more}</button></div>`:tab==='map'?`<div class="row"><button class="nm" data-z="${x.id}"><b>${esc(x.name)}</b><small>${esc(x.info)}, ${nf(x.size/1e6,1)} MB</small></button><button class="ib" data-m="${x.id}" aria-label="Options for ${esc(x.name)}">${ico.more}</button></div>`
  :`<div class="row${x.hide?' off':''}"><i class="dot" style="background:${x.col}"></i><button class="nm" data-i="${x.id}"><b>${esc(x.name)}</b><small>${x.hide?'Hidden. ':''}${x.kind==='wp'?place(x.ll):trackLine(x)}</small></button><button class="ib" data-o="${x.id}" aria-label="Options for ${esc(x.name)}">${ico.more}</button></div>`).join('')||`<div class="none"><b>${none[0]}</b><p>${none[1]}</p></div>`}</div>
 ${gps?'':'<p class="note">This preview has no GPS. Marking by hand, drawing and importing all work.</p>'}`;
 const q=(s,f)=>$('page').querySelectorAll(s).forEach(b=>b.onclick=()=>f(b.dataset));
 $('fI').onclick=pickFiles;$('fX').onclick=exportGpx;onSeg('fT',v=>{tab=v;pageField()});
 q('[data-i]',d=>goItem(items.get(d.i)));q('[data-z]',d=>{location.hash='map';$('page').hidden=true;zoomToMap(d.z)});
 q('[data-a]',d=>{const x=areas.get(d.a);location.hash='map';$('page').hidden=true;setBase('basic');map.fitBounds([[x.bounds[0],x.bounds[1]],[x.bounds[2],x.bounds[3]]],{duration:calm?0:1000})});
 q('[data-ad]',d=>{openSheet(esc(areas.get(d.ad).name),`<button class="act bad" id="oD"><b>Delete</b></button>`);sure('oD',async()=>{await dropArea(d.ad);hideSheet();pageField()})});
 q('[data-o]',d=>{const i=items.get(d.o);openSheet(esc(i.name),`<button class="act" id="oE"><b>Edit</b></button><button class="act" id="oH"><b>${i.hide?'Show on the map':'Hide from the map'}</b></button><button class="act bad" id="oD"><b>Delete</b></button>`);
  $('oE').onclick=()=>edit(i);$('oH').onclick=()=>{i.hide=!i.hide;save(i);hideSheet();pageField()};
  sure('oD',async()=>{await save({id:i.id,kind:i.kind,del:true,made:i.made,name:''});wipe('photos',i.id).catch(()=>{});hideSheet();pageField()})});
 q('[data-m]',d=>{const x=maps.get(d.m);openSheet(esc(x.name),`<p class="note" style="margin-top:0">${esc(x.info)}</p>${fade(d.m)}<button class="act" id="oZ"><b>Go to this map</b></button><button class="act bad" id="oD"><b>Delete</b></button>`);bindFade();
  $('oZ').onclick=()=>{hideSheet();location.hash='map';$('page').hidden=true;zoomToMap(d.m)};sure('oD',async()=>{await dropMap(d.m);hideSheet();pageField()})});
}
function sure(id,f){let n=0;$(id).onclick=()=>{if(n++)f();else $(id).innerHTML='<b>Tap again to delete for good</b>'}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-mark]');if(b)newWp(b.dataset.mark.split(',').map(Number))});
