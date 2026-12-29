'use strict';
// The map: sources, the layer stack, tapping, searching.
const FT=['-apple-system,system-ui,Segoe UI,sans-serif'],FI=['Georgia,serif'];
const halo={'text-halo-color':'#fffffff0','text-halo-width':1.4};
function colours(){ // neighbours never share a colour
 const pal=['#f2d7a0','#c5dcb0','#f0b9a8','#bcd3e6','#dcc6e0','#efe6a4','#b9dcd6'],got={};
 for(const c of [...C].sort((a,b)=>b.nb.length-a.nb.length)){const used=new Set(c.nb.map(n=>got[n]));got[c.id]=pal.map((p,i)=>pal[(i+c.id.charCodeAt(0)+c.id.charCodeAt(1))%7]).find(p=>!used.has(p))||pal[0]}
 return['match',['get','id'],...Object.entries(got).flat(),'#ddd'];
}
const ramp=['#fbf1d0','#f6cf9a','#ee9f78','#d96a6b','#a93d6c','#5f2260'];
function classes(k){const v=ranked(k).map(c=>c.s[k][0]).reverse(),cut=[];for(let i=1;i<6;i++){const q=v[Math.floor(v.length*i/6)];if(q!==cut.at(-1)&&q!==v[0])cut.push(q)}
 const cols=cut.length===5?ramp:ramp.slice(0,cut.length+1);return{v,cut,cols,col:x=>cols[cut.filter(q=>x>=q).length]}}
function gridLines(){const f=[];const L=(c,n)=>f.push({type:'Feature',properties:{n},geometry:{type:'LineString',coordinates:c}});
 for(let x=-180;x<180;x+=15){const c=[];for(let y=-85;y<=85;y+=5)c.push([x,y]);L(c,x?Math.abs(x)+'°'+(x<0?'W':'E'):'0°')}
 for(let y=-75;y<=75;y+=15){const c=[];for(let x=-180;x<=180;x+=5)c.push([x,y]);L(c,y?Math.abs(y)+'°'+(y<0?'S':'N'):'Equator')}
 for(const[y,n]of[[23.436,'Tropic of Cancer'],[-23.436,'Tropic of Capricorn'],[66.564,'Arctic Circle'],[-66.564,'Antarctic Circle']]){const c=[];for(let x=-180;x<=180;x+=5)c.push([x,y]);L(c,n)}
 return{type:'FeatureCollection',features:f}}
const empty={type:'FeatureCollection',features:[]};

/* Area layers can be stacked in any order (top first). Lines and names always sit above them. */
const AREA={relief:['Relief',['relief']],topo:['Detailed topo (online)',['topo']],countries:['Countries',['countries']],time:['Time zones',['zones','zoneLine']],stat:['Statistics',['stat']]};
const LINES={borders:['Borders',['borders']],rivers:['Rivers and lakes',['rivers','lakes']],plates:['Tectonic plates',['plates']],grid:['Latitude and longitude',['grid','gridL']]};
const NAMES={names:['Country names',['names']],offsets:['Time zone offsets',['zl']],cities:['Cities',['cityD','cityL']],peaks:['Peaks and elevations',['peakL']],forms:['Landforms and seas',['formL']],riverN:['River names',['riverL']]};
const MINE={wp:['Waypoints',['wpD','wpL']],trk:['Tracks',['trkC','trk']]};
const show=Object.assign({borders:true,rivers:true,plates:false,grid:false,names:true,offsets:true,cities:true,peaks:false,forms:false,riverN:true,wp:true,trk:true},store.get('show',{}));
let stack=store.get('stack',null)||[{k:'stat',on:false,o:1},{k:'time',on:false,o:1},{k:'countries',on:false,o:1},{k:'relief',on:true,o:1}];
if(!framed&&!stack.some(l=>l.k==='topo'))stack.splice(-1,0,{k:'topo',on:false,o:1});
if(framed)stack=stack.filter(l=>l.k!=='topo');
const layerOf=k=>stack.find(l=>l.k===k);
const areaIds=k=>AREA[k]?AREA[k][1]:[k];
function preset(k){for(const l of stack)if(AREA[l.k])l.on=l.k===k;layerOf(k).o=1;paint()}
const isOn=k=>!!layerOf(k)?.on;

