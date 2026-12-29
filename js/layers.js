'use strict';
// The Map sheet: pick one basemap, then switch layers on or off over it.
const key=k=>{const s=LAYERS[k][2];return s[0]==='#'?`<i class="ky"><u style="background:${s}"></u></i>`:s[0]==='o'?`<i class="ky"><u class="d" style="background:${s.slice(1)}"></u></i>`:`<i class="ky">${s}</i>`};
const sw=(on,data,label,dis)=>`<input type="checkbox" role="switch" class="sw" ${data}${on?' checked':''}${dis?' disabled':''} aria-label="${label}">`;
const fade=id=>`<label class="fade">Opacity<input type="range" min="10" max="100" value="${Math.round(mapSt[id].o*100)}" data-fade="${id}"></label>`;
const bindFade=()=>$('sheet').querySelectorAll('[data-fade]').forEach(b=>b.oninput=()=>{mapSt[b.dataset.fade].o=b.value/100;setMapOpacity(b.dataset.fade);store.set('maps',mapSt)});
function sheet(){
 const mine=[...maps.values()].reverse();
 openSheet('Map',`<div class="bases" role="radiogroup" aria-label="Basemap">${BASES.map(k=>`<button role="radio" data-b="${k}" aria-checked="${k===base}"><i style="background-position:${((Object.keys(BASE).indexOf(k)*4/3+1/6)/(28/3-1)*100).toFixed(2)}% 0"></i><b>${BASE[k][0]}</b>${BASE[k][2]?'<small>Online</small>':''}</button>`).join('')}</div>
 ${base==='basic'&&!framed?`<button class="act area" id="areaB">${ico.imp}<span><b>Save an area offline</b><small>Streets and paths, for places without signal</small></span></button>`:''}
 ${seg('proj',[['1','Globe'],['','Flat map']],globe?'1':'')}
 <h3>Layers</h3><div class="grp">${Object.keys(LAYERS).map(k=>{const d=hasPrinted()&&PRINTED.includes(k);return`<label class="ln">${key(k)}<span>${LAYERS[k][0]}<small${d?'':' hidden'}>Already on this basemap</small></span>${sw(d||show[k],`data-s="${k}"`,LAYERS[k][0],d)}</label>`}).join('')}</div>
 <h3>Imported maps</h3><div class="grp">${mine.map(x=>`<div class="ln im"><span>${esc(x.name)}</span>${sw(mapSt[x.id].on,`data-i="${x.id}"`,esc(x.name))}${mapSt[x.id].on?fade(x.id):''}</div>`).join('')}<button class="ln add" id="impL">${ico.imp}<span>Import a map</span></button></div>`);
 const el=$('sheet'),all=(s,f)=>el.querySelectorAll(s).forEach(f),redo=()=>{const y=el.scrollTop;sheet();el.scrollTop=y};
 all('[data-b]',b=>b.onclick=()=>{setBase(b.dataset.b);redo()});
 all('[data-s]',b=>b.onchange=()=>{show[b.dataset.s]=b.checked;paint()});
 all('[data-i]',b=>b.onchange=()=>{mapSt[b.dataset.i].on=b.checked;paint();redo()});bindFade();
 if($('areaB'))$('areaB').onclick=startArea;
 onSeg('proj',v=>{globe=!!v;store.set('globe',globe);map.setProjection({type:globe?'globe':'mercator'});redo()});
 $('impL').onclick=()=>{hideSheet();pickFiles()};
}
