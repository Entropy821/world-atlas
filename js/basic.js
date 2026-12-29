'use strict';
/* The Basic basemap: OpenStreetMap streets and places, drawn from OpenFreeMap vector tiles.
   Offline it uses, in order: areas you saved, tiles you already looked at, then a coarse world map that ships with the atlas.
   OpenFreeMap allows offline downloads of up to 3,000 tiles and 50 MB each, 4 at a time, started by the user. */
const areas=new Map(),LIMIT={tiles:3000,bytes:50e6,at:4};let basicGap=false;let gapCheck=()=>{};const missing=new Set(),SEEN='seen-basic';
const pack2=async b=>self.CompressionStream?new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('gzip'))).blob():new Blob([b]);
async function unpack(bl){const h=new Uint8Array(await bl.slice(0,2).arrayBuffer());return h[0]===31&&h[1]===139?new Response(bl.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():bl.arrayBuffer()}
let tilesAt;async function tileURL(k){ // the service puts a dated folder in its tile addresses, so ask for the current one
 if(!tilesAt){tilesAt=(async()=>{const r=await fetch('https://tiles.openfreemap.org/planet');if(!r.ok)throw Error('tiles '+r.status);return(await r.json()).tiles[0]})();tilesAt.catch(()=>tilesAt=null)}
 const[z,x,y]=k.split('/');return(await tilesAt).replace('{z}',z).replace('{x}',x).replace('{y}',y)}
let seenN=0;
async function basicTile(k,signal){
 const own=await pull('tiles','basic/'+k).catch(()=>null);if(own)return unpack(own);
 const u='https://basic.tiles/'+k,c=self.caches?await caches.open(SEEN).catch(()=>null):null,hit=c&&await c.match(u);if(hit)return unpack(await hit.blob());
 const r=await fetch(await tileURL(k),{signal});if(!r.ok)throw Error('tile '+r.status);const b=await r.arrayBuffer();
 if(c)pack2(b).then(async z=>{await c.put(u,new Response(z));if(++seenN%200===0){const ks=await c.keys();for(const q of ks.slice(0,Math.max(0,ks.length-2500)))await c.delete(q)}}).catch(()=>{});
 return b}
function basicSources(){
 maplibregl.addProtocol('basic',async(p,ab)=>{const k=p.url.slice(8);try{const data=await basicTile(k,ab.signal);if(missing.delete(k))gapCheck();return{data}}catch(e){if(!ab.signal.aborted){missing.add(k);gapCheck()}throw e}});
 return{basic:{type:'vector',tiles:['basic://{z}/{x}/{y}'],maxzoom:14},gRoads:{type:'geojson',data:empty},gLakes:{type:'geojson',data:empty}}}
const INK={land:'#f4f1ea',water:'#a8d3e6',wood:'#cfe3c3',grass:'#dcebcf',ice:'#ffffff',sand:'#f3e6c4',wet:'#d3e6dc',town:'#e9e4dc',build:'#d9d0c6',road:'#ffffff',edge:'#c9beb0',main:'#fbd98a',mainE:'#d5a24a',high:'#f2a978',highE:'#c9713b',path:'#a0703f',rail:'#8d8f94',text:'#22343b',water2:'#24607d'};
const basicIds=[],gapIds=['gLand','gLakes','gRoads'];
function basicLayers(){
 const w=(...a)=>['interpolate',['exponential',1.5],['zoom'],...a],nm=['coalesce',['get','name:latin'],['get','name']],en=['coalesce',['get','name:en'],['get','name:latin'],['get','name']],cls=(...c)=>['match',['get','class'],c,true,false];
 const L=(id,type,sl,o)=>{basicIds.push('b-'+id);return{id:'b-'+id,type,source:'basic','source-layer':sl,...o,layout:{visibility:'none',...o.layout}}};
 const road=(id,c,z,col,edge,wd)=>[L(id+'E','line','transportation',{minzoom:z+1,filter:cls(...c),layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':edge,'line-width':w(...wd.map((v,i)=>i%2?v*1.25+1:v))}}),L(id,'line','transportation',{minzoom:z,filter:cls(...c),layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':col,'line-width':w(...wd)}})];
 const R=[road('minor',['minor','service'],11.5,INK.road,INK.edge,[12,.6,14,2.5,18,16]),road('tert',['tertiary'],9.5,INK.road,INK.edge,[10,.7,14,4,18,20]),road('sec',['secondary'],8,INK.main,INK.mainE,[8,.6,14,5,18,22]),road('prim',['primary'],6.5,INK.main,INK.mainE,[7,.7,14,6,18,24]),road('high',['motorway','trunk'],4,INK.high,INK.highE,[4,.5,8,1.6,14,7,18,28])];
 const name=(id,z,f,size,o={},p={})=>L(id,'symbol','place',{minzoom:z,filter:f,layout:{'text-field':nm,'text-font':FT,'text-size':size,'text-max-width':8,'symbol-sort-key':['coalesce',['get','rank'],99],...o},paint:{'text-color':INK.text,'text-halo-color':'#ffffffee','text-halo-width':1.5,...p}});
 return[
  {id:'gLand',type:'fill',source:'borders',layout:{visibility:'none'},paint:{'fill-color':INK.land}},
  {id:'gLakes',type:'fill',source:'gLakes',layout:{visibility:'none'},paint:{'fill-color':INK.water}},
  {id:'gRoads',type:'line',source:'gRoads',minzoom:4,layout:{visibility:'none'},paint:{'line-color':['match',['get','k'],0,INK.highE,INK.mainE],'line-width':w(4,.4,10,['match',['get','k'],0,3,1.8])}},
  (basicIds.push('b-bg'),{id:'b-bg',type:'background',layout:{visibility:'none'},paint:{'background-color':INK.land}}),
  L('cover','fill','landcover',{paint:{'fill-color':['match',['get','class'],'wood',INK.wood,'ice',INK.ice,'sand',INK.sand,'wetland',INK.wet,INK.grass]}}),
  L('town','fill','landuse',{filter:cls('residential','commercial','industrial','retail','suburb','neighbourhood'),paint:{'fill-color':INK.town}}),
  L('park','fill','park',{paint:{'fill-color':'#b9dba6','fill-opacity':.45}}),
  L('water','fill','water',{paint:{'fill-color':INK.water}}),
  L('stream','line','waterway',{minzoom:7,paint:{'line-color':'#7fbdd8','line-width':w(8,.5,14,2,18,6)}}),
  L('build','fill','building',{minzoom:13.5,paint:{'fill-color':INK.build}}),
  L('path','line','transportation',{minzoom:12.5,filter:cls('path','track'),paint:{'line-color':INK.path,'line-width':w(13,.8,18,3),'line-dasharray':[2.5,1.5]}}),
  ...R.map(r=>r[0]),...R.map(r=>r[1]),
  L('rail','line','transportation',{minzoom:9,filter:cls('rail'),paint:{'line-color':INK.rail,'line-width':w(9,.6,16,2.2)}}),
  L('b4','line','boundary',{minzoom:3,filter:['all',['==',['get','admin_level'],4],['!=',['get','maritime'],1]],paint:{'line-color':'#8b7480','line-width':w(4,.6,10,1.6),'line-dasharray':[4,2]}}),
  L('b2','line','boundary',{filter:['all',['==',['get','admin_level'],2],['!=',['get','maritime'],1]],paint:{'line-color':'#5d4353','line-width':w(1,.6,8,2.2)}}),
  ...['Point','LineString'].map(t=>L('water'+t,'symbol','water_name',{filter:['==',['geometry-type'],t],layout:{'text-field':nm,'text-font':FI,'text-size':13,'text-max-width':7,'symbol-placement':t==='Point'?'point':'line'},paint:{'text-color':INK.water2,...halo}})),
  L('streamN','symbol','waterway',{minzoom:11,layout:{'text-field':nm,'text-font':FI,'text-size':12,'symbol-placement':'line'},paint:{'text-color':INK.water2,...halo}}),
  L('roadN','symbol','transportation_name',{minzoom:12.5,layout:{'text-field':nm,'text-font':FT,'text-size':12,'symbol-placement':'line'},paint:{'text-color':'#4b4038',...halo}}),
  L('roadR','symbol','transportation_name',{minzoom:8,filter:['all',['has','ref'],cls('motorway','trunk','primary')],layout:{'text-field':['get','ref'],'text-font':FT,'text-size':11,'symbol-spacing':400},paint:{'text-color':'#7a3f14',...halo}}),
  L('peak','symbol','mountain_peak',{minzoom:10,layout:{'text-field':['concat','▲\n',['coalesce',nm,''],['case',['has','ele'],['concat','\n',['to-string',['get','ele']],' m'],'']],'text-font':FT,'text-size':11.5,'text-anchor':'top','text-offset':[0,-.6]},paint:{'text-color':'#5b2413',...halo}}),
  L('parkN','symbol','park',{minzoom:9,filter:['has','rank'],layout:{'text-field':nm,'text-font':FT,'text-size':12,'text-max-width':8},paint:{'text-color':'#33691e',...halo}}),
  name('small',12,cls('suburb','neighbourhood','quarter','hamlet','isolated_dwelling'),12),
  name('village',9.5,cls('village'),w(10,11.5,15,15)),name('townN',7,cls('town'),w(7,11.5,14,17)),
  name('cityN',4,cls('city'),w(4,11.5,10,18),{},{'text-color':'#10242c'}),
  name('stateN',4,cls('state','province'),w(4,11,8,15),{'text-field':en},{'text-color':'#7b6070'}),
  name('countryN',1,cls('country'),w(1,11,6,20),{'text-field':en},{'text-color':'#3d2a36'})]}