function initMap(borders){
 // relief tiles are stored in packs of 16 (zooms 0-2 share one)
 const packs={},pack=n=>packs[n]??=fetch('relief/'+n+'.json').then(r=>{if(!r.ok)throw Error('relief '+r.status);return r.json()}).catch(e=>{delete packs[n];throw e});
 maplibregl.addProtocol('relief',async p=>{const k=p.url.slice(9),[z,x,y]=k.split(/[/-]/).map(Number),t=(await pack(z<3?'base':[z,x>>2,y>>2].join('-')))[k];return{data:Uint8Array.from(atob(t),c=>c.charCodeAt(0)).buffer}});
 const src={relief:{type:'raster',tiles:['relief://{z}/{x}-{y}'],tileSize:512,maxzoom:4},
  borders:{type:'geojson',data:borders,tolerance:.3},zones:{type:'geojson',data:empty},plates:{type:'geojson',data:empty},rivers:{type:'geojson',data:empty},lakes:{type:'geojson',data:empty},grid:{type:'geojson',data:gridLines()},
  names:{type:'geojson',data:fc(C,c=>pt(...c.ll,{id:c.id,n:c.n,r:c.rank}))},cities:{type:'geojson',data:empty},peaks:{type:'geojson',data:empty},forms:{type:'geojson',data:empty},zl:{type:'geojson',data:empty},wp:{type:'geojson',data:empty},trk:{type:'geojson',data:empty},draw:{type:'geojson',data:empty},me:{type:'geojson',data:empty}};
 if(!framed)src.topo={type:'raster',tiles:['a','b','c'].map(s=>`https://${s}.tile.opentopomap.org/{z}/{x}/{y}.png`),tileSize:256,maxzoom:17};
 const line=(id,source,color,width,more={})=>({id,type:'line',source,layout:{'line-join':'round'},paint:{'line-color':color,'line-width':width,...more}});
 map=new maplibregl.Map({container:'map',attributionControl:false,center:store.get('c',[-60,35]),zoom:store.get('z',1.15),maxZoom:18,dragRotate:false,pitchWithRotate:false,fadeDuration:calm?0:200,
 style:{version:8,projection:{type:globe?'globe':'mercator'},sources:src,layers:[
  {id:'sea',type:'background',paint:{'background-color':'#a9cede'}},
  {id:'hit',type:'fill',source:'borders',paint:{'fill-color':'#000','fill-opacity':0.001}},
  {id:'relief',type:'raster',source:'relief',paint:{'raster-fade-duration':150}},
  ...(framed?[]:[{id:'topo',type:'raster',source:'topo',layout:{visibility:'none'}}]),
  {id:'countries',type:'fill',source:'borders',layout:{visibility:'none'},paint:{'fill-color':colours()}},
  {id:'zones',type:'fill',source:'zones',layout:{visibility:'none'},paint:{'fill-color':['get','c'],'fill-antialias':false}},
  line('zoneLine','zones','#ffffff',1),
  {id:'stat',type:'fill',source:'borders',layout:{visibility:'none'},paint:{'fill-color':'#ddd'}},
  {id:'lakes',type:'fill',source:'lakes',paint:{'fill-color':'#9cc6da'}}, // everything from here up stays above the stack
  line('rivers','rivers','#3f86a8',['interpolate',['linear'],['zoom'],1,.4,6,1.8]),
  line('borders','borders','#4a3b45',['interpolate',['linear'],['zoom'],1,.5,6,1.5],{'line-opacity':.75}),
  line('grid','grid','#23424f',.7,{'line-opacity':.45}),
  line('plates','plates',['match',['get','t'],'subduction','#8a0f3f','#e0245e'],['match',['get','t'],'subduction',3.4,2]),
  {id:'gridL',type:'symbol',source:'grid',layout:{'symbol-placement':'line','text-field':['get','n'],'text-font':FT,'text-size':11,'symbol-spacing':400},paint:{'text-color':'#23424f',...halo}},
  {id:'riverL',type:'symbol',source:'rivers',minzoom:4,layout:{'symbol-placement':'line','text-field':['get','n'],'text-font':FI,'text-size':12},paint:{'text-color':'#1d5f80',...halo}},
  {id:'formL',type:'symbol',source:'forms',filter:['<=',['get','z'],['+',['zoom'],1.5]],layout:{'text-field':['get','n'],'text-font':FI,'text-size':['interpolate',['linear'],['zoom'],1,11,6,15],'text-max-width':7,'text-letter-spacing':.06,'symbol-sort-key':['get','z']},paint:{'text-color':['match',['get','w'],1,'#154f70','#5a3a1c'],...halo}},
  {id:'peakL',type:'symbol',source:'peaks',filter:['<=',['get','z'],['+',['zoom'],1]],layout:{'text-field':['concat','▲\n',['get','n'],'\n',['get','e'],' m'],'text-font':FT,'text-size':11.5,'text-anchor':'top','text-offset':[0,-.6],'symbol-sort-key':['-',0,['get','e']]},paint:{'text-color':'#5b2413',...halo}},
  {id:'cityD',type:'circle',source:'cities',filter:['<=',['get','z'],['+',['zoom'],.6]],minzoom:2.6,paint:{'circle-radius':['case',['==',['get','k'],1],3.6,2.6],'circle-color':['case',['==',['get','k'],1],'#b3124f','#fff'],'circle-stroke-color':'#1d2b31','circle-stroke-width':1}},
  {id:'names',type:'symbol',source:'names',filter:['<=',['get','r'],['+',['*',['zoom'],1.25],1]],layout:{'text-field':['get','n'],'text-font':FT,'text-size':['interpolate',['linear'],['zoom'],1,['-',14,['get','r']],5,['-',21,['get','r']]],'text-max-width':7,'text-variable-anchor':['center','top','bottom'],'text-radial-offset':.75,'symbol-sort-key':['get','r']},paint:{'text-color':'#14242b',...halo}},
  {id:'cityL',type:'symbol',source:'cities',filter:['<=',['get','z'],['+',['zoom'],.6]],minzoom:2.6,layout:{'text-field':['get','n'],'text-font':FT,'text-size':12.5,'text-variable-anchor':['left','right','top','bottom'],'text-radial-offset':.55,'symbol-sort-key':['-',0,['get','p']]},paint:{'text-color':'#1d2b31',...halo}},
  {id:'zl',type:'symbol',source:'zl',layout:{visibility:'none','text-field':['get','n'],'text-font':FT,'text-size':14},paint:{'text-color':'#7a0f3a',...halo}},
  line('trkC','trk','#ffffff',6,{'line-opacity':.85}),line('trk','trk',['get','c'],3.2),
  line('drawL','draw','#b3124f',3,{'line-dasharray':[2,1]}),
  {id:'drawP',type:'circle',source:'draw',filter:['==',['geometry-type'],'Point'],paint:{'circle-radius':4.5,'circle-color':'#fff','circle-stroke-color':'#b3124f','circle-stroke-width':2.5}},
  {id:'wpD',type:'circle',source:'wp',paint:{'circle-radius':8,'circle-color':['get','c'],'circle-stroke-color':'#fff','circle-stroke-width':2.5}},
  {id:'wpL',type:'symbol',source:'wp',layout:{'text-field':['get','n'],'text-font':FT,'text-size':13.5,'text-anchor':'left','text-offset':[.95,0],'text-optional':true},paint:{'text-color':'#14242b',...halo}},
  {id:'meA',type:'fill',source:'me',filter:['==',['geometry-type'],'Polygon'],paint:{'fill-color':'#1673d1','fill-opacity':.16}},
  {id:'meD',type:'circle',source:'me',filter:['==',['geometry-type'],'Point'],paint:{'circle-radius':8,'circle-color':'#1673d1','circle-stroke-color':'#fff','circle-stroke-width':3}}
 ]}});
 map.touchZoomRotate.disableRotation();
 map.addControl(new maplibregl.ScaleControl({maxWidth:90}),'bottom-left');
 map.on('moveend',()=>{store.set('c',map.getCenter().toArray());store.set('z',map.getZoom())});
 map.on('click',e=>fieldTap(e)||tap(e));
 holdToMark();
 map.on('error',e=>console.warn(e.error?.message||e));
 addMapProtocol();self.atlasMap=map;
}
const vis=(id,v)=>map.getLayer(id)&&map.setLayoutProperty(id,'visibility',v?'visible':'none');
const opac={raster:['raster-opacity'],fill:['fill-opacity'],line:['line-opacity'],circle:['circle-opacity','circle-stroke-opacity']};
const shown={};
async function fill(src,name,make){if(shown[src])return;shown[src]=1;try{map.getSource(src).setData(make(await lazy(name)))}catch(e){shown[src]=0;console.warn(e)}}
function paint(){
 if(!map?.getLayer('sea'))return;
 store.set('stack',stack);store.set('show',show);store.set('stat',stat);
 // order: walk the stack from the bottom, placing each layer just under the lines
 // (imported maps above every drawn layer also cover the simplified lakes, rivers and borders)
 const firstOwn=stack.findIndex(l=>AREA[l.k]&&l.on);
 for(const l of [...stack].reverse()){const ids=areaIds(l.k).flatMap(id=>[id,id+'-l',id+'-p']),under=!AREA[l.k]&&(firstOwn<0||stack.indexOf(l)<firstOwn)?'grid':'lakes';ids.forEach(id=>{if(!map.getLayer(id))return;map.moveLayer(id,under);vis(id,l.on);
  const t=map.getLayer(id).type;for(const p of opac[t]||[])map.setPaintProperty(id,p,l.o)})}
 for(const[k,[,ids]]of Object.entries({...LINES,...NAMES,...MINE}))for(const id of ids)vis(id,show[k]);
 const topmost=stack.find(l=>AREA[l.k]&&l.on&&l.o>.5),topo=topmost?.k==='topo';
 vis('zl',show.offsets&&isOn('time'));
 vis('lakes',show.rivers&&!(topmost?.k==='relief'));
 if(topo)for(const id of['rivers','lakes','riverL','borders','names','cityD','cityL'])vis(id,false);
 let L='';
 if(isOn('stat')){const k=classes(stat),f=S[stat][1];map.setPaintProperty('stat','fill-color',['match',['get','id'],...ranked(stat).flatMap(c=>[c.id,k.col(c.s[stat][0])]),'#d5d9da']);
  L=`<b>${S[stat][0]}</b>`+k.cols.map((c,i)=>`<div><i style="background:${c}"></i>${i?f(k.cut[i-1])+' and up':'under '+f(k.cut[0])}</div>`).reverse().join('')+'<div><i style="background:#d5d9da"></i>No data</div>'}
 if(isOn('time'))L+=(L?'<hr>':'')+'Offsets in force now, daylight time included. Darker = half or quarter hour.';
 if(isOn('topo'))L+=(L?'<hr>':'')+'© OpenStreetMap contributors, SRTM · style © OpenTopoMap (CC-BY-SA)';
 if(show.plates)L+=(L?'<hr>':'')+'<div><i style="background:#8a0f3f"></i>Subduction</div><div><i style="background:#e0245e"></i>Other plate boundary</div>';
 $('legendIn').innerHTML=L;$('legend').hidden=!L;
 if(isOn('time'))fill('zones','zones',d=>{for(const f of d.features)f.properties.c=zoneCol(offset(f.properties.tzid));return d}),fill('zl','zonepoints',d=>fc(d,z=>pt(z[1],z[2],{n:utc(offset(z[0])).replace('UTC','')})));
 if(show.rivers||show.riverN)fill('rivers','rivers',d=>d),fill('lakes','lakes',d=>d);
 if(show.plates)fill('plates','plates',d=>d);
 if(show.cities)fill('cities','cities',d=>fc(d,(c,i)=>pt(c[3],c[4],{n:c[0],p:c[5],k:c[6],z:c[7],i})));
 if(show.peaks)fill('peaks','peaks',d=>fc(d,(p,i)=>pt(p[3],p[4],{n:p[0],e:p[5],z:p[6],i})));
 if(show.forms)fill('forms','landforms',d=>fc(d,(p,i)=>pt(p[3],p[4],{n:p[0],z:p[5],w:p[6],i})));
}
setInterval(()=>{if(shown.zones&&new Date().getMinutes()%15===0){shown.zones=shown.zl=0;delete later.zones;if(isOn('time'))paint()}},60000);

