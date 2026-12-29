'use strict';
/* ---------- pages ---------- */
const countryHead=v=>`<header><h1>Countries</h1></header><div class="seg" role="group"><a href="#countries" aria-pressed="${v==='list'}">List</a><a href="#rankings" aria-pressed="${v==='rank'}">Rankings</a><a href="#statmap">Map</a></div>`;
function listRows(){
 const f=norm(filter),L=C.filter(c=>(region==='All'||(region==='Saved'?stars.has(c.id):c.re===region))&&(!f||norm([c.n,c.fr,c.o,c.cap.join(' '),c.id,c.a3].join('|')).includes(f)));
 if(sortBy!=='name')L.sort((a,b)=>(b.s[sortBy]?.[0]??-1)-(a.s[sortBy]?.[0]??-1));
 $('list').innerHTML=L.map(c=>`<a class="row" href="#country-${c.id.toLowerCase()}">${flag(c.id)}<span><b>${esc(c.n)}</b><small>${esc(c.cap.join(', ')||c.st)}</small></span><em>${sortBy==='name'?'':c.s[sortBy]?S[sortBy][1](c.s[sortBy][0]):'no data'}</em></a>`).join('')||`<div class="none"><b>${region==='Saved'?'No saved countries':'No match'}</b><p>${region==='Saved'?'Tap the star on a country page to keep it here.':'Try another spelling, or a capital or ISO code.'}</p></div>`;
 $('count').textContent=L.length+(L.length===1?' entry':' entries');
}
function pageCountries(){
 $('page').innerHTML=`${countryHead('list')}<div class="pad"><input class="f" id="cf" type="search" placeholder="Name, French name, capital or ISO code" aria-label="Filter countries" value="${esc(filter)}"></div><div class="chips">${['All','Saved','Africa','Americas','Asia','Europe','Oceania','Antarctica'].map(r=>`<button aria-pressed="${r===region}">${r}</button>`).join('')}</div><div style="display:flex;align-items:center;gap:12px;padding-bottom:8px"><span id="count" style="flex:1;color:var(--dim)"></span><select id="cs" style="width:auto" aria-label="Sort by"><option value="name">A to Z</option><option value="pop">Population</option><option value="area">Area</option><option value="high">Highest point</option></select></div><div class="list" id="list"></div>`;
 $('cs').value=sortBy;$('cs').onchange=e=>{sortBy=e.target.value;listRows()};$('cf').oninput=e=>{filter=e.target.value;listRows()};
 $('page').querySelectorAll('.chips button').forEach(b=>b.onclick=()=>{region=b.textContent;$('page').querySelectorAll('.chips button').forEach(x=>x.setAttribute('aria-pressed',x===b));listRows()});listRows();
}
function pageRankings(){
 const R=ranked(stat);if(rankRev)R.reverse();const v=R.map(c=>c.s[stat][0]),max=Math.max(...v.map(Math.abs))||1;
 $('page').innerHTML=`${countryHead('rank')}<div class="pad">${statSelect('rs',stat)}</div><div class="pair"><button class="go alt" id="rr">${rankRev?'Lowest first':'Highest first'}</button><button class="go" id="rm">Show on map</button></div><div class="list">${R.map((c,i)=>`<a class="rk" href="#country-${c.id.toLowerCase()}"><i>${i+1}</i>${flag(c.id)}<span><b>${esc(c.n)}</b><u style="width:${Math.max(.5,Math.abs(c.s[stat][0])/max*100)}%"></u></span><em>${S[stat][1](c.s[stat][0])}${typeof c.s[stat][1]==='number'&&c.s[stat][1]?`<small>${c.s[stat][1]}</small>`:''}</em></a>`).join('')}</div>`;
 $('rs').onchange=e=>{stat=e.target.value;store.set('statK',stat);pageRankings();$('page').scrollTop=0};$('rr').onclick=()=>{rankRev=!rankRev;pageRankings()};$('rm').onclick=()=>{openStat(null)};
}
async function pageCountry(c){
 const row=(a,b)=>b?`<div><dt>${a}</dt><dd>${b}</dd></div>`:'',star=()=>stars.has(c.id);
 const st=k=>{const s=c.s[k];if(!s)return'';const[r,n]=rankOf(c,k),x=typeof s[1]==='string'?esc(s[1])+', ':'',y=typeof s[1]==='number'&&s[1]?` (${s[1]})`:'';return row(S[k][0],x+S[k][1](s[0])+y+(k==='low'?'':`<br><small>${r} of ${n}</small>`))};
 const t=times(c);
 const top=k=>c.s[k]?`<div><b>${S[k][1](c.s[k][0])}</b><small>${S[k][0]}</small></div>`:'';
 $('page').innerHTML=`<header class="bar"><button class="back">${ico.back}Back</button><button class="ib star" aria-label="Save this country" aria-pressed="${star()}">${ico.star}</button></header><div class="hero">${flag(c.id,96)}<div><h1>${esc(c.n)}</h1><p>${esc(c.fr&&c.fr!==c.n?c.fr+', ':'')}${esc(c.sub||c.re)}</p></div></div>
 <div class="figs">${top('pop')}${top('area')}${top('high')}</div><div class="pad"><button class="go" id="sm">Show on map</button></div>
 <dl>${row('Official name',esc(c.o)+(c.fo&&c.fo!==c.o?'<br><small>'+esc(c.fo)+'</small>':''))}${row('Status',esc(c.st)+(c.dep?'<br><small>'+esc(c.dep)+'</small>':''))}${row(c.cap.length>1?'Capitals':'Capital',esc(c.cap.join(', ')))}${row('Local time',t.slice(0,14).map(([o,z])=>`${clock(z)} <small>${utc(o)}, ${esc(z.split('/').pop().replace(/_/g,' '))}</small>`).join('<br>'))}${row('Languages',esc(c.lang.join(', ')))}${row('Currency',esc(c.cur.join(', ')))}${row('Neighbours',c.nb.map(n=>by[n]?`<a href="#country-${n.toLowerCase()}">${esc(by[n].n)}</a>`:'').join(', '))}${row('Codes',esc([c.id.length===2?c.id:'',c.a3,c.tld[0],c.tel].filter(Boolean).join(', ')))}</dl>
 ${Object.entries(groups).map(([g,ks])=>{const h=ks.map(st).join('');return h?`<h2>${g}</h2><dl style="margin-top:6px">${h}</dl>`:''}).join('')}<div id="facts"><p style="color:var(--dim)">Loading full profile</p></div>`;
 $('page').scrollTop=0;$('page').querySelector('.back').onclick=()=>history.length>1?history.back():location.hash='countries';
 $('sm').onclick=()=>{if(base!=='countries')setBase('countries');fly(c.ll,zoomFor(c))};
 $('page').querySelector('.star').onclick=e=>{star()?stars.delete(c.id):stars.add(c.id);store.set('stars',[...stars]);e.currentTarget.setAttribute('aria-pressed',star())};
 try{facts??=await lazy('facts')}catch{if($('facts'))$('facts').innerHTML='<p>The full profile couldn’t load. Check your connection and reopen this page.</p>';return}
 if(location.hash!=='#country-'+c.id.toLowerCase())return;const F=facts.filter(f=>f.id===c.id);
 $('facts').innerHTML=F.length?F.map(f=>`<h2>${F.length>1?esc(f.n)+': full profile':'Full profile'}</h2>${f.s.map(([s,fs])=>`<details><summary>${esc(s)}</summary>${fs.map(([n,rows])=>`<h3>${esc(n)}</h3>${rows.map(([k,x])=>k==='note'?`<p class="nt">${esc(x)}</p>`:`<p>${k?`<i>${esc(k)}:</i> `:''}${esc(x)}</p>`).join('')}`).join('')}</details>`).join('')}`).join('')+'<p style="color:var(--dim);font-size:14px">Text: CIA World Factbook, final edition (discontinued February 2026). Office-holders and recent events may be out of date.</p>':'<p style="color:var(--dim)">The World Factbook had no separate profile for this territory.</p>';
}
async function pageMore(){
 $('page').innerHTML=`<header><h1>Settings</h1></header><div id="off" class="box"></div>
 <h2>Coordinates</h2><div class="pad"><select id="fF" aria-label="Coordinate format">${Object.entries(FMT).map(([k,v])=>`<option value="${k}"${k===fmt?' selected':''}>${v}</option>`).join('')}</select></div>
 <h2>Backup</h2><div class="pad"><p>Export your waypoints and tracks now and then. Imported maps, saved areas and photos stay on this device only, so keep the originals.</p><div class="pair" style="padding:0"><button class="go alt" id="mI">Import</button><button class="go alt" id="mX">Export GPX</button></div></div>
 <h2>About</h2><div class="pad"><details><summary>What the maps show</summary><p>Relief is a drawn overview at about 2.4 km per pixel at the equator: good for ranges and basins, not for reading slopes. Satellite is about 10 m per pixel online, with a coarse overview offline. Québec air photos are 20 to 30 cm, taken between 2002 and 2020, some in black and white or infrared.</p><p>Borders follow who controls the ground, not legal claims, and small islands are simplified. The Political map marks 124 disputed places, summarised in December 2026. No list is complete: small, dormant and purely maritime disputes are missing, and situations change. Time zones use the rules stored in your phone, so they follow daylight time; darker colours mark half and quarter hours. On the plate layer, thick dark lines are subduction zones.</p><p>Imported NAD27 maps are placed with an average shift, so expect 10 to 20 m of error or more.</p></details><details><summary>How current the figures are</summary><p>Country figures come from the last CIA World Factbook, which closed in February 2026. Each figure shows its own year where the source gave one. City populations are older estimates.</p></details><details><summary>Sources and licences</summary><p>Relief, borders, rivers, cities, peaks and landforms: Natural Earth (public domain). Country text and figures: CIA World Factbook via factbook.json (public domain). Names, languages, currencies: world-countries (ODbL). Time zone areas: timezone-boundary-builder, © OpenStreetMap contributors (ODbL). Satellite: EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2025, CC BY-NC-SA 4.0), with NASA Blue Marble as the offline overview. Basic basemap: OpenFreeMap © OpenMapTiles, data from OpenStreetMap (ODbL); without a saved area it falls back to Natural Earth. Disputed areas: Natural Earth outlines, with text written for this atlas. Topographic basemap: © OpenStreetMap contributors, SRTM, style © OpenTopoMap (CC BY-SA). Air photos: Mosaïque d’orthophotographies de l’inventaire écoforestier, Gouvernement du Québec (CC BY 4.0), used unmodified. Plate boundaries: Bird 2003, prepared by Hugo Ahlenius (ODC-By). Flags: flag-icons (MIT). Typeface: Overpass (OFL). Map engine: MapLibre (BSD). Importing: PDF.js (Apache), pdf-lib, geotiff.js, proj4js, fflate (MIT).</p></details></div>`;
 $('fF').onchange=e=>{fmt=e.target.value;store.set('fmt',fmt)};$('mI').onclick=pickFiles;$('mX').onclick=exportGpx;offline();
}