function showBasic(on,gap){for(const id of basicIds)vis(id,on&&!(gap&&id==='b-bg'));for(const id of gapIds)vis(id,on&&gap)}
async function fillBasicGap(){fill('gLakes','lakes10',d=>d);if(shown.gRoads)return;shown.gRoads=1;try{const[t]=await Promise.all([lazy('roads'),js('lib/topojson-client.js')]);map.getSource('gRoads').setData(topojson.feature(t,Object.values(t.objects)[0]))}catch(e){shown.gRoads=0;console.warn(e)}}
const tileAt=(ll,z)=>{const n=2**z,[mx,my]=toM(ll);return[Math.max(0,Math.min(n-1,Math.floor((mx+HALF)/(2*HALF)*n))),Math.max(0,Math.min(n-1,Math.floor((HALF-my)/(2*HALF)*n)))]};
function basicWatch(){ // show the coarse map underneath only where real tiles are missing
 let t;gapCheck=()=>{clearTimeout(t);t=setTimeout(look,250)}; // not on 'idle': the map never goes idle after a failed tile
 const look=()=>{if(base!=='basic'||statMode)return;let gap=false;if(missing.size){const z=Math.min(14,map.getZoom()),b=map.getBounds();
   for(const k of missing){const[q,x,y]=k.split('/').map(Number);if(Math.abs(q-z)>1.01)continue;const a=tileAt([b.getWest(),b.getNorth()],q),c=tileAt([b.getEast(),b.getSouth()],q);if(x>=a[0]&&x<=c[0]&&y>=a[1]&&y<=c[1]){gap=true;break}}}
  if(gap!==basicGap){basicGap=gap;paint()}};
 map.on('moveend',gapCheck);
 addEventListener('online',()=>{if(!missing.size)return;missing.clear();tilesAt=null;basicGap=false;map.getSource('basic').setTiles(['basic://{z}/{x}/{y}']);paint()})}

