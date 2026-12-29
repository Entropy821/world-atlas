'use strict';
/* One thing open at a time. A sheet, the search list or an info card: opening one closes the others,
   and tapping the map while anything is open only closes it. */
let panel='',sheetDone=null,mode='';
const svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ico={x:svg('<path d="M6 6l12 12M18 6 6 18"/>'),more:svg('<circle cx="5" cy="12" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="19" cy="12" r="1.300"/>'),pin:svg('<path d="M12 21s-7-6.300-7-11.500a7 7 0 0 1 14 0C19 14.700 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>'),line:svg('<path d="M5 18 10 9l5 5 4-8"/>'),rec:svg('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="3.500" fill="currentColor"/>'),imp:svg('<path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M5 20h14"/>'),out:svg('<path d="M12 15V4M7.500 8.500 12 4l4.500 4.500M5 20h14"/>'),back:svg('<path d="M15 5l-7 7 7 7"/>'),star:svg('<path d="M12 3.500l2.600 5.500 6 .8-4.400 4.200 1.100 6L12 17.100 6.700 20l1.100-6L3.400 9.800l6-.8z"/>'),go:svg('<path d="M9 5l7 7-7 7"/>')};
function hideSheet(){$('sheet').hidden=true;$('scrim').hidden=true;sheetDone=null;if(panel==='sheet')panel=''}
function showSheet(done){if(!$('card').hidden)clearPick();$('toast').hidden=true;closeSearch();$('card').hidden=true;$('scrim').hidden=false;$('sheet').hidden=false;$('sheet').scrollTop=0;sheetDone=done||null;panel='sheet';grip($('sheet'),()=>closePanel())}
const sheetHead=t=>`<i class="grip"></i><div class="shd"><h2>${t}</h2><button class="x" aria-label="Close">${ico.x}</button></div>`;
function openSheet(title,html,done){$('sheet').innerHTML=sheetHead(title)+html;showSheet(done);$('sheet').querySelector('.x').onclick=hideSheet;return $('sheet')}
function showCard(h){hideSheet();closeSearch();const c=$('card');c.innerHTML='<i class="grip"></i>'+h+`<button class="x" aria-label="Close">${ico.x}</button>`;c.hidden=false;c.style.transform='';panel='card';
 c.querySelector('.x').onclick=()=>{c.hidden=true;clearPick();if(panel==='card')panel=''};const more=c.querySelector('a.go');grip(c,()=>c.querySelector('.x').click(),more&&(()=>more.click()))}
const clearPick=()=>{if(!map?.getLayer('disSel'))return;map.setFilter('disSel',['==',['get','i'],-1]);if(!mode)map.getSource('draw').setData(empty)};
function closeSearch(){$('hits').hidden=true;document.body.classList.remove('searching');if(document.activeElement===$('q'))$('q').blur();if(panel==='search'){panel='';$('scrim').hidden=true}}
function closePanel(){ // true when there was something to close
 if(panel==='sheet'){sheetDone?sheetDone():hideSheet();return true}
 if(panel==='search'){closeSearch();return true}
 if(panel==='card'&&!mode){$('card').querySelector('.x').click();return true}
 return false}
function grip(el,down,up){ // drag the top of a sheet or card down to close it, or up to open the full page
 const g=el.querySelector('.grip');let y0=null,dy=0;el.style.transform='';
 const zone=[g,el.querySelector('.shd'),el.id==='card'?el.querySelector('.hd'):null].filter(Boolean);
 for(const z of zone){z.style.touchAction='none';
  z.onpointerdown=e=>{if(e.target.closest('button,a,input'))return;y0=e.clientY;dy=0;z.setPointerCapture(e.pointerId);el.style.transition='none'};
  z.onpointermove=e=>{if(y0===null)return;dy=e.clientY-y0;el.style.transform=`translateY(${dy>0?dy:up?Math.max(dy/3,-24):0}px)`};
  z.onpointerup=z.onpointercancel=()=>{if(y0===null)return;y0=null;el.style.transition='';el.style.transform='';if(dy>70)down();else if(up&&dy<-50)up()}}}
addEventListener('keydown',e=>{if(e.key==='Escape')closePanel()});
$('scrim').onclick=()=>closePanel();
let toastT;function toast(s){$('toast').textContent=s;$('toast').onclick=()=>$('toast').hidden=true;$('toast').hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>$('toast').hidden=true,5000)}
const seg=(id,opts,v)=>`<div class="seg" id="${id}" role="group">${opts.map(([k,n])=>`<button data-v="${k}" aria-pressed="${k===v}">${n}</button>`).join('')}</div>`;
const onSeg=(id,f)=>$(id).querySelectorAll('button').forEach(b=>b.onclick=()=>f(b.dataset.v));
