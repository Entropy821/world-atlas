'use strict';
// The map: sources, basemaps and layers, tapping, searching.
const FT=['Overpass,-apple-system,system-ui,sans-serif'],FI=['Georgia,serif'];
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

/* One basemap at a time. Everything else is a layer that draws on top of it. */
const BASE={basic:['Basic',['basic']],relief:['Relief',['relief']],sat:['Satellite',['satBase','sat']],topo:['Topographic',['topo'],1],air:['Québec air photos',['satBase','sat','air'],1],countries:['Political',['countries']],time:['Time zones',['zones','zoneLine','zl']]};
const STAT_IDS=['stat'],POLITICAL=['regL0','regL1','regL2','regN','disF','disE','disL','disSel','disP','disN'];
const BASES=Object.keys(BASE).filter(k=>!(framed&&BASE[k][2]));
const LAYERS={names:['Country names',['names'],'Aa'],borders:['Borders',['borders'],'#4a3b45'],cities:['Cities',['cityD','cityL'],'o#b3124f'],rivers:['Rivers and lakes',['rivers','lakes','riverL'],'#3f86a8'],peaks:['Peaks and elevations',['peakL'],'▲'],forms:['Landforms and seas',['formL'],'<em>Aa</em>'],plates:['Tectonic plates',['plates'],'#e0245e'],grid:['Latitude and longitude',['grid','gridL'],'#23424f'],wp:['My waypoints',['wpD','wpL'],'o#1673d1'],trk:['My tracks',['trkC','trk'],'#1673d1']};
const PRINTED=['names','borders','cities','rivers'],hasPrinted=k=>base==='topo'||base==='basic'; // these basemaps already show them
const old=store.get('stack',null),oldShow=store.get('show',{}); // settings from before basemaps existed
const show=Object.assign({names:true,borders:true,cities:true,rivers:true,peaks:!!oldShow.peaks,forms:!!oldShow.forms,plates:!!oldShow.plates,grid:!!oldShow.grid,wp:true,trk:true},store.get('layers',{}));
let base=store.get('base',null);if(!BASES.includes(base))base=old?.find(l=>l.on&&BASES.includes(l.k))?.k||'basic';
if(!store.get('basicFirst',0)){base='basic';store.set('base',base);store.set('basicFirst',1)}
const mapSt=store.get('maps',null)||Object.fromEntries((old||[]).filter(l=>String(l.k).startsWith('imp-')).map(l=>[l.k,{on:l.on,o:l.o}]));
// Québec's photo service answers with a blurry world map outside the province, so tiles that don't touch it are never requested.
const QC=[[[-66.7,48.02],[-66.95,47.9],[-67.36,47.85],[-67.61,48.0],[-68.11,48.0],[-68.11,47.93],[-68.38,47.93],[-68.38,47.59],[-68.5,47.48],[-69.05,47.29],[-69.05,47.43],[-69.24,47.46],[-70.01,46.71],[-70.07,46.44],[-70.25,46.25],[-70.3,45.91],[-70.7,45.55],[-70.69,45.43],[-70.9,45.26],[-71.0,45.34],[-71.13,45.26],[-71.33,45.29],[-71.52,45.01],[-74.71,45.0],[-73.56,45.43],[-73.16,46.01],[-72.11,46.55],[-70.52,47.03],[-69.47,47.97],[-68.24,48.63],[-66.18,49.21],[-65.52,49.27],[-64.57,49.1],[-64.22,48.87],[-64.21,48.81],[-64.51,48.84],[-64.25,48.69],[-64.35,48.42],[-64.63,48.36],[-64.76,48.23],[-65.26,48.02],[-65.93,48.19],[-66.08,48.1],[-66.45,48.12],[-66.7,48.02]],[[-64.61,60.31],[-64.85,60.25],[-64.62,60.14],[-64.89,60.04],[-64.66,59.92],[-64.79,59.82],[-64.82,59.54],[-64.71,59.47],[-64.39,59.51],[-64.52,59.36],[-64.52,59.23],[-64.32,59.02],[-64.77,59.05],[-64.85,58.95],[-64.29,58.87],[-64.19,58.77],[-63.73,58.86],[-63.5,58.77],[-64.03,58.67],[-64.06,58.55],[-63.88,58.56],[-63.85,58.46],[-64.4,58.12],[-64.05,57.79],[-63.6,57.72],[-63.76,57.55],[-63.76,57.23],[-63.9,56.89],[-64.12,56.71],[-63.93,56.48],[-64.14,56.39],[-64.12,56.29],[-63.91,56.23],[-64.0,56.1],[-63.58,56.03],[-63.7,55.86],[-63.36,55.56],[-63.15,55.51],[-63.11,55.34],[-63.51,55.17],[-63.49,54.92],[-63.75,54.61],[-64.34,54.73],[-65.68,54.74],[-65.88,54.91],[-66.16,54.97],[-66.77,55.33],[-66.65,54.8],[-66.72,54.75],[-67.3,55.06],[-67.43,55.06],[-67.15,54.62],[-67.29,54.52],[-67.58,54.57],[-67.61,54.45],[-67.51,54.24],[-67.76,54.03],[-67.47,53.8],[-67.46,53.6],[-67.16,53.54],[-66.94,53.36],[-67.07,52.75],[-66.9,52.69],[-66.69,52.73],[-66.62,52.93],[-66.43,53.01],[-66.3,52.9],[-66.43,52.66],[-66.41,52.18],[-66.35,52.15],[-66.28,52.3],[-65.88,52.05],[-65.59,52.07],[-65.47,52.2],[-65.14,52.15],[-64.63,51.83],[-64.7,51.72],[-64.6,51.6],[-64.29,51.73],[-64.27,52.08],[-64.13,52.19],[-64.18,52.82],[-63.97,52.9],[-63.91,53.08],[-63.72,53.11],[-63.55,52.96],[-63.55,52.77],[-63.42,52.67],[-63.9,52.59],[-64.07,52.47],[-63.77,52.3],[-63.66,52.06],[-63.76,52.01],[-57.1,52.0],[-57.1,51.44],[-57.46,51.47],[-58.02,51.32],[-58.51,51.3],[-59.17,50.78],[-60.08,50.25],[-60.81,50.25],[-61.72,50.1],[-61.92,50.23],[-62.72,50.3],[-63.24,50.24],[-65.27,50.32],[-66.5,50.21],[-66.94,49.99],[-67.37,49.35],[-68.28,49.2],[-68.22,49.15],[-68.29,49.11],[-68.54,49.06],[-68.93,48.83],[-69.67,48.2],[-71.02,48.46],[-69.87,48.17],[-69.77,48.1],[-69.99,47.74],[-70.71,47.14],[-71.27,46.8],[-72.2,46.56],[-72.98,46.21],[-73.48,45.74],[-73.71,45.71],[-74.04,45.5],[-74.32,45.53],[-74.0,45.43],[-73.97,45.35],[-74.34,45.21],[-74.48,45.32],[-74.4,45.57],[-74.58,45.63],[-74.86,45.64],[-75.9,45.42],[-76.41,45.5],[-76.67,45.64],[-76.82,45.88],[-76.94,45.8],[-77.1,45.83],[-77.37,46.06],[-77.68,46.19],[-78.46,46.31],[-78.9,46.49],[-79.36,47.02],[-79.56,47.48],[-79.52,50.92],[-79.35,50.76],[-79.52,50.97],[-79.52,51.54],[-79.3,51.62],[-79.01,51.43],[-78.9,51.2],[-78.86,51.38],[-78.73,51.5],[-78.98,51.77],[-78.45,52.26],[-78.74,52.66],[-78.72,52.86],[-78.9,53.04],[-79.1,53.66],[-79.04,53.82],[-78.94,53.84],[-79.08,53.93],[-79.01,54.02],[-79.24,54.1],[-79.14,54.16],[-79.36,54.26],[-79.71,54.67],[-78.48,55.01],[-77.78,55.29],[-76.76,56.0],[-76.6,56.2],[-76.53,56.5],[-76.57,57.18],[-76.89,57.76],[-77.16,58.02],[-78.52,58.68],[-78.43,58.9],[-77.76,59.38],[-77.86,59.48],[-77.73,59.58],[-77.73,59.68],[-77.35,59.58],[-77.49,59.68],[-77.33,59.8],[-77.37,59.93],[-77.29,60.02],[-77.59,60.09],[-77.45,60.15],[-77.68,60.43],[-77.5,60.54],[-77.79,60.64],[-77.6,60.83],[-78.18,60.82],[-77.73,61.21],[-77.74,61.44],[-77.51,61.56],[-78.02,61.83],[-78.15,62.21],[-78.07,62.36],[-77.37,62.57],[-75.82,62.32],[-75.68,62.25],[-75.79,62.18],[-75.34,62.31],[-74.63,62.12],[-74.65,62.21],[-73.71,62.47],[-72.67,62.11],[-72.63,62.03],[-72.77,61.84],[-72.36,61.89],[-72.04,61.68],[-72.25,61.6],[-71.87,61.69],[-71.64,61.62],[-71.62,61.57],[-71.85,61.44],[-71.65,61.41],[-71.74,61.34],[-71.42,61.16],[-70.54,61.04],[-70.28,61.07],[-69.99,60.86],[-69.71,60.91],[-69.62,61.05],[-69.5,61.04],[-69.4,60.85],[-69.64,60.69],[-69.76,60.44],[-69.63,60.22],[-69.67,60.08],[-70.65,60.03],[-69.73,59.92],[-69.58,59.68],[-69.69,59.49],[-69.68,59.34],[-69.34,59.3],[-69.45,59.18],[-69.41,59.09],[-69.53,58.87],[-69.68,58.83],[-69.78,58.96],[-70.15,58.76],[-69.79,58.69],[-69.17,58.9],[-68.7,58.9],[-68.41,58.78],[-68.23,58.48],[-68.36,58.16],[-69.04,57.9],[-68.41,58.05],[-68.18,58.4],[-68.02,58.49],[-67.89,58.3],[-68.06,58.14],[-67.76,58.4],[-67.68,57.99],[-67.57,58.21],[-66.72,58.49],[-66.36,58.79],[-66.09,58.66],[-66.0,58.43],[-65.92,58.57],[-66.04,58.82],[-65.85,58.85],[-65.92,58.91],[-65.84,58.98],[-65.38,59.06],[-65.61,59.11],[-65.7,59.21],[-65.61,59.21],[-65.51,59.35],[-65.41,59.31],[-65.48,59.47],[-65.04,59.39],[-65.41,59.54],[-65.49,59.65],[-65.43,59.78],[-65.29,59.82],[-65.05,59.75],[-65.18,59.87],[-64.93,60.25],[-64.82,60.33],[-64.61,60.31]],[[-61.8,49.09],[-62.22,49.08],[-63.04,49.22],[-63.57,49.4],[-63.88,49.66],[-64.49,49.89],[-64.13,49.94],[-62.86,49.71],[-61.82,49.28],[-61.7,49.14],[-61.8,49.09]],[[-61.91,47.28],[-61.77,47.26],[-62.01,47.23],[-61.92,47.43],[-61.4,47.64],[-61.91,47.28]],[[-71.03,46.87],[-71.09,46.9],[-70.83,47.0],[-71.03,46.87]],[[-73.57,45.47],[-73.96,45.44],[-73.52,45.7],[-73.57,45.47]],[[-73.7,45.59],[-73.86,45.57],[-73.57,45.69],[-73.7,45.59]]];
const inQC=([x,y])=>QC.some(g=>{let c=false;for(let i=0,j=g.length-1;i<g.length;j=i++){const[a,b]=g[i],[d,e]=g[j];if(b>y!==e>y&&x<(d-a)*(y-b)/(e-b)+a)c=!c;
 const k=.7,dx=(d-a)*k,dy=e-b,t=Math.max(0,Math.min(1,((x-a)*k*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));if(Math.hypot((x-a)*k-t*dx,y-b-t*dy)<.07)return true}return c}); // inside, or within about 8 km of the simplified shore
const tileInQC=(z,x,y)=>{const n=2**z;for(let i=0;i<=4;i++)for(let j=0;j<=4;j++)if(inQC([(x+i/4)/n*360-180,Math.atan(Math.sinh(Math.PI*(1-2*(y+j/4)/n)))*180/Math.PI]))return true;return false};
function setBase(k){base=k;paint()}

let bordersData;
function initMap(borders){bordersData=borders;
 // relief tiles are stored in packs of 16 (zooms 0-2 share one)
 const packs={},pack=n=>packs[n]??=fetch('relief/'+n+'.json').then(r=>{if(!r.ok)throw Error('relief '+r.status);return r.json()}).catch(e=>{delete packs[n];throw e});
 maplibregl.addProtocol('satb',async p=>({data:Uint8Array.from(atob((await lazy('satellite'))[p.url.slice(7)]),c=>c.charCodeAt(0)).buffer}));
 maplibregl.addProtocol('qcair',async(p,ab)=>{const[z,x,y]=p.url.slice(8).split('/').map(Number);if(!tileInQC(z,x,y))return{data:await emptyTile()};
  const r=await fetch(`https://servicesmatriciels.mern.gouv.qc.ca/erdas-iws/ogc/wmts/Inventaire_Ecoforestier?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=Inventaire_Ecoforestier&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=GoogleMapsCompatibleExt2:epsg:3857&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`,{signal:ab.signal});if(!r.ok)throw Error('photo '+r.status);return{data:await r.arrayBuffer()}});
 maplibregl.addProtocol('relief',async p=>{const k=p.url.slice(9),[z,x,y]=k.split(/[/-]/).map(Number),t=(await pack(z<3?'base':[z,x>>2,y>>2].join('-')))[k];return{data:Uint8Array.from(atob(t),c=>c.charCodeAt(0)).buffer}});
 const src={relief:{type:'raster',tiles:['relief://{z}/{x}-{y}'],tileSize:512,maxzoom:4},
  borders:{type:'geojson',data:borders,tolerance:.3},zones:{type:'geojson',data:empty},plates:{type:'geojson',data:empty},rivers:{type:'geojson',data:empty},lakes:{type:'geojson',data:empty},grid:{type:'geojson',data:gridLines()},
  names:{type:'geojson',data:fc(C,c=>pt(...c.ll,{id:c.id,n:c.n,r:c.rank}))},cities:{type:'geojson',data:empty},peaks:{type:'geojson',data:empty},forms:{type:'geojson',data:empty},zl:{type:'geojson',data:empty},wp:{type:'geojson',data:empty},trk:{type:'geojson',data:empty},draw:{type:'geojson',data:empty},me:{type:'geojson',data:empty}};
 src.satBase={type:'raster',tiles:['satb://{z}/{x}-{y}'],tileSize:512,maxzoom:2};
 Object.assign(src,basicSources(),{reg:{type:'geojson',data:empty},regN:{type:'geojson',data:empty},disF:{type:'geojson',data:empty},disL:{type:'geojson',data:empty},disP:{type:'geojson',data:empty}});
 if(!framed)src.sat={type:'raster',tiles:['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg'],tileSize:256,minzoom:3,maxzoom:15},src.air={type:'raster',tiles:['qcair://{z}/{x}/{y}'],tileSize:256,minzoom:10,maxzoom:20,bounds:[-79.8,44.9,-57,52.6]},src.topo={type:'raster',tiles:['a','b','c'].map(s=>`https://${s}.tile.opentopomap.org/{z}/{x}/{y}.png`),tileSize:256,maxzoom:17};
 const line=(id,source,color,width,more={})=>({id,type:'line',source,layout:{'line-join':'round'},paint:{'line-color':color,'line-width':width,...more}});
 map=new maplibregl.Map({container:'map',attributionControl:false,center:store.get('c',[-60,35]),zoom:store.get('z',1.15),maxZoom:18,dragRotate:false,pitchWithRotate:false,fadeDuration:calm?0:200,
 style:{version:8,projection:{type:globe?'globe':'mercator'},sources:src,layers:[
  {id:'sea',type:'background',paint:{'background-color':'#a9cede'}},
  {id:'hit',type:'fill',source:'borders',paint:{'fill-color':'#000','fill-opacity':0.001}},
  {id:'relief',type:'raster',source:'relief',paint:{'raster-fade-duration':150}},
  {id:'satBase',type:'raster',source:'satBase',layout:{visibility:'none'}},
  ...(framed?[]:['sat','air','topo'].map(id=>({id,type:'raster',source:id,layout:{visibility:'none'}}))),
  {id:'countries',type:'fill',source:'borders',layout:{visibility:'none'},paint:{'fill-color':colours()}},
  {id:'zones',type:'fill',source:'zones',layout:{visibility:'none'},paint:{'fill-color':['get','c'],'fill-antialias':false}},
  line('zoneLine','zones','#ffffff',1),
  ...basicLayers(),
  {id:'stat',type:'fill',source:'borders',layout:{visibility:'none'},paint:{'fill-color':'#ddd'}},
  {id:'lakes',type:'fill',source:'lakes',paint:{'fill-color':'#9cc6da'}}, // everything from here up stays above the basemap
  line('rivers','rivers','#3f86a8',['interpolate',['linear'],['zoom'],1,.4,6,1.8]),
  line('borders','borders','#4a3b45',['interpolate',['linear'],['zoom'],1,.5,6,1.5],{'line-opacity':.75}),
  line('grid','grid','#23424f',.7,{'line-opacity':.45}),
  ...[[0,3],[1,4.6],[2,6.2]].map(([g,z])=>({...line('regL'+g,'reg','#5d4a57',['interpolate',['linear'],['zoom'],3,.5,8,1.3],{'line-opacity':['interpolate',['linear'],['zoom'],z,0,z+.6,.7],'line-dasharray':[4,2]}),filter:['==',['get','g'],g],minzoom:z})),
  {id:'disF',type:'fill',source:'disF',paint:{'fill-pattern':'hatch'}},
  line('disE','disF','#b3124f',1.2),
  {...line('disSel','disF','#b3124f',3.5),filter:['==',['get','i'],-1]},
  line('disL','disL','#b3124f',2,{'line-dasharray':[2.5,1.8]}),
  line('plates','plates',['match',['get','t'],'subduction','#8a0f3f','#e0245e'],['match',['get','t'],'subduction',3.4,2]),
  {id:'gridL',type:'symbol',source:'grid',layout:{'symbol-placement':'line','text-field':['get','n'],'text-font':FT,'text-size':11,'symbol-spacing':400},paint:{'text-color':'#23424f',...halo}},
  {id:'riverL',type:'symbol',source:'rivers',minzoom:4,layout:{'symbol-placement':'line','text-field':['get','n'],'text-font':FI,'text-size':12},paint:{'text-color':'#1d5f80',...halo}},
  {id:'formL',type:'symbol',source:'forms',filter:['<=',['get','z'],['+',['zoom'],1.5]],layout:{'text-field':['get','n'],'text-font':FI,'text-size':['interpolate',['linear'],['zoom'],1,11,6,15],'text-max-width':7,'text-letter-spacing':.06,'symbol-sort-key':['get','z']},paint:{'text-color':['match',['get','w'],1,'#154f70','#5a3a1c'],...halo}},
  {id:'peakL',type:'symbol',source:'peaks',filter:['<=',['get','z'],['+',['zoom'],1]],layout:{'text-field':['concat','▲\n',['get','n'],'\n',['get','e'],' m'],'text-font':FT,'text-size':11.5,'text-anchor':'top','text-offset':[0,-.6],'symbol-sort-key':['-',0,['get','e']]},paint:{'text-color':'#5b2413',...halo}},
  {id:'regN',type:'symbol',source:'regN',filter:['>=',['zoom'],['match',['get','g'],0,3.4,1,5,6.6]],layout:{'text-field':['get','n'],'text-font':FT,'text-size':['interpolate',['linear'],['zoom'],3,10.5,8,14],'text-max-width':7,'symbol-sort-key':['-',0,['get','a']]},paint:{'text-color':'#5d4a57',...halo}},
  {id:'disP',type:'circle',source:'disP',minzoom:1.5,paint:{'circle-radius':['interpolate',['linear'],['zoom'],2,3.5,6,6],'circle-color':'#fff','circle-stroke-color':'#b3124f','circle-stroke-width':2}},
  {id:'disN',type:'symbol',source:'disP',minzoom:4,layout:{'text-field':['get','n'],'text-font':FT,'text-size':12.5,'text-max-width':9,'text-anchor':'top','text-offset':[0,.6]},paint:{'text-color':'#8d0d3e',...halo}},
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
 addHatch();map.touchZoomRotate.disableRotation();
 map.addControl(new maplibregl.ScaleControl({maxWidth:90}),'bottom-left');
 map.on('moveend',()=>{store.set('c',map.getCenter().toArray());store.set('z',map.getZoom())});
 map.on('click',e=>fieldTap(e)||closePanel()||(statMode?statTap(e):tap(e)));
 holdToMark();
 map.on('error',e=>console.warn(e.error?.message||e));
 addMapProtocol();basicWatch();self.atlasMap=map;
}
const vis=(id,v)=>map.getLayer(id)&&map.setLayoutProperty(id,'visibility',v?'visible':'none');
const shown={};
async function fill(src,name,make){if(shown[src])return;shown[src]=1;try{map.getSource(src).setData(make(await lazy(name)))}catch(e){shown[src]=0;console.warn(e)}}
const CREDIT={basic:'OpenFreeMap © OpenMapTiles, data from OpenStreetMap',countries:'Hatching, dots and dashed lines mark disputed places. Tap one for details.',sat:framed?'NASA Blue Marble':'EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2025), NASA Blue Marble',air:'Air photos 2002–2020 © Gouvernement du Québec (CC BY 4.0). Elsewhere: EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2025)',topo:'© OpenStreetMap contributors, SRTM. Style © OpenTopoMap (CC BY-SA)'};
function setMapOpacity(id){const o=mapSt[id].o;for(const i of[id,id+'-l',id+'-p']){const t=map.getLayer(i)?.type;for(const p of{raster:['raster-opacity'],fill:['fill-opacity'],line:['line-opacity'],circle:['circle-opacity','circle-stroke-opacity']}[t]||[])map.setPaintProperty(i,p,o)}}
function paint(){
 if(!map?.getLayer('sea'))return;
 store.set('base',base);store.set('layers',show);store.set('maps',mapSt);store.set('statK',stat);
 const topo=base==='topo',photo=base==='sat'||base==='air',gap=base==='basic'&&basicGap,st=statMode;
 const onBase=new Set(st?STAT_IDS:BASE[base][1]);for(const id of[...Object.values(BASE).flatMap(b=>b[1]),...STAT_IDS])if(id!=='basic')vis(id,onBase.has(id));
 showBasic(!st&&base==='basic',gap);
 for(const[k,[,ids]]of Object.entries(LAYERS))for(const id of ids)vis(id,st?k==='names'||k==='borders':PRINTED.includes(k)&&hasPrinted()?gap:show[k]);
 for(const id of POLITICAL)vis(id,!st&&base==='countries');
 vis('lakes',(st||show.rivers)&&!photo&&!hasPrinted()&&base!=='relief'||st);if(photo&&!st)vis('rivers',false);
 map.setPaintProperty('borders','line-color',photo&&!st?'#ffffff':'#4a3b45');
 for(const id of maps.keys()){for(const i of[id,id+'-l',id+'-p'])vis(i,mapSt[id].on&&!st);setMapOpacity(id)}
 if(st)paintStat();
 $('attr').textContent=st?'':CREDIT[base]||'';document.body.classList.toggle('credit',!st&&!!CREDIT[base]);
 if(base==='time')fill('zones','zones',d=>{for(const f of d.features)f.properties.c=zoneCol(offset(f.properties.tzid));return d}),fill('zl','zonepoints',d=>fc(d,z=>pt(z[1],z[2],{n:utc(offset(z[0])).replace('UTC','')})));
 if(base==='countries'){regions().then(r=>{if(shown.reg)return;shown.reg=1;map.getSource('reg').setData(r.lines)}).catch(e=>console.warn(e));fill('regN','regionnames',d=>fc(d,r=>pt(r[1],r[2],{n:r[0],g:r[3],a:r[4]})));
  fill('disF','disputeareas',d=>d);fill('disL','disputelines',d=>d);fill('disP','disputes',d=>fc(d,(x,i)=>pt(x[5],x[6],{n:x[0],i})))}
 if(gap)fillBasicGap();
 if(show.rivers||gap||st)fill('rivers','rivers',d=>d),fill('lakes','lakes',d=>d);
 if(show.plates)fill('plates','plates',d=>d);
 if(show.cities||gap)fill('cities','cities',d=>fc(d,(c,i)=>pt(c[3],c[4],{n:c[0],p:c[5],k:c[6],z:c[7],i})));
 if(show.peaks)fill('peaks','peaks',d=>fc(d,(p,i)=>pt(p[3],p[4],{n:p[0],e:p[5],z:p[6],i})));
 if(show.forms)fill('forms','landforms',d=>fc(d,(p,i)=>pt(p[3],p[4],{n:p[0],z:p[5],w:p[6],i})));
}
setInterval(()=>{if(shown.zones&&new Date().getMinutes()%15===0){shown.zones=shown.zl=0;delete later.zones;if(base==='time')paint()}},60000);

/* ---------- tapping the map ---------- */
const cityCard=c=>{const k=by[c[2]];showCard(`<div class="hd">${flag(c[2])}<div><h2>${esc(c[0])}</h2></div></div><p>${c[6]?'Capital, ':''}${esc(k?k.n:'')}${c[5]?', about '+big(c[5])+' people (urban area)':''}</p><p>${c[8]?clock(c[8])+', '+utc(offset(c[8]))+'</p><p>':''}${place([c[3],c[4]])}</p>${k?`<a class="go" href="#country-${c[2].toLowerCase()}">About ${esc(k.n)}</a>`:''}`)};
const peakCard=p=>showCard(`<h2>${esc(p[0])}</h2><p>${p[1]&&p[1]!==p[0]?esc(p[1])+', ':''}${esc(p[2])}</p><p>${m(p[5])}</p><p>${place([p[3],p[4]])}</p>`);
const kind={'Range/mtn':'Mountain range','Pen/cape':'Peninsula or cape','Geoarea':'Region'};
const formCard=p=>showCard(`<h2>${esc(p[0])}</h2><p>${p[1]&&p[1]!==p[0]?esc(p[1])+', ':''}${esc(kind[p[2]]||p[2][0].toUpperCase()+p[2].slice(1))}</p>`);
function countryCard(c){const t=times(c);showCard(`<div class="hd">${flag(c.id)}<div><h2>${esc(c.n)}</h2></div></div><p>${[c.cap.join(', '),c.s.pop&&big(c.s.pop[0])+' people',c.s.area&&km2(c.s.area[0])].filter(Boolean).map(esc).join(', ')}</p>${t.length?`<p>${t.length===1?clock(t[0][1])+', '+utc(t[0][0]):t.length+' time zones'}</p>`:''}<a class="go" href="#country-${c.id.toLowerCase()}">Open country page</a>`)}
const under=(p,ls,r=12)=>map.queryRenderedFeatures(r?[[p.x-r,p.y-r],[p.x+r,p.y+r]]:p,{layers:ls.filter(l=>map.getLayer(l)&&map.getLayoutProperty(l,'visibility')!=='none')})[0];
/* What one tap does depends on the basemap. Your own waypoints and tracks always open.
   Political: disputed places. The other basemaps have nothing yet: add an entry here to give one a behaviour. */
const TAP={
 async countries(p){const f=under(p,['disP','disN'])||under(p,['disF'],0)||under(p,['disL'],8);if(!f)return;const L=await lazy('disputes');let i=f.properties.i;
  if(i===undefined){const c=map.unproject(p);let d=1/0;L.forEach((x,k)=>{const q=dist([c.lng,c.lat],[x[5],x[6]]);if(q<d){d=q;i=k}});if(d>6e5)return} // a dashed line: show the nearest dispute
  disputeCard(L[i],i)}};
function tap(e){const f=under(e.point,['wpD','wpL','trk']);if(f)return itemCard(items.get(f.properties.id));TAP[base]?.(e.point)}
function disputeCard(x,i){map.setFilter('disSel',['==',['get','i'],i]);
 showCard(`<h2>${esc(x[0])}</h2><p>${esc(x[1])}</p><dl><div><dt>Held by</dt><dd>${esc(x[2])}</dd></div><div><dt>Claimed by</dt><dd>${esc(x[3])}</dd></div></dl><p class="nt">${esc(x[4])}</p><p class="fine">Written December 2026${x[7]?'. The dot marks the general area':''}.</p>`)}
function addHatch(){const c=canvas(16,16),g=c.getContext('2d');g.strokeStyle='#b3124fcc';g.lineWidth=2.2;g.beginPath();for(const o of[-16,0,16]){g.moveTo(o-2,18);g.lineTo(o+18,-2)}g.stroke();const d=g.getImageData(0,0,16,16);map.on('styleimagemissing',e=>{if(e.id==='hatch'&&!map.hasImage('hatch'))map.addImage('hatch',d,{pixelRatio:2})})}

/* ---------- regions: provinces, states and the like ---------- */
let regP;const regions=()=>regP??=(async()=>{const[t]=await Promise.all([lazy('regions'),js('lib/topojson-client.js')]),o=Object.values(t.objects)[0],q=[0,1,2].map(g=>({type:'Feature',properties:{g},geometry:topojson.mesh(t,{type:'GeometryCollection',geometries:o.geometries.filter(x=>x.properties.g===g)},(a,b)=>a!==b&&a.properties.c===b.properties.c)}));
 return{lines:{type:'FeatureCollection',features:q},shapes:topojson.feature(t,o).features}})().catch(e=>{regP=null;throw e});
const inRing=([x,y],r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,b]=r[i],[d,e]=r[j];if(b>y!==e>y&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
const within=(p,g)=>(g.type==='Polygon'?[g.coordinates]:g.coordinates).some(q=>inRing(p,q[0])&&!q.slice(1).some(h=>inRing(p,h)));
async function whereIs(ll){let c=null,r=null;const b=bordersData.features.find(x=>within(ll,x.geometry));if(b)c=by[b.properties.id]||{n:b.properties.n};
 try{r=(await regions()).shapes.find(x=>within(ll,x.geometry))?.properties}catch{}return{c,r}}
const fly=(ll,z)=>{location.hash='map';map.flyTo({center:ll,zoom:z,duration:calm?0:1400})};
const zoomFor=c=>{const a=c.s.area?.[0]||1e4;return Math.max(1.8,Math.min(7,9.6-Math.log10(a)*1.13))};

/* ---------- search ---------- */
let recent=store.get('recent',[]);
async function openSearch(){if(mode)return;hideSheet();$('card').hidden=true;panel='search';$('scrim').hidden=false;document.body.classList.add('searching');search()}
async function buildIndex(){
 const[ci,pe,fo,di]=await Promise.all(['cities','peaks','landforms','disputes'].map(n=>lazy(n).catch(()=>[])));if(idx.length)return;
 C.forEach(c=>idx.push([norm([c.n,c.fr,c.o].join('|')),c.n,'Country or territory',c.id,()=>{fly(c.ll,zoomFor(c));countryCard(c)},0]));
 ci.forEach(c=>idx.push([norm(c[0]+'|'+c[1]),c[0],(c[6]?'Capital':'City')+(by[c[2]]?', '+by[c[2]].n:''),c[2],()=>{fly([c[3],c[4]],7);cityCard(c)},c[6]?1:2]));
 fo.forEach(p=>idx.push([norm(p[0]+'|'+p[1]),p[0],kind[p[2]]||p[2][0].toUpperCase()+p[2].slice(1),'',()=>{show.forms=true;paint();fly([p[3],p[4]],Math.min(7,p[5]+1));formCard(p)},1.5]));
 di.forEach((x,i)=>idx.push([norm(x[0]),x[0],'Disputed place','',()=>{setBase('countries');fly([x[5],x[6]],5.5);disputeCard(x,i)},1.7]));
 pe.forEach(p=>idx.push([norm(p[0]+'|'+p[1]),p[0],m(p[5]),'',()=>{show.peaks=true;paint();fly([p[3],p[4]],7);peakCard(p)},1.6]))}
async function search(){
 const t=norm($('q').value.trim()),h=$('hits');$('qx').hidden=!t;await buildIndex();if(panel!=='search'||norm($('q').value.trim())!==t)return;
 const r=[];
 if(!t)for(const k of recent){const x=idx.find(x=>x[1]+'|'+x[2]===k);if(x)r.push([0,x])}
 else{for(const w of live())if(norm(w.name+' '+(w.note||'')).includes(t))r.push([-1,['',w.name,w.kind==='wp'?'My waypoint':'My track','',()=>goItem(w)]]);const xy=parseLL($('q').value);if(xy)r.push([-2,['',fmtLL(xy),'Go to these coordinates','',()=>{fly(xy,12);pointCard(xy)}]]);
  for(const x of idx){const i=x[0].indexOf(t);if(i<0)continue;const st=i===0||x[0][i-1]==='|'?0:x[0][i-1]===' '?4:9;r.push([st+x[5],x])}r.sort((a,b)=>a[0]-b[0])}
 h.innerHTML=(t||!r.length?'':'<h3>Recent</h3>')+(r.slice(0,25).map(([,x],i)=>`<button class="row" data-i="${i}">${x[3]?flag(x[3]):`<i class="ri">${ico.pin}</i>`}<span><b>${esc(x[1])}</b><small>${esc(x[2])}</small></span></button>`).join('')||`<p>${t?'Nothing found. Try another spelling, in English or French.':'Search countries, cities, peaks, landforms and your waypoints, or type coordinates like 46.05, -73.71.'}</p>`);
 h.hidden=false;h.scrollTop=0;h.querySelectorAll('button').forEach(b=>b.onclick=()=>{const x=r[b.dataset.i][1];$('q').value='';$('qx').hidden=true;closeSearch();if(x[0]){const k=x[1]+'|'+x[2];recent=[k,...recent.filter(v=>v!==k)].slice(0,8);store.set('recent',recent)}x[4]()});
}