/* ---------- offline ---------- */
async function offline(){
 const o=$('off');if(!o)return;
 if(framed||!('serviceWorker'in navigator)||!self.caches){o.innerHTML='<h2>Offline</h2><p>This is a preview, so it needs a connection. Offline use, GPS, track recording and the topographic map turn on in the installed version.</p>';return}
 o.innerHTML='<h2>Offline</h2><p>Checking offline storage…</p>';
 // files alone aren't enough: the background worker is what opens them with no connection, so never claim "ready" without it
 const worker=await Promise.race([navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>true,()=>false),new Promise(r=>setTimeout(r,90000,false))]);if(!$('off'))return;
 if(!worker){o.innerHTML='<h2>Not available offline</h2><p>This browser wouldn’t turn on offline storage. On iPhone, open the atlas in Safari (not a private tab), add it to your Home Screen, and check here again with a good connection.</p>';return}
 const list=await(await fetch('files.json')).json(),cache=await caches.open(list.v),have=new Set((await cache.keys()).map(r=>new URL(r.url).pathname)),path=f=>new URL(f,document.baseURI).pathname,todo=list.files.filter(f=>!have.has(path(f[0]))),mb=a=>nf(a.reduce((s,f)=>s+f[1],0)/1e6,0)+' MB';
 if(!todo.length){o.innerHTML='<h2>Ready offline</h2><p>All maps and country pages are stored on this device. Satellite and Basic show an overview offline, plus any Basic areas you save; close-up satellite, the Québec air photos and the topographic map need a connection.</p>';return}
 o.innerHTML=`<h2>Use offline</h2><p>Store every map and country page on this device (${mb(todo)}).</p><button class="go" id="dl">Download</button><progress id="pr" max="${todo.length}" value="0" hidden></progress><p id="ds" role="status"></p>`;
 $('dl').onclick=async()=>{$('dl').disabled=true;$('pr').hidden=false;navigator.storage?.persist?.();let n=0,bad=0;const q=[...todo];
  await Promise.all(Array.from({length:6},async()=>{for(let f;f=q.pop();){try{await cache.add(f[0])}catch{bad++}if($('pr'))$('pr').value=++n}}));
  if(!$('ds'))return;if(bad){$('ds').textContent=bad+' files didn’t download. Check your connection and try again.';$('dl').disabled=false}else offline()};
}

