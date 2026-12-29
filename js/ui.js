'use strict';
/* One thing open at a time. A sheet, the search list or an info card: opening one closes the others,
   and tapping the map while anything is open only closes it. */
let panel='',sheetDone=null,mode='';
const svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ico={x:svg('<path d="M6 6l12 12M18 6 6 18"/>'),more:svg('<circle cx="5" cy="12" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="19" cy="12" r="1.300"/>'),pin:svg('<path d="M12 21s-7-6.300-7-11.500a7 7 0 0 1 14 0C19 14.700 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>'),line:svg('<path d="M5 18 10 9l5 5 4-8"/>'),rec:svg('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="3.500" fill="currentColor"/>'),imp:svg('<path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M5 20h14"/>'),out:svg('<path d="M12 15V4M7.500 8.500 12 4l4.500 4.500M5 20h14"/>'),back:svg('<path d="M15 5l-7 7 7 7"/>'),star:svg('<path d="M12 3.500l2.600 5.500 6 .8-4.400 4.200 1.100 6L12 17.100 6.700 20l1.100-6L3.400 9.800l6-.8z"/>'),go:svg('<path d="M9 5l7 7-7 7"/>')};
function hideSheet(){$('sheet').hidden=true;$('scrim').hidden=true;sheetDone=null;$('scrim').style.cssText='';if(panel==='sheet')panel=''}
function showSheet(done){const was=!$('sheet').hidden;if(!$('card').hidden)clearPick();$('toast').hidden=true;closeSearch();$('card').hidden=true;$('scrim').hidden=false;$('sheet').hidden=false;$('sheet').scrollTop=0;sheetDone=done||null;panel='sheet';grip($('sheet'),closePanel);if(!was)rise($('sheet'))}
const sheetHead=t=>`<i class="grip"></i><div class="shd"><h2>${t}</h2><button class="x" aria-label="Close">${ico.x}</button></div>`;
function openSheet(title,html,done){$('sheet').innerHTML=sheetHead(title)+html;showSheet(done);$('sheet').querySelector('.x').onclick=()=>drop($('sheet'),hideSheet);return $('sheet')}
function showCard(h){hideSheet();closeSearch();const c=$('card');c.innerHTML='<i class="grip"></i>'+h+`<button class="x" aria-label="Close">${ico.x}</button>`;c.hidden=false;c.style.transform='';panel='card';
 c.querySelector('.x').onclick=()=>{c.hidden=true;clearPick();if(panel==='card')panel=''};const more=c.querySelector('a.go');grip(c,()=>c.querySelector('.x').click(),more&&(()=>more.click()))}
const clearPick=()=>{if(!map?.getLayer('disSel'))return;map.setFilter('disSel',['==',['get','i'],-1]);if(!mode)map.getSource('draw').setData(empty)};
function closeSearch(){$('hits').hidden=true;document.body.classList.remove('searching');if(document.activeElement===$('q'))$('q').blur();if(panel==='search'){panel='';$('scrim').hidden=true}}
function closePanel(){ // true when there was something to close
 if(panel==='sheet'){sheetDone?sheetDone():hideSheet();return true}
 if(panel==='search'){closeSearch();return true}
 if(panel==='card'&&!mode){$('card').querySelector('.x').click();return true}
 return false}
/* Sheets and cards move like Apple's: they slide in and out, and follow the finger. A pull down that starts with the content
   at its top moves the whole panel; one that starts further down only scrolls, even when it reaches the top. */
const still=matchMedia('(prefers-reduced-motion:reduce)'),grips=new WeakMap();
const reach=el=>innerHeight-el.offsetTop; // how far down is fully off screen
function slide(el,y,ms,ease='cubic-bezier(.32,.72,0,1)'){if(still.matches)ms=0;const t=ms?`${ms}ms ${ease}`:'none';el.style.transition=ms?'transform '+t:'none';el.style.transform=y?`translateY(${y}px)`:'';
 if(el.id==='sheet'){const c=$('scrim').style;c.transition=ms?'opacity '+t:'none';c.opacity=1-Math.min(1,Math.max(0,y)/el.offsetHeight)}return ms}