/* ---------- saving an area ---------- */
async function loadAreas(){try{for(const x of await pullAll('maps'))if(x.kind==='area')areas.set(x.id,x)}catch(e){console.warn(e)}}
function cover(b,z1){const out=[];for(let z=0;z<=z1;z++){const a=tileAt([b[0],b[3]],z),c=tileAt([b[2],b[1]],z);for(let x=a[0];x<=c[0];x++)for(let y=a[1];y<=c[1];y++)out.push(z+'/'+x+'/'+y)}return out}
const count=(b,z1)=>{let n=0;for(let z=0;z<=z1;z++){const a=tileAt([b[0],b[3]],z),c=tileAt([b[2],b[1]],z);n+=(c[0]-a[0]+1)*(c[1]-a[1]+1)}return n};
const DETAIL=z=>z>=14?'streets, paths and buildings':z>=12?'most streets':z>=10?'main roads and towns':'highways and cities';
function plan(){const m=map.getBounds(),b=[m.getWest(),m.getSouth(),m.getEast(),m.getNorth()];if(b[2]-b[0]>60)return null;let z=14;while(z>6&&count(b,z)>LIMIT.tiles)z--;return count(b,z)>LIMIT.tiles?null:{b,z,n:count(b,z)}}
function startArea(){hideSheet();if(base!=='basic')setBase('basic');setMode('area');let busy=null;
 showCard('<h2>Save this area offline</h2><p>Move and zoom until the screen shows what you want to keep.</p><p id="aP" class="nt"></p><i class="pb" id="aB" hidden><u></u></i><button class="go" id="aS">Save this area</button>');
 const say=()=>{if(busy)return;const p=plan();$('aP').textContent=p?`${nf(dist([p.b[0],(p.b[1]+p.b[3])/2],[p.b[2],(p.b[1]+p.b[3])/2])/1000)} km wide, with ${DETAIL(p.z)}${p.z<14?'. Zoom in for more detail':''}.`:'This area is too big. Zoom in.';$('aS').disabled=!p};
 say();map.on('move',say);const end=()=>{busy?.abort();map.off('move',say);setMode('')};$('card').querySelector('.x').onclick=end;
 $('aS').onclick=async()=>{const p=plan();if(!p||busy)return;busy=new AbortController;$('aS').disabled=true;$('aB').hidden=false;navigator.storage?.persist?.();
  try{const x=await saveArea(p,busy.signal,(d,n,mb)=>{$('aP').textContent=`Saving ${nf(d)} of ${nf(n)} pieces, ${nf(mb,1)} MB. Close to cancel.`;$('aB').firstChild.style.width=d/n*100+'%'});end();toast(`${x.name} is saved, with ${x.detail}.`)}
  catch(e){const off=busy?.signal.aborted;busy=null;if(off)return toast('Cancelled. Nothing was saved.');console.warn(e);if($('aP')){$('aP').textContent=e?.name==='QuotaExceededError'?'There isn’t enough storage. Delete a saved map and try again.':'The download stopped. Check your connection and try again.';$('aS').disabled=false;$('aB').hidden=true}}}}
