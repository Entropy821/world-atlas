'use strict';
// The statistics map: the Map part of the Countries tab. It borrows the main map and puts it back afterwards.
let mainCam=null,statPick=null,statGo=null;
function openStat(c,k){if(k)stat=k;statPick=c?.s?c:null;statGo=statPick?{center:c.ll,zoom:Math.min(5,zoomFor(c)-.6)}:{center:[15,18],zoom:.9};if(!$('card').hidden)$('card').querySelector('.x').click();location.hash==='#statmap'?setStat(true):location.hash='statmap'}
function setStat(on){
 if(on===statMode&&!statGo)return;if(!map)return;
 if(on&&!statMode)mainCam={center:map.getCenter(),zoom:map.getZoom()};
 statMode=on;document.body.classList.toggle('stat',on);$('statui').hidden=!on;hideSheet();$('card').hidden=true;panel='';
 if(on){statGo??=statPick?null:{center:[15,18],zoom:.9};if(statGo)map.jumpTo(statGo);statBar()}
 else{if(mainCam)map.jumpTo(mainCam);statPick=null}
 statGo=null;paint()}
function paintStat(){const k=classes(stat);map.setPaintProperty('stat','fill-color',['match',['get','id'],...ranked(stat).flatMap(c=>[c.id,k.col(c.s[stat][0])]),'#d5d9da']);map.setPaintProperty('stat','fill-outline-color','#00000000')}
function statBar(){
 const k=classes(stat),f=S[stat][1],c=statPick,v=c?.s[stat];
 $('statbar').innerHTML=`<div class="sk">${k.cols.map((x,i)=>`<span><i style="background:${x}"></i>${i?f(k.cut[i-1]).replace(/ (km²|years|children|m|km|t|km³)$/,''):'Lowest'}</span>`).join('')}</div>
 <p>${c?`<b>${esc(c.n)}</b> ${v?`${f(v[0])}${typeof v[1]==='number'&&v[1]?' ('+v[1]+')':''}, ${rankOf(c,stat).join(' of ')}`:'has no figure for this'} <a href="#country-${c.id.toLowerCase()}">Country page</a>`:'Tap a country for its figure. Grey means no data.'}</p>${statSelect('mapStat',stat)}`;
 $('mapStat').onchange=e=>{stat=e.target.value;statBar();paint()}}
function statTap(e){const f=under(e.point,['stat'],0)||under(e.point,['names'],8);statPick=f&&by[f.properties.id]||null;statBar()}
