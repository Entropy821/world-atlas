'use strict';
// The layers menu: a stack of maps you can reorder and fade, then lines, names and your own data.
const ico={up:'<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>',down:'<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',x:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',zoom:'<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'};
const layerName=l=>AREA[l.k]?.[0]||maps.get(l.k)?.name||'Imported map';
const tog=(o,g)=>Object.entries(o).map(([k,[n]])=>`<label class="tog"><span>${n}${k==='offsets'&&!isOn('time')?'<small>Shows with the time zones map</small>':''}</span><input type="checkbox" data-s="${k}"${show[k]?' checked':''}></label>`).join('');
function sheet(keep){
 const el=$('sheet'),y=keep?el.scrollTop:0,only=stack.filter(l=>l.on&&AREA[l.k]).map(l=>l.k);
 const P=[['relief','Relief'],['sat','Satellite'],['countries','Political'],['time','Time zones'],['stat','Statistics'],...(framed?[]:[['topo','Topo, online']])];
 el.innerHTML=`<div class="shd"><h2>Layers</h2><button class="x" aria-label="Close">${ico.x}</button></div>
 <div class="chips">${P.map(([k,n])=>`<button data-p="${k}" aria-pressed="${only.length===1&&only[0]===k}">${n}</button>`).join('')}</div>
 <h3>Maps, top to bottom</h3><div id="stk">${stack.map((l,i)=>`<div class="lay${l.on?'':' off'}"><label><input type="checkbox" data-l="${i}"${l.on?' checked':''}><b>${esc(layerName(l))}</b></label>${maps.has(l.k)?`<button class="ib" data-z="${l.k}" aria-label="Zoom to ${esc(layerName(l))}">${ico.zoom}</button>`:''}<button class="ib" data-u="${i}" aria-label="Move ${esc(layerName(l))} up"${i?'':' disabled'}>${ico.up}</button><button class="ib" data-d="${i}" aria-label="Move ${esc(layerName(l))} down"${i<stack.length-1?'':' disabled'}>${ico.down}</button>
 ${l.on?`<div class="fade"><span>Opacity</span><input type="range" min="5" max="100" value="${Math.round(l.o*100)}" data-o="${i}" aria-label="Opacity of ${esc(layerName(l))}"><output>${Math.round(l.o*100)}%</output></div>${l.k==='stat'?`<div style="padding-bottom:10px">${statSelect('mapStat',stat)}</div>`:''}`:''}</div>`).join('')}</div>
 <button class="go alt" id="impL">Import a map</button>
 <h3>Names</h3>${tog(NAMES)}<h3>Lines</h3>${tog(LINES)}<h3>My data</h3>${tog(MINE)}`;
 el.hidden=false;$('card').hidden=true;el.scrollTop=y;
 const all=(s,f)=>el.querySelectorAll(s).forEach(f),swap=(i,j)=>{[stack[i],stack[j]]=[stack[j],stack[i]];paint();sheet(1)};
 el.querySelector('.x').onclick=()=>el.hidden=true;
 all('[data-p]',b=>b.onclick=()=>{preset(b.dataset.p);sheet(1)});
 all('[data-l]',b=>b.onchange=()=>{const l=stack[b.dataset.l];l.on=b.checked;if(l.on&&l.k==='stat')l.o=l.o||1;paint();sheet(1)});
 all('[data-u]',b=>b.onclick=()=>swap(+b.dataset.u,b.dataset.u-1));all('[data-d]',b=>b.onclick=()=>swap(+b.dataset.d,+b.dataset.d+1));
 all('[data-o]',b=>b.oninput=()=>{stack[b.dataset.o].o=b.value/100;b.nextElementSibling.textContent=b.value+'%';for(const id of areaIds(stack[b.dataset.o].k).flatMap(i=>[i,i+'-l',i+'-p'])){const t=map.getLayer(id)?.type;for(const p of opac[t]||[])map.setPaintProperty(id,p,b.value/100)}store.set('stack',stack)});
 all('[data-s]',b=>b.onchange=()=>{show[b.dataset.s]=b.checked;paint()});
 all('[data-z]',b=>b.onclick=()=>{el.hidden=true;zoomToMap(b.dataset.z)});
 $('impL').onclick=()=>{el.hidden=true;pickFiles()};
 if($('mapStat'))$('mapStat').onchange=e=>{stat=e.target.value;paint()};
}
