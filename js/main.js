'use strict';
// Start-up and moving between sections.
const PAGES={field:pageField,countries:pageCountries,rankings:pageRankings,more:pageMore};
function route(){
 const h=location.hash.slice(1)||'map',c=h.startsWith('country-')&&by[h.slice(8).toUpperCase()],t=c?'countries':PAGES[h]?h:'map';
 document.querySelectorAll('#tabs a').forEach(a=>a.getAttribute('href')==='#'+t?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 $('sheet').hidden=true;$('page').hidden=t==='map';if(t==='map')return;$('page').scrollTop=0;c?pageCountry(c):PAGES[t]();
}
$('q').oninput=search;$('bLayers').onclick=()=>$('sheet').hidden?sheet():$('sheet').hidden=true;
$('bGlobe').onclick=()=>{globe=!globe;store.set('globe',globe);map.setProjection({type:globe?'globe':'mercator'})};
$('bMark').onclick=startMark;$('bDraw').onclick=()=>mode==='draw'?setMode(''):startDraw();$('recS').onclick=stopRec;
$('legend').onclick=()=>$('legend').classList.toggle('min');
if(gps){$('bMe').hidden=false;$('bMe').onclick=()=>{follow=!follow;$('bMe').setAttribute('aria-pressed',follow);track(follow);if(follow&&me)map.flyTo({center:me.ll,zoom:Math.max(map.getZoom(),13)})}}
(async()=>{
 try{
  const[b,c,f]=await Promise.all([load('borders',1),load('countries',1),load('flags'),loadMaps()]);C=c;for(const x of C)by[x.id]=x;f.forEach((id,i)=>flagIx[id]=i);
  initMap(b);addEventListener('hashchange',route);route();
  map.on('dragstart',()=>{follow=false;$('bMe').setAttribute('aria-pressed',false)});
  map.once('load',()=>{for(const x of maps.values())addMapLayer(x);paint();$('wait').hidden=true;loadItems()});setTimeout(()=>$('wait').hidden=true,9000);
 }catch(e){console.error(e);$('waitText').textContent='The atlas couldn’t load ('+e.message+'). Reopen it with a connection.'}
 if(!framed&&'serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(e=>console.warn(e));
})();