function rise(el){slide(el,reach(el),0);el.offsetHeight;slide(el,0,420)}
function drop(el,then,v=0){if(el.dataset.going)return;el.dataset.going=1;const h=reach(el),left=h-(new DOMMatrix(getComputedStyle(el).transform).m42||0),me=el.querySelector('.grip');
 setTimeout(()=>{delete el.dataset.going;if(el.querySelector('.grip')!==me||el.hidden)return;then();
  setTimeout(()=>{if(!el.hidden&&el.querySelector('.grip')===me)slide(el,0,300)},1200)}, // still open, so saving didn't work: bring it back
  slide(el,h,v>.5?Math.max(120,Math.min(280,left/v)):280,v>.5?'ease-out':undefined))}
const dismiss=()=>panel==='sheet'?drop($('sheet'),closePanel):closePanel();
function grip(el,down,up){delete el.dataset.going;el.style.transition='none';el.style.transform='';const g=el.querySelector('.grip');grips.set(g,{down,up})}
function pullable(el){let st=null; // st: the pull in progress
 const head=t=>t.closest('.grip,.shd')||(el.id==='card'&&t.closest('.hd'));
 const start=(t,x,y,at)=>{const h=grips.get(el.querySelector('.grip'));if(!h||el.dataset.going||t.closest('input[type=range]'))return st=null;
  let top=true;for(let n=t;n;n=n===el?null:n.parentElement)if(n.scrollTop>0)top=false;
  st={h,x,y,head:!!head(t),top,on:false,dy:0,log:[[at,y]]}};
 const move=(x,y,e)=>{if(!st)return;const dx=x-st.x,dy=y-st.y;
  if(!st.on){if(!dx&&!dy)return;if(e.cancelable===false||Math.abs(dx)>Math.abs(dy)||!(st.head||st.top&&dy>0))return st=null;st.on=true}
  if(e.cancelable)e.preventDefault();
  st.dy=dy;st.log.push([e.timeStamp,y]);while(st.log.length>2&&e.timeStamp-st.log[0][0]>90)st.log.shift();
  slide(el,dy>0?dy:st.h.up?Math.max(dy/3,-24):0,0)};
 const end=e=>{const s=st;st=null;if(!s?.on)return;const a=s.log[0],b=s.log[s.log.length-1],v=e.timeStamp-b[0]>80||b[0]===a[0]?0:(b[1]-a[1])/(b[0]-a[0]);
  if(s.dy>8&&(v>.5||v>-.2&&s.dy>el.offsetHeight*.4))drop(el,s.h.down,v);else{slide(el,0,360);if(s.h.up&&s.dy<-50)s.h.up()}};
 el.addEventListener('touchstart',e=>{if(e.touches.length>1)return cancel();start(e.target,e.touches[0].clientX,e.touches[0].clientY,e.timeStamp)},{passive:true});
 el.addEventListener('touchmove',e=>{if(st)move(e.touches[0].clientX,e.touches[0].clientY,e)},{passive:false});
 const cancel=()=>{if(st?.on)slide(el,0,360);st=null};
 el.addEventListener('touchend',end);el.addEventListener('touchcancel',cancel);
 // a mouse drags the header only
 el.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||!head(e.target)||e.target.closest('button,a,input'))return;start(e.target,e.clientX,e.clientY,e.timeStamp);if(st)el.setPointerCapture(e.pointerId)});
 el.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')move(e.clientX,e.clientY,e)});
 el.addEventListener('pointerup',e=>{if(e.pointerType==='mouse')end(e)});el.addEventListener('pointercancel',e=>{if(e.pointerType==='mouse')cancel()})}
pullable($('sheet'));pullable($('card'));
addEventListener('keydown',e=>{if(e.key==='Escape')dismiss()});
$('scrim').onclick=dismiss;
let toastT;function toast(s){$('toast').textContent=s;$('toast').onclick=()=>$('toast').hidden=true;$('toast').hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>$('toast').hidden=true,5000)}
const seg=(id,opts,v)=>`<div class="seg" id="${id}" role="group">${opts.map(([k,n])=>`<button data-v="${k}" aria-pressed="${k===v}">${n}</button>`).join('')}</div>`;
const onSeg=(id,f)=>$(id).querySelectorAll('button').forEach(b=>b.onclick=()=>f(b.dataset.v));
