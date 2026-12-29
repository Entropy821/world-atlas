'use strict';
// Start-up and moving between sections.
const PAGES={field:pageField,countries:pageCountries,rankings:pageRankings,more:pageMore},scrolls={};let at='map';
function route(){
 const h=location.hash.slice(1)||'map',c=h.startsWith('country-')&&by[h.slice(8).toUpperCase()],t=c?'countries':PAGES[h]?h:h==='statmap'?h:'map',pg=$('page');
 if(at!=='map'&&at!=='statmap')scrolls[at]=pg.scrollTop;const here=c?h:t;
 document.querySelectorAll('#tabs a').forEach(a=>a.getAttribute('href')==='#'+(t==='rankings'||t==='statmap'?'countries':t)?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 if(t!=='map'){hideSheet();closeSearch()}
 setStat(t==='statmap');pg.hidden=t==='map'||t==='statmap';at=here;if(pg.hidden)return;
 c?pageCountry(c):PAGES[t]();pg.scrollTop=c?0:scrolls[here]||0; // lists reopen where you left them
}
document.querySelectorAll('#tabs a').forEach(a=>a.addEventListener('click',()=>{const h=a.getAttribute('href');closePanel();if((location.hash||'#map')===h)$('page').scrollTop=0}));
$('q').onfocus=openSearch;$('q').oninput=search;$('qx').onclick=()=>{$('q').value='';$('q').focus();search()};$('qc').onclick=()=>{$('q').value='';$('qx').hidden=true;closeSearch()};
$('bLayers').onclick=sheet;$('bAdd').onclick=addMenu;$('recS').onclick=stopRec;
if(gps){$('bMe').hidden=false;$('bMe').onclick=()=>{follow=!follow;$('bMe').setAttribute('aria-pressed',follow);track(follow);if(follow&&me)map.flyTo({center:me.ll,zoom:Math.max(map.getZoom(),13)})}}
(async()=>{
 try{
  const[b,c,f]=await Promise.all([load('borders',1),load('countries',1),load('flags'),loadMaps(),loadAreas(),document.fonts?.load('16px Overpass').catch(()=>{})]);C=c;for(const x of C)by[x.id]=x;f.forEach((id,i)=>flagIx[id]=i);
  initMap(b);addEventListener('hashchange',route);route();
  map.on('dragstart',()=>{follow=false;$('bMe').setAttribute('aria-pressed',false)});
  map.once('load',()=>{for(const x of maps.values())addMapLayer(x);paint();$('wait').hidden=true;loadItems()});setTimeout(()=>$('wait').hidden=true,9000);
 }catch(e){console.error(e);$('waitText').textContent=/webgl/i.test(e.message)?'This browser can’t draw the map because its graphics are turned off.':'The atlas couldn’t load. Check your connection and reopen it.'}
 if(!framed&&'serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(e=>console.warn(e));
})();