/* ---------- tapping the map ---------- */
function showCard(h){$('card').innerHTML=h+'<button class="x" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';$('card').hidden=false;$('card').querySelector('.x').onclick=()=>$('card').hidden=true}
const cityCard=c=>{const k=by[c[2]];showCard(`<div class="hd">${flag(c[2])}<div><h2>${esc(c[0])}</h2></div></div><p>${c[6]?'Capital, ':''}${esc(k?k.n:'')}${c[5]?' · about '+big(c[5])+' people (urban area)':''}</p><p>${c[8]?clock(c[8])+' · '+utc(offset(c[8]))+' · ':''}${place([c[3],c[4]])}</p>${k?`<a class="go" href="#country-${c[2].toLowerCase()}">About ${esc(k.n)}</a>`:''}`)};
const peakCard=p=>showCard(`<h2>${esc(p[0])}</h2><p>${p[1]&&p[1]!==p[0]?esc(p[1])+' · ':''}${esc(p[2])}</p><p>${m(p[5])} · ${place([p[3],p[4]])}</p>`);
const kind={'Range/mtn':'Mountain range','Pen/cape':'Peninsula or cape','Geoarea':'Region'};
const formCard=p=>showCard(`<h2>${esc(p[0])}</h2><p>${p[1]&&p[1]!==p[0]?esc(p[1])+' · ':''}${esc(kind[p[2]]||p[2][0].toUpperCase()+p[2].slice(1))}</p>`);
function countryCard(c,ll){const t=times(c);showCard(`<div class="hd">${flag(c.id)}<div><h2>${esc(c.n)}</h2></div></div><p>${[c.cap.join(', '),c.s.pop&&big(c.s.pop[0])+' people',c.s.area&&km2(c.s.area[0])].filter(Boolean).map(esc).join(' · ')}</p><p>${t.length===1?clock(t[0][1])+' · '+utc(t[0][0])+' · ':t.length>1?t.length+' time offsets · ':''}${place(ll||c.ll)}</p><a class="go" href="#country-${c.id.toLowerCase()}">Open country page</a>`)}
async function tap(e){
 $('hits').hidden=true;$('q').blur();const p=e.point,box=[[p.x-12,p.y-12],[p.x+12,p.y+12]],q=(ls,a=box)=>map.queryRenderedFeatures(a,{layers:ls.filter(l=>map.getLayer(l)&&map.getLayoutProperty(l,'visibility')!=='none')})[0],ll=e.lngLat.wrap().toArray();let f;
 if(f=q(['wpD','wpL','trk']))return itemCard(items.get(f.properties.id));
 if(stack.find(l=>l.on&&l.o>.4)?.k==='time'&&(f=q(['zones'],p))){const z=f.properties.tzid,o=offset(z),c=by[q(['hit'],p)?.properties.id];return showCard(`<h2>${utc(o)}</h2><p>${clock(z)} · same clock as ${esc(z.split('/').pop().replace(/_/g,' '))}</p><p>${c?esc(c.n)+' · ':''}${place(ll)}</p>${c?`<a class="go" href="#country-${c.id.toLowerCase()}">About ${esc(c.n)}</a>`:''}`)}
 if(f=q(['peakL']))return peakCard((await lazy('peaks'))[f.properties.i]);
 if(f=q(['cityD','cityL']))return cityCard((await lazy('cities'))[f.properties.i]);
 if(f=q(['plates']))return showCard(`<h2>${esc(f.properties.a)} – ${esc(f.properties.b)}</h2><p>${f.properties.t?'Subduction boundary':'Plate boundary'} between the two plates</p><p>${place(ll)}</p>`);
 if(f=q(['names']))return countryCard(by[f.properties.id],ll);
 if(f=q(['formL']))return formCard((await lazy('landforms'))[f.properties.i]);
 f=q(['hit'],p);const c=f&&by[f.properties.id];
 if(c)return countryCard(c,ll);
 showCard(`<h2>${f?esc(f.properties.n):'Open water'}</h2><p>${place(ll)}</p><button class="go alt" data-mark="${ll}">Add a waypoint here</button>`);
}
const fly=(ll,z)=>{location.hash='map';map.flyTo({center:ll,zoom:z,duration:calm?0:1400})};
const zoomFor=c=>{const a=c.s.area?.[0]||1e4;return Math.max(1.8,Math.min(7,9.6-Math.log10(a)*1.13))};