async function saveArea(p,signal,tell){
 const ks=cover(p.b,p.z),keep=new Set([...areas.values()].flatMap(a=>cover(a.bounds,a.z)));let size=0,done=0,full=0;const fresh=[];
 try{for(let z=0;z<=p.z;z++){ // zoom by zoom, so a download that hits the size limit still leaves complete levels
   const q=ks.filter(k=>k.startsWith(z+'/'));let stop=false;
   await Promise.all(Array.from({length:LIMIT.at},async()=>{for(let k;!stop&&(k=q.pop());){if(signal.aborted)throw Error('cancelled');
     if(!keep.has(k)){let b;for(let t=0;;t++)try{b=await basicTile(k,signal);break}catch(e){if(signal.aborted||t>1)throw e;await new Promise(r=>setTimeout(r,800*(t+1)))}
      const zb=await pack2(b);if(size+zb.size>LIMIT.bytes){stop=true;return}size+=zb.size;await put('tiles','basic/'+k,zb);fresh.push(k)}
     tell(++done,ks.length,size/1e6)}}));
   if(stop)break;full=z}
 }catch(e){for(const k of fresh)await wipe('tiles','basic/'+k).catch(()=>{});throw e}
 for(const k of fresh)if(+k.split('/')[0]>full)await wipe('tiles','basic/'+k);
 const mid=[(p.b[0]+p.b[2])/2,(p.b[1]+p.b[3])/2],ci=await lazy('cities').catch(()=>[]);let near=null,d=1/0;for(const c of ci){const q=dist(mid,[c[3],c[4]]);if(q<d){d=q;near=c}}
 const c=(await whereIs(mid)),x={id:'area-'+uid(),kind:'area',name:near&&d<6e4?'Around '+near[0]:[c.r?.n,c.c?.n].filter(Boolean).join(', ')||'Saved area',bounds:p.b,z:full,detail:DETAIL(full),size,made:Date.now()};
 await put('maps',x.id,x);areas.set(x.id,x);return x}
async function dropArea(id){const a=areas.get(id);areas.delete(id);const keep=new Set([...areas.values()].flatMap(q=>cover(q.bounds,q.z)));await wipe('maps',id);for(const k of cover(a.bounds,a.z))if(!keep.has(k))await wipe('tiles','basic/'+k)}
