'use strict';
// Shared helpers: figures, time, loading. Every js/ file shares one scope, loaded in the order index.html lists.
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’'-]/g,' ');
const store={get(k,d){try{return JSON.parse(localStorage.getItem('atlas.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('atlas.'+k,JSON.stringify(v))}catch{}}};
// Inside another page (the Claude preview) there is no GPS, no online tiles and no offline install.
const framed=self!==self.top;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let statMode=false,C=[],by={},flagIx={},idx=[],facts=null,map,stat=store.get('statK','dens'),globe=store.get('globe',true),stars=new Set(store.get('stars',[]));
let region='All',sortBy='name',rankRev=false,filter='';
/* ---------- figures ---------- */
const nf=(v,d=0)=>v.toLocaleString('en-CA',{maximumFractionDigits:d});
const big=v=>{const a=Math.abs(v);return a>=1e12?nf(v/1e12,2)+' trillion':a>=1e9?nf(v/1e9,1)+' billion':a>=1e6?nf(v/1e6,1)+' million':nf(v)};
const km2=v=>nf(v,v<10?2:0)+' km²',pc=v=>nf(v,2)+'%',m=v=>nf(v)+' m',km=v=>nf(v)+' km';
const S={
 pop:['Population',big],area:['Area',km2],dens:['Population density',v=>nf(v,v<10?2:0)+' /km²'],
 high:['Highest point',m],low:['Lowest point',m],elev:['Mean elevation',m],coast:['Coastline',km],border:['Land borders',km],
 forest:['Forest cover',pc],agri:['Agricultural land',pc],arable:['Arable land',pc],water:['Renewable water',v=>nf(v/1e9,2)+' km³'],co2:['CO₂ emissions',v=>big(v)+' t'],
 gdp:['GDP (nominal)',v=>'US$'+big(v)],ppp:['GDP (PPP, 2021 dollars)',v=>'$'+big(v)],gdppc:['GDP per person (PPP)',v=>'$'+nf(v)],unemp:['Unemployment',pc],
 growth:['Population growth',pc],age:['Median age',v=>nf(v,1)+' years'],life:['Life expectancy',v=>nf(v,1)+' years'],fert:['Fertility rate',v=>nf(v,2)+' children'],urban:['Urban population',pc],net:['Internet users',pc]};
const groups={'Physical':['area','high','low','elev','coast','border','forest','agri','arable','water','co2'],'Population':['pop','dens','growth','age','life','fert','urban','net'],'Economy':['gdp','ppp','gdppc','unemp']};
const ranked=k=>C.filter(c=>c.s[k]).sort((a,b)=>b.s[k][0]-a.s[k][0]);
const rankCache={};const rankOf=(c,k)=>{const r=rankCache[k]??=ranked(k);return[1+r.findIndex(x=>x.s[k][0]===c.s[k][0]),r.length]};
const statSelect=(id,v)=>`<select id="${id}" aria-label="Statistic">${Object.entries(groups).map(([g,ks])=>`<optgroup label="${g}">${ks.map(k=>`<option value="${k}"${k===v?' selected':''}>${S[k][0]}</option>`).join('')}</optgroup>`).join('')}</select>`;
const flag=(id,w=40)=>{const i=flagIx[id];return i===undefined?'<i class="fl none"></i>':`<i class="fl" style="background-size:${w*16}px auto;background-position:${-(i%16)*w}px ${-Math.floor(i/16)*w*.75}px"></i>`};

/* ---------- time ---------- */
const offset=tz=>{try{const p=new Intl.DateTimeFormat('en-US',{timeZone:tz,timeZoneName:'longOffset'}).formatToParts(new Date()).find(x=>x.type==='timeZoneName').value,q=p.match(/([+-])(\d\d):?(\d\d)?/);return q?(q[1]==='-'?-1:1)*(+q[2]+(+q[3]||0)/60):0}catch{return null}};
const utc=o=>{if(o===null)return'';const a=Math.abs(o),h=Math.floor(a),n=Math.round((a-h)*60);return'UTC'+(o<0?'−':'+')+h+(n?':'+String(n).padStart(2,'0'):'')};
const clock=tz=>{try{return new Intl.DateTimeFormat('en-CA',{timeZone:tz,weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date())}catch{return''}};
const zoneCol=o=>{if(o===null)return'#ccc';const p=['#f3c98b','#a9cfa4','#e9a5a0','#9cc3e0','#d9c5e6','#ece58f'],q=['#d99a45','#6ba764','#cb6b64','#5b96c0','#a987c2','#c9bd45'],h=Math.floor(o);return(o%1?q:p)[((h%6)+6)%6]};
const times=c=>{const g=new Map();for(const t of c.tz){const o=offset(t);if(!g.has(o))g.set(o,t)}return[...g].sort((a,b)=>a[0]-b[0])};

/* ---------- loading ---------- */
const sizes={borders:4484556,countries:224000};let got=0;const need=4708000;
async function load(n,track){
 const r=await fetch('data/'+n+'.json');if(!r.ok)throw Error(n+' '+r.status);
 if(!track||!r.body)return r.json();
 const rd=r.body.getReader(),parts=[];for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;$('waitBar').style.width=Math.min(100,got/need*100)+'%'}
 return JSON.parse(await new Blob(parts).text());
}
const fc=(rows,f)=>({type:'FeatureCollection',features:rows.map(f)});
const pt=(x,y,p)=>({type:'Feature',geometry:{type:'Point',coordinates:[x,y]},properties:p});
const later={};const lazy=n=>later[n]??=load(n).catch(e=>{delete later[n];throw e});