/* ---------- search ---------- */
async function search(){
 const t=norm($('q').value.trim()),h=$('hits');if(!t){h.hidden=true;return}
 const[ci,pe,fo]=await Promise.all(['cities','peaks','landforms'].map(n=>lazy(n).catch(()=>[])));
 if(!idx.length){C.forEach(c=>idx.push([norm([c.n,c.fr,c.o].join('|')),c.n,'Country or territory',c.id,()=>{fly(c.ll,zoomFor(c));countryCard(c)},0]));
  ci.forEach(c=>idx.push([norm(c[0]+'|'+c[1]),c[0],(c[6]?'Capital':'City')+(by[c[2]]?', '+by[c[2]].n:''),c[2],()=>{fly([c[3],c[4]],7);cityCard(c)},c[6]?1:2]));
  fo.forEach(p=>idx.push([norm(p[0]+'|'+p[1]),p[0],kind[p[2]]||p[2],'',()=>{show.forms=true;paint();fly([p[3],p[4]],Math.min(7,p[5]+1));formCard(p)},1.5]));
  pe.forEach(p=>idx.push([norm(p[0]+'|'+p[1]),p[0],m(p[5]),'',()=>{show.peaks=true;paint();fly([p[3],p[4]],7);peakCard(p)},1.6]))}
 if(norm($('q').value.trim())!==t)return;
 const r=[];for(const w of live())if(norm(w.name+' '+(w.note||'')).includes(t))r.push([-1,['',w.name,w.kind==='wp'?'Waypoint':'Track','',()=>goItem(w)]]);const xy=parseLL($('q').value);if(xy)r.push([-2,['',fmtLL(xy),'Go to these coordinates','',()=>{fly(xy,12);pointCard(xy)}]]);
 for(const x of idx){const i=x[0].indexOf(t);if(i<0)continue;const st=i===0||x[0][i-1]==='|'?0:x[0][i-1]===' '?4:9;r.push([st+x[5],x])}
 r.sort((a,b)=>a[0]-b[0]);h.innerHTML=r.slice(0,25).map(([,x],i)=>`<button class="row" data-i="${i}">${x[3]?flag(x[3]):'<i class="fl none"></i>'}<span><b>${esc(x[1])}</b><small>${esc(x[2])}</small></span></button>`).join('')||'<p style="padding:0 14px">Nothing found</p>';
 h.hidden=false;h.scrollTop=0;h.querySelectorAll('button').forEach(b=>b.onclick=()=>{h.hidden=true;$('q').value='';$('q').blur();r[b.dataset.i][1][4]()});
}

