'use strict';
/* Importing maps.
   Every raster (GeoPDF, GeoTIFF, KMZ overlay, picture with a world file, or a scan matched by hand) becomes a "source":
     { w, h, region(x0,y0,x1,y1,W,H) -> ImageData, fwd([lon,lat]) -> [x,y], inv([x,y]) -> [lon,lat] }
   cutTiles() then redraws it in web Mercator as 512 px tiles kept in this browser, so big sheets stay light to pan. */
const maps=new Map();const TILE=512,HALF=20037508.342789244;
const toM=([x,y])=>[x/180*HALF,Math.log(Math.tan(Math.PI/4+rad(Math.max(-85.05,Math.min(85.05,y)))/2))/Math.PI*HALF],toLL=([x,y])=>[x/HALF*180,(2*Math.atan(Math.exp(y/HALF*Math.PI))-Math.PI/2)*180/Math.PI];
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const js=u=>js[u]??=new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>{delete js[u];no(Error('A part of the importer couldn’t load. Check your connection.'))};document.head.append(s)});
class Say extends Error{} // a message meant for the person

/* ---------- stored maps ---------- */
async function loadMaps(){try{for(const x of await pullAll('maps'))if(x.kind!=='area')maps.set(x.id,x)}catch(e){console.warn(e)}
 for(const id of Object.keys(mapSt))if(!maps.has(id))delete mapSt[id];for(const id of maps.keys())mapSt[id]??={on:true,o:1}}
let clearPng;const emptyTile=async()=>{clearPng??=await new Promise(r=>canvas(1,1).toBlob(r));return clearPng.arrayBuffer()};
function addMapProtocol(){maplibregl.addProtocol('imp',async p=>{const b=await pull('tiles',p.url.slice(6));
 if(b)return{data:await b.arrayBuffer()};return{data:await emptyTile()}})}
function addMapLayer(x){if(map.getLayer(x.id))return;
 if(x.kind==='vector'){map.addSource(x.id,{type:'geojson',data:x.data});
  map.addLayer({id:x.id,type:'fill',source:x.id,filter:['==',['geometry-type'],'Polygon'],paint:{'fill-color':'#d9822b'}},'grid');
  map.addLayer({id:x.id+'-l',type:'line',source:x.id,paint:{'line-color':'#8a3d00','line-width':2}},'grid');
  map.addLayer({id:x.id+'-p',type:'circle',source:x.id,filter:['==',['geometry-type'],'Point'],paint:{'circle-radius':5,'circle-color':'#d9822b','circle-stroke-color':'#fff','circle-stroke-width':1.5}},'grid');return}
 map.addSource(x.id,{type:'raster',tiles:[`imp://${x.id}/{z}/{x}/{y}`],tileSize:TILE/2,minzoom:x.z0,maxzoom:x.z1,bounds:x.bounds});
 map.addLayer({id:x.id,type:'raster',source:x.id,paint:{'raster-fade-duration':0}},'grid')}
const zoomToMap=id=>{const x=maps.get(id);if(!mapSt[id].on){mapSt[id].on=true;paint()}map.fitBounds([[x.bounds[0],x.bounds[1]],[x.bounds[2],x.bounds[3]]],{padding:30,duration:calm?0:1000})};
async function keep(x){await put('maps',x.id,x);maps.set(x.id,x);mapSt[x.id]={on:true,o:1};addMapLayer(x);paint();location.hash='map';$('page').hidden=true;zoomToMap(x.id)}
async function dropMap(id){for(const s of['',...(maps.get(id).kind==='vector'?['-l','-p']:[])])if(map.getLayer(id+s))map.removeLayer(id+s);if(map.getSource(id))map.removeSource(id);
 maps.delete(id);delete mapSt[id];paint();await wipe('maps',id);await wipe('tiles',IDBKeyRange.bound(id+'/',id+'/\uffff'))}

/* ---------- coordinate systems ---------- */
let epsg;async function crsOf(code){epsg??=await lazy('epsg');const e=epsg[code];if(!e)throw new Say(`Coordinate system EPSG:${code} isn’t in the atlas.`);return{name:e[0],def:e[1]}}
function lin(def){ // projection helpers for a proj4 string or WKT
 const c=proj4('WGS84',def),P=new proj4.Proj(def),geo=P.projName==='longlat';
 const g=geo?null:proj4(`+proj=longlat +a=${P.a} +b=${P.b} +towgs84=${(P.datum_params||[0,0,0]).join(',')}`,def);
 return{geo,f:p=>c.forward([...p]),i:p=>c.inverse([...p]),own:p=>geo?[...p]:g.forward([...p])}} // own: lon/lat already in the map's datum
function affine(pairs){ // least squares: [u,v] -> [x,y]; two points give a shift, turn and scale
 if(pairs.length===2){const[[a,A],[b,B]]=pairs,du=b[0]-a[0],dv=b[1]-a[1],q=du*du+dv*dv,dx=B[0]-A[0],dy=B[1]-A[1],p=(dx*du-dy*dv)/q,r=(dx*dv+dy*du)/q; // image y runs down
  return[p,r,A[0]-p*a[0]-r*a[1],r,-p,A[1]-r*a[0]+p*a[1]]}
 const n=pairs.length,mu=[0,0],mx=[0,0];for(const[[u,v],[x,y]]of pairs){mu[0]+=u/n;mu[1]+=v/n;mx[0]+=x/n;mx[1]+=y/n}
 let uu=0,uv=0,vv=0,ux=0,vx=0,uy=0,vy=0;for(const[[u0,v0],[x0,y0]]of pairs){const u=u0-mu[0],v=v0-mu[1],x=x0-mx[0],y=y0-mx[1];uu+=u*u;uv+=u*v;vv+=v*v;ux+=u*x;vx+=v*x;uy+=u*y;vy+=v*y}
 const D=uu*vv-uv*uv;if(!(D>1e-9*uu*vv))throw new Say('Those points are in a straight line. Add one off to the side.');
 const a=(ux*vv-vx*uv)/D,b=(vx*uu-ux*uv)/D,d=(uy*vv-vy*uv)/D,e=(vy*uu-uy*uv)/D;return[a,b,mx[0]-a*mu[0]-b*mu[1],d,e,mx[1]-d*mu[0]-e*mu[1]]}
const app=(t,[u,v])=>[t[0]*u+t[1]*v+t[2],t[3]*u+t[4]*v+t[5]];
const flip=([a,b,c,d,e,f])=>{const D=a*e-b*d;return[e/D,-b/D,(b*f-c*e)/D,-d/D,a/D,(c*d-a*f)/D]};
const place2=(src,t,P)=>{const n=flip(t);src.fwd=ll=>app(n,P.f(ll));src.inv=uv=>P.i(app(t,uv));return src};
const MERC={f:toM,i:toLL};

/* ---------- cutting tiles ---------- */
async function cutTiles(src,name,info,tell){
 let X0=1/0,Y0=1/0,X1=-1/0,Y1=-1/0;const N=24;
 for(let i=0;i<=N;i++)for(const uv of[[i/N*src.w,0],[i/N*src.w,src.h],[0,i/N*src.h],[src.w,i/N*src.h]]){const[x,y]=toM(src.inv(uv));if(!isFinite(x)||!isFinite(y))continue;X0=Math.min(X0,x);X1=Math.max(X1,x);Y0=Math.min(Y0,y);Y1=Math.max(Y1,y)}
 X0=Math.max(X0,-HALF);X1=Math.min(X1,HALF);if(!(X1>X0&&Y1>Y0))throw new Say('This map’s position doesn’t make sense. Its coordinates may be damaged.');
 const mid=[src.w/2,src.h/2],a=toM(src.inv(mid)),b=toM(src.inv([mid[0]+1,mid[1]])),c=toM(src.inv([mid[0],mid[1]+1])),px=Math.sqrt(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])));
 const rg=z=>{const s=2*HALF/2**z,q=v=>Math.max(0,Math.min(2**z-1,v));return[q(Math.floor((X0+HALF)/s)),q(Math.floor((HALF-Y1)/s)),q(Math.floor((X1+HALF)/s-1e-9)),q(Math.floor((HALF-Y0)/s-1e-9))]};
 const cnt=z=>{const r=rg(z);return(r[2]-r[0]+1)*(r[3]-r[1]+1)};
 let z=Math.max(0,Math.min(20,Math.round(Math.log2(2*HALF/(px*TILE))+.15)));while(z>0&&cnt(z)>400)z--;
 let z0=z;while(z0>0&&cnt(z0)>1)z0--;z0=Math.max(0,z0-2);
 const id='imp-'+uid(),s=2*HALF/2**z,[tx0,ty0,tx1,ty1]=rg(z),B=4,total=Math.ceil((tx1-tx0+1)/B)*Math.ceil((ty1-ty0+1)/B);let done=0,size=0,have=new Set();
 const keepTile=async(cv,z,x,y)=>{const bl=await new Promise(r=>cv.toBlob(r,'image/webp',.85));if(!bl)throw new Say('Your phone ran out of memory. Close other apps and try again, or use a smaller map.');await put('tiles',`${id}/${z}/${x}/${y}`,bl);size+=bl.size;have.add(z+'/'+x+'/'+y)};
 try{
 for(let by0=ty0;by0<=ty1;by0+=B)for(let bx0=tx0;bx0<=tx1;bx0+=B){
  const nx=Math.min(B,tx1-bx0+1),ny=Math.min(B,ty1-by0+1),W=nx*TILE,H=ny*TILE,G=16,gw=W/G+1,gh=H/G+1,gx=new Float64Array(gw*gh),gy=new Float64Array(gw*gh);
  let u0=1/0,v0=1/0,u1=-1/0,v1=-1/0;
  for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){const p=src.fwd(toLL([-HALF+(bx0+i*G/TILE)*s,HALF-(by0+j*G/TILE)*s])),k=j*gw+i;gx[k]=p[0];gy[k]=p[1];if(p[0]<u0)u0=p[0];if(p[0]>u1)u1=p[0];if(p[1]<v0)v0=p[1];if(p[1]>v1)v1=p[1]}
  u0=Math.max(0,Math.floor(u0)-2);v0=Math.max(0,Math.floor(v0)-2);u1=Math.min(src.w,Math.ceil(u1)+2);v1=Math.min(src.h,Math.ceil(v1)+2);
  if(u1>u0&&v1>v0){
   const per=s/TILE/px,k=Math.min(1/Math.min(1,per),1/per,2600/Math.max(u1-u0,v1-v0)),rw=Math.max(1,Math.round((u1-u0)*Math.min(1,k))),rh=Math.max(1,Math.round((v1-v0)*Math.min(1,k)));
   const im=await src.region(u0,v0,u1,v1,rw,rh),S32=im.data,kx=rw/(u1-u0),ky=rh/(v1-v0),cv=canvas(W,H),g=cv.getContext('2d'),out=g.createImageData(W,H),O=out.data;
   for(let y=0;y<H;y++){const j=Math.floor(y/G),fy=(y%G+.5)/G;for(let x=0;x<W;x++){const i=Math.floor(x/G),fx=(x%G+.5)/G,q=j*gw+i;
     const u=(gx[q]*(1-fx)+gx[q+1]*fx)*(1-fy)+(gx[q+gw]*(1-fx)+gx[q+gw+1]*fx)*fy,v=(gy[q]*(1-fx)+gy[q+1]*fx)*(1-fy)+(gy[q+gw]*(1-fx)+gy[q+gw+1]*fx)*fy;
     if(!(u>=0&&v>=0&&u<src.w&&v<src.h))continue;
     const X=(u-u0)*kx-.5,Y=(v-v0)*ky-.5,xa=Math.max(0,Math.min(rw-1,Math.floor(X))),ya=Math.max(0,Math.min(rh-1,Math.floor(Y))),xb=Math.min(rw-1,xa+1),yb=Math.min(rh-1,ya+1),tx=Math.max(0,Math.min(1,X-xa)),ty=Math.max(0,Math.min(1,Y-ya));
     const A=(ya*rw+xa)*4,Bq=(ya*rw+xb)*4,Cq=(yb*rw+xa)*4,Dq=(yb*rw+xb)*4,wa=(1-tx)*(1-ty),wb=tx*(1-ty),wc=(1-tx)*ty,wd=tx*ty,o=(y*W+x)*4;
     const aa=S32[A+3]*wa,ab=S32[Bq+3]*wb,ac=S32[Cq+3]*wc,ad=S32[Dq+3]*wd,al=aa+ab+ac+ad;if(al<1)continue; // weight by alpha so empty edges don't darken
     for(let c=0;c<3;c++)O[o+c]=(S32[A+c]*aa+S32[Bq+c]*ab+S32[Cq+c]*ac+S32[Dq+c]*ad)/al;O[o+3]=al}}
   g.putImageData(out,0,0);
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){let any=false;for(let y=0;y<TILE&&!any;y+=3)for(let x=0;x<TILE;x+=3)if(O[((j*TILE+y)*W+i*TILE+x)*4+3]){any=true;break}
    if(any){const t=canvas(TILE,TILE);t.getContext('2d').drawImage(cv,-i*TILE,-j*TILE);await keepTile(t,z,bx0+i,by0+j);t.width=0}}
   cv.width=0}
  tell(++done/total*.9);await new Promise(r=>setTimeout(r))}
 for(let q=z-1;q>=z0;q--){const[a,b,c,d]=rg(q);for(let y=b;y<=d;y++)for(let x=a;x<=c;x++){const t=canvas(TILE,TILE),g=t.getContext('2d');let any=false;g.imageSmoothingQuality='high';
   for(const[i,j]of[[0,0],[1,0],[0,1],[1,1]]){const k=`${q+1}/${2*x+i}/${2*y+j}`;if(!have.has(k))continue;any=true;const u=URL.createObjectURL(await pull('tiles',id+'/'+k)),im=new Image;im.src=u;await im.decode();g.drawImage(im,i*TILE/2,j*TILE/2,TILE/2,TILE/2);URL.revokeObjectURL(u)}
   if(any)await keepTile(t,q,x,y);t.width=0}}
 const[w,so]=toLL([X0,Y0]),[e,n]=toLL([X1,Y1]);tell(1);
 await keep({id,name,kind:'raster',bounds:[w,so,e,n],z0,z1:z,size,info,made:Date.now()});
 }catch(e){wipe('tiles',IDBKeyRange.bound(id+'/',id+'/\uffff')).catch(()=>{});if(e?.name==='QuotaExceededError')throw new Say('There isn’t enough storage for this map. Delete another imported map and try again.');throw e}
}

/* ---------- pictures ---------- */
async function picture(blob){const u=URL.createObjectURL(blob),im=new Image;im.src=u;try{await im.decode()}catch{throw new Say('This picture couldn’t be opened.')}
 return{w:im.naturalWidth,h:im.naturalHeight,el:im,async region(a,b,c,d,W,H){const cv=canvas(W,H),g=cv.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(im,a,b,c-a,d-b,0,0,W,H);const r=g.getImageData(0,0,W,H);cv.width=0;return r}}}

/* ---------- GeoPDF ---------- */
async function pdf(buf){
 await js('lib/pdf-lib.min.js');const lib=await import(new URL('lib/pdf.js',document.baseURI).href);lib.GlobalWorkerOptions.workerSrc=new URL('lib/pdf.worker.js',document.baseURI).href;
 let doc;try{doc=await lib.getDocument({data:buf.slice(0),isEvalSupported:false}).promise}catch(e){throw new Say(e.name==='PasswordException'?'This PDF is locked with a password.':'This PDF couldn’t be opened.')}
 let geo=null,n=1;try{const L=PDFLib,d=await L.PDFDocument.load(buf,{ignoreEncryption:true,updateMetadata:false}),pp=d.getPages();for(let i=0;i<pp.length&&i<20&&!geo;i++){geo=await pdfGeo(pp[i].node,d.context,L);if(geo)n=i+1}}catch(e){console.warn('georeference',e)}
 const page=await doc.getPage(n),v1=page.getViewport({scale:1}),sc=Math.min(200/72,9000/Math.max(v1.width,v1.height)),vp=page.getViewport({scale:sc}),k=Math.max(1,1000/Math.max(vp.width,vp.height)),V=page.getViewport({scale:sc*Math.min(k,8)});
 const src={w:V.width,h:V.height,async region(a,b,c,d,W,H){const cv=canvas(W,H),g=cv.getContext('2d',{willReadFrequently:true}),f=W/(c-a),fy=H/(d-b);
  await page.render({canvas:cv,canvasContext:g,viewport:V,transform:[f,0,0,fy,-a*f,-b*fy],background:'#fff'}).promise;const r=g.getImageData(0,0,W,H);cv.width=0;return r}};
 if(geo)place2(src,affine(geo.pairs.map(([p,q])=>[V.convertToViewportPoint(...p),q])),geo.P);return{src,geo}}
async function pdfGeo(node,ctx,L){
 const val=o=>{o=o instanceof L.PDFRef?ctx.lookup(o):o;if(o instanceof L.PDFDict)return Object.fromEntries([...o.entries()].map(([k,v])=>[k.toString().slice(1),k.toString()==='/Parent'?0:val(v)]));if(o instanceof L.PDFArray)return o.asArray().map(val);if(o instanceof L.PDFNumber)return o.asNumber();if(o instanceof L.PDFName)return o.toString().slice(1);if(o?.decodeText)return o.decodeText();return o};
 const get=k=>{const o=node.get(L.PDFName.of(k));return o&&val(o)};
 // ISO 32000 style: the largest map frame with a geographic measure
 let best=null;for(const v of[].concat(get('VP')||[])){const M=v.Measure;if(M?.Subtype!=='GEO'||!M.GPTS)continue;const b=v.BBox,A=Math.abs((b[2]-b[0])*(b[3]-b[1]));if(!best||A>best.A)best={A,b,M}}
 if(best){const{b,M}=best,l=M.LPTS||[0,0,0,1,1,1,1,0],G=M.GCS||{};let P=null,nm='GeoPDF';
  if(G.EPSG)try{const c=await crsOf(G.EPSG);P=lin(c.def);nm=c.name}catch{}
  if(!P&&G.WKT)try{P=lin(G.WKT);nm=G.WKT.match(/"([^"]+)"/)?.[1].replace(/_/g,' ')||nm}catch(e){console.warn(e)}
  P??=lin('+proj=longlat +datum=WGS84');const pairs=[];for(let i=0;i+1<l.length&&i+1<M.GPTS.length;i+=2)pairs.push([[b[0]+l[i]*(b[2]-b[0]),b[1]+l[i+1]*(b[3]-b[1])],P.own([M.GPTS[i+1],M.GPTS[i]])]);
  if(pairs.length>2)return{pairs,P,nm}}
 // OGC best-practice style (TerraGo)
 for(const D of[].concat(get('LGIDict')||[]).flat()){if(!D?.Projection)continue;const p=D.Projection,num=o=>typeof o==='string'?/[°d]/i.test(o)?NaN:+o:+o||0,ds={WGE:'+datum=WGS84',WGD:'+ellps=WGS72 +towgs84=0,0,4.5,0,0,.554,.2263',NAR:'+ellps=GRS80 +towgs84=0,0,0',NAS:'+ellps=clrk66 +towgs84=-8,160,176',NAX:'+ellps=clrk66 +towgs84=-8,160,176'},dk=typeof p.Datum==='string'?p.Datum:'WGE',dat=ds[dk]||ds[dk.slice(0,3)]||ds.WGE;
  const ll=`+lat_0=${num(p.OriginLatitude)} +lon_0=${num(p.CentralMeridian)} +x_0=${num(p.FalseEasting)} +y_0=${num(p.FalseNorthing)} +units=m`,def={GEOGRAPHIC:`+proj=longlat ${dat}`,UT:`+proj=utm +zone=${num(p.Zone)}${p.Hemisphere==='S'?' +south':''} ${dat} +units=m`,TC:`+proj=tmerc +k=${num(p.ScaleFactor)||1} ${ll} ${dat}`,LE:`+proj=lcc +lat_1=${num(p.StandardParallelOne)} +lat_2=${num(p.StandardParallelTwo)} ${ll} ${dat}`,AC:`+proj=aea +lat_1=${num(p.StandardParallelOne)} +lat_2=${num(p.StandardParallelTwo)} ${ll} ${dat}`,MC:`+proj=merc ${ll} ${dat}`}[p.ProjectionType];
  if(!def)continue;const P=lin(def);let pairs;
  if(D.CTM){const c=D.CTM.map(Number),f=([x,y])=>[c[0]*x+c[2]*y+c[4],c[1]*x+c[3]*y+c[5]];pairs=[[0,0],[1000,0],[0,1000]].map(q=>[q,f(q)])}
  else if(D.Registration?.length>2)pairs=D.Registration.map(r=>r.map(Number)).map(r=>[[r[0],r[1]],[r[2],r[3]]]);
  if(pairs)return{pairs,P,nm:D.Description||'GeoPDF'}}
 return null}

/* ---------- GeoTIFF ---------- */
async function tiff(blob,world){
 await js('lib/geotiff.js');let T,im;try{T=await GeoTIFF.fromBlob(blob);im=await T.getImage()}catch{throw new Say('This TIFF couldn’t be opened.')}
 const w=im.getWidth(),h=im.getHeight(),d=im.getFileDirectory?.()||im.fileDirectory,tag=k=>{try{return d.getValue?d.getValue(k):d[k]}catch{}},K=im.getGeoKeys?.()||{},levels=[im];
 for(let i=1,n=await T.getImageCount();i<n;i++){const x=await T.getImage(i);const xd=x.fileDirectory,sub=xd?.getValue?xd.getValue('NewSubfileType'):xd?.NewSubfileType;if(sub&1&&!(sub&4))levels.push(x)}
 const spp=im.getSamplesPerPixel(),pi=tag('PhotometricInterpretation'),nod=im.getGDALNoData?.(),plain=[2,3,5,6,8].includes(pi)&&(tag('BitsPerSample')?.[0]??8)<=8||(pi<2&&spp<=2&&(tag('BitsPerSample')?.[0]??8)<=8);
 let lo,hi,info='GeoTIFF';
 if(!plain){const q=levels.at(-1),W=Math.min(400,q.getWidth()),r=await q.readRasters({samples:[0],width:W,height:Math.max(1,Math.round(W*q.getHeight()/q.getWidth())),interleave:true}),a=[...r].filter(v=>isFinite(v)&&v!==nod&&v>-1e30).sort((x,y)=>x-y);if(!a.length)throw new Say('This TIFF holds no data.');lo=a[Math.floor(a.length*.01)];hi=a[Math.ceil(a.length*.99)-1];if(hi<=lo)hi=lo+1;info=`Grid coloured from ${nf(lo,1)} to ${nf(hi,1)}`}
 const hyp=[[62,124,84],[150,186,120],[226,216,150],[201,150,95],[150,100,76],[245,245,245]];
 const src={w,h,async region(a,b,c,e,W,H){
  let L=im;for(const x of levels)if(x.getWidth()/w*(c-a)>=W*.95&&x.getWidth()<L.getWidth())L=x;const f=L.getWidth()/w,g=L.getHeight()/h,window=[Math.floor(a*f),Math.floor(b*g),Math.min(L.getWidth(),Math.ceil(c*f)),Math.min(L.getHeight(),Math.ceil(e*g))],out=new ImageData(W,H),O=out.data;
  if(plain){const hasA=pi===2&&spp===4,r=hasA?await L.readRasters({window,width:W,height:H,interleave:true,resampleMethod:'bilinear'}):await L.readRGB({window,width:W,height:H,interleave:true,resampleMethod:pi===3?'nearest':'bilinear'}),n=hasA?4:3;for(let i=0,j=0;j<O.length;i+=n,j+=4){O[j]=r[i];O[j+1]=r[i+1];O[j+2]=r[i+2];O[j+3]=hasA?r[i+3]:nod!=null&&r[i]===nod&&r[i+1]===nod&&r[i+2]===nod?0:255}}
  else{const r=await L.readRasters({window,samples:[0],width:W,height:H,interleave:true});for(let i=0;i<r.length;i++){const v=r[i];if(!isFinite(v)||v===nod||v<-1e30)continue;const t=Math.max(0,Math.min(.9999,(v-lo)/(hi-lo)))*(hyp.length-1),k=Math.floor(t),q=t-k,j=i*4;for(let c=0;c<3;c++)O[j+c]=hyp[k][c]*(1-q)+hyp[k+1][c]*q;O[j+3]=255}}
  return out}};
 const mt=tag('ModelTransformation'),ps=tag('ModelPixelScale'),tp=tag('ModelTiepoint'),half=K.GTRasterTypeGeoKey===2?.5:0;let t=world?.t;
 if(mt?.length)t=[mt[0],mt[1],mt[3],mt[4],mt[5],mt[7]];else if(ps?.length&&tp?.length)t=[ps[0],0,tp[3]-tp[0]*ps[0],0,-ps[1],tp[4]+tp[1]*ps[1]];else if(tp?.length>=18){const p=[];for(let i=0;i<tp.length;i+=6)p.push([[tp[i],tp[i+1]],[tp[i+3],tp[i+4]]]);t=affine(p)}
 if(!t)return{src,info};if(half&&!world)t=[t[0],t[1],t[2]-half*(t[0]+t[1]),t[3],t[4],t[5]-half*(t[3]+t[4])];
 const code=[K.ProjectedCSTypeGeoKey,K.GeographicTypeGeoKey].find(c=>c>0&&c<32767);let c=null;if(code)c=await crsOf(code);else if(world?.crs)c=world.crs;else c=guess(t,w,h)||await askCRS();
 place2(src,t,lin(c.def));return{src,geo:1,info:info+', '+c.name}}
const guess=(t,w,h)=>{const a=app(t,[0,0]),b=app(t,[w,h]);return[a,b].every(p=>Math.abs(p[0])<=360&&Math.abs(p[1])<=90)?{name:'WGS 84',def:'+proj=longlat +datum=WGS84'}:null};
function askCRS(){return new Promise((ok,no)=>{$('busy').hidden=true;showCard(`<h2>Which coordinate system?</h2><p>This file has positions but doesn’t say which system they use. Enter its EPSG code, such as 32188 for MTM zone 8 or 26918 for UTM zone 18 (NAD83).</p><input class="f" id="ec" inputmode="numeric" aria-label="EPSG code" style="margin-top:10px"><p class="er" id="em" role="alert"></p><button class="go" id="eg">Use this system</button>`);
 $('card').querySelector('.x').onclick=()=>{$('card').hidden=true;no(new Say('Import cancelled.'))};$('eg').onclick=async()=>{try{const c=await crsOf($('ec').value.replace(/\D/g,''));$('card').hidden=true;$('busy').hidden=false;ok(c)}catch(e){$('em').textContent=e.message}}})}

/* ---------- KML, GPX, GeoJSON ---------- */
const kids=(e,n)=>[...e.getElementsByTagNameNS('*',n)],txt=(e,n)=>kids(e,n)[0]?.textContent.trim()||'';
const xml=s=>{const d=new DOMParser().parseFromString(s,'text/xml');if(d.getElementsByTagName('parsererror').length)throw new Say('This file is damaged and couldn’t be read.');return d};
const okLL=p=>isFinite(p[0])&&isFinite(p[1])&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
const own=(e,n)=>[...e.children].find(c=>c.localName===n)?.textContent.trim()||'';
function readGpx(d){const P=e=>{const el=own(e,'ele'),t=Date.parse(own(e,'time'));return[+e.getAttribute('lon'),+e.getAttribute('lat'),el!==''&&isFinite(+el)?+el:null,t||null]},f=[];
 for(const w of kids(d,'wpt')){const p=P(w);if(okLL(p))f.push({kind:'wp',name:own(w,'name')||'Waypoint',note:own(w,'desc')||own(w,'cmt'),ll:p.slice(0,2),ele:p[2],made:p[3]})}
 for(const t of kids(d,'trk')){const pts=kids(t,'trkseg').map(s=>kids(s,'trkpt').map(P).filter(okLL)).filter(s=>s.length>1);if(pts.length)f.push({kind:'trk',name:own(t,'name')||'Track',note:own(t,'desc'),pts,made:pts[0][0][3]})}
 for(const t of kids(d,'rte')){const s=kids(t,'rtept').map(P).filter(okLL);if(s.length>1)f.push({kind:'trk',name:own(t,'name')||'Route',note:own(t,'desc'),pts:[s]})}return{f,poly:[]}}
function readKml(d){const cs=e=>txt(e,'coordinates').split(/\s+/).filter(Boolean).map(s=>s.split(',').map(Number)).filter(okLL),f=[],poly=[];
 for(const p of kids(d,'Placemark')){const name=own(p,'name'),note=own(p,'description').replace(/<[^>]+>/g,' ').trim().slice(0,2000);
  for(const g of kids(p,'Point')){const c=cs(g)[0];if(c)f.push({kind:'wp',name:name||'Waypoint',note,ll:c.slice(0,2),ele:c[2]||null})}
  const L=kids(p,'LineString').map(cs).filter(s=>s.length>1).map(s=>s.map(c=>[c[0],c[1],c[2]||null,null]));if(L.length)f.push({kind:'trk',name:name||'Track',note,pts:L});
  for(const g of kids(p,'Polygon')){const r=kids(g,'LinearRing').map(cs).filter(s=>s.length>3).map(s=>s.map(c=>c.slice(0,2)));if(r.length)poly.push({type:'Feature',properties:{n:name},geometry:{type:'Polygon',coordinates:r}})}}return{f,poly}}
function readJson(j){const f=[],poly=[],go=(g,p={})=>{if(!g)return;const n=String(p.name??p.NAME??p.nom??p.title??''),wp=c=>okLL(c)&&f.push({kind:'wp',name:n||'Waypoint',note:'',ll:c.slice(0,2),ele:c[2]??null}),tr=L=>f.push({kind:'trk',name:n||'Track',note:'',pts:L.map(s=>s.filter(okLL).map(c=>[c[0],c[1],c[2]??null,null]))});
  ({FeatureCollection:()=>g.features.forEach(x=>go(x)),Feature:()=>go(g.geometry,g.properties||{}),GeometryCollection:()=>g.geometries.forEach(x=>go(x,p)),Point:()=>wp(g.coordinates),MultiPoint:()=>g.coordinates.forEach(wp),LineString:()=>tr([g.coordinates]),MultiLineString:()=>tr(g.coordinates),Polygon:()=>poly.push({type:'Feature',properties:{n},geometry:g}),MultiPolygon:()=>poly.push({type:'Feature',properties:{n},geometry:g})}[g.type]||(()=>{throw new Say('This isn’t a GeoJSON file.')}))()};go(j);
 const c=(poly[0]?.geometry.coordinates.flat(9))||[];if(Math.abs(c[0])>180||Math.abs(c[1])>90||(!f.length&&!poly.length&&JSON.stringify(j).length>200))throw new Say('This GeoJSON doesn’t use longitude and latitude. Re-export it in WGS 84 (EPSG:4326).');return{f,poly}}
async function addFeatures({f,poly},name){
 if(!f.length&&!poly.length)return false;
 if(f.length<=400&&!poly.length||f.length&&f.length<=400){for(const x of f)await save({id:uid(),col:x.kind==='wp'?COL[0]:COL[1],...x,made:x.made||Date.now()},true);f=[]}
 const feats=[...poly,...f.map(x=>x.kind==='wp'?pt(...x.ll,{n:x.name}):{type:'Feature',properties:{n:x.name},geometry:{type:'MultiLineString',coordinates:x.pts.map(s=>s.map(p=>[p[0],p[1]]))}})];
 if(feats.length){const b=new maplibregl.LngLatBounds();const w=a=>typeof a[0]==='number'?b.extend([a[0],a[1]]):a.forEach(w);feats.forEach(q=>w(q.geometry.coordinates));const data={type:'FeatureCollection',features:feats};
  await keep({id:'imp-'+uid(),name,kind:'vector',data,bounds:b.toArray().flat(),size:JSON.stringify(data).length,info:nf(feats.length)+' shapes',made:Date.now()})}
 return true}
async function overlays(d,files,name,tell){ // KMZ picture overlays, joined into one map when they are tiles of a sheet
 const G=kids(d,'GroundOverlay').filter(g=>kids(g,'LatLonBox').length||kids(g,'LatLonQuad').length);if(!G.length)return false;const parts=[];
 for(const g of G.slice(0,150)){const href=decodeURIComponent(txt(kids(g,'Icon')[0]||g,'href')),k=Object.keys(files).find(f=>f===href||f.endsWith('/'+href)||f.split('/').pop()===href.split('/').pop());if(!k)continue;
  const p=await picture(new Blob([files[k]]));let q;const Q=kids(g,'LatLonQuad')[0];
  if(Q)q=txt(Q,'coordinates').split(/\s+/).map(s=>s.split(',').map(Number)).slice(0,4);
  else{const b=kids(g,'LatLonBox')[0],[n,s,e,w]=['north','south','east','west'].map(x=>+txt(b,x)),r=rad(+txt(b,'rotation')||0),cx=(e+w)/2,cy=(n+s)/2,cos=Math.cos(rad(cy));q=[[w,s],[e,s],[e,n],[w,n]].map(([x,y])=>{const X=(x-cx)*cos,Y=y-cy;return[cx+(X*Math.cos(r)-Y*Math.sin(r))/cos,cy+X*Math.sin(r)+Y*Math.cos(r)]})}
  if(!q.every(okLL))continue;place2(p,affine([[[0,p.h],q[0]],[[p.w,p.h],q[1]],[[p.w,0],q[2]],[[0,0],q[3]]]),{f:x=>x,i:x=>x});parts.push(p)}
 if(!parts.length)throw new Say('The pictures this KMZ points to aren’t inside it.');
 if(parts.length===1){await cutTiles(parts[0],name,'KMZ overlay',tell);return true}
 let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0,res=1/0;for(const p of parts){for(const c of[[0,0],[p.w,0],[0,p.h],[p.w,p.h]]){const[x,y]=p.inv(c);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}const a=p.inv([0,0]),b=p.inv([p.w,0]);res=Math.min(res,Math.hypot(a[0]-b[0],a[1]-b[1])/p.w)}
 res=Math.max(res,(x1-x0)/16000);const all={w:(x1-x0)/res,h:(y1-y0)/res,async region(a,b,c,d,W,H){const cv=canvas(W,H),g=cv.getContext('2d',{willReadFrequently:true});for(const p of parts){const o=p.inv([0,0]),i=p.inv([1,0]),j=p.inv([0,1]),X=q=>((q[0]-x0)/res-a)*W/(c-a),Y=q=>((y1-q[1])/res-b)*H/(d-b);g.setTransform(X(i)-X(o),Y(i)-Y(o),X(j)-X(o),Y(j)-Y(o),X(o),Y(o));g.drawImage(p.el,0,0)}const r=g.getImageData(0,0,W,H);cv.width=0;return r}};
 place2(all,[res,0,x0,0,-res,y1],{f:x=>x,i:x=>x});await cutTiles(all,name,'KMZ overlay',tell);return true}

/* ---------- matching a scan by hand ---------- */
async function georef(src,name){
 const cv=await(async()=>{const k=Math.min(1,3000/Math.max(src.w,src.h)),c=canvas(Math.round(src.w*k),Math.round(src.h*k)),im=await src.region(0,0,src.w,src.h,c.width,c.height);c.getContext('2d').putImageData(im,0,0);return c})();
 location.hash='map';$('page').hidden=true;hideSheet();closeSearch();$('card').hidden=true;panel='';mode='geo';document.body.classList.add('geo');$('geo').hidden=false;map.resize();
 $('geo').innerHTML='<div id="gImg"></div><i class="ch"></i><div id="gBar"></div>';
 // the picture sits on a small second map, 0.1° wide, so it pans and pinches like any other
 const D=.1/cv.width,W=.1,H=D*cv.height,pairs=[],u=URL.createObjectURL(await new Promise(r=>cv.toBlob(r,'image/jpeg',.9))),m2=new maplibregl.Map({container:'gImg',attributionControl:false,dragRotate:false,pitchWithRotate:false,maxZoom:20,bounds:[[0,-H/2],[W,H/2]],style:{version:8,sources:{i:{type:'image',url:u,coordinates:[[0,H/2],[W,H/2],[W,-H/2],[0,-H/2]]},p:{type:'geojson',data:empty}},layers:[{id:'b',type:'background',paint:{'background-color':'#33444c'}},{id:'i',type:'raster',source:'i'},{id:'p',type:'circle',source:'p',paint:{'circle-radius':6,'circle-color':'#e0245e','circle-stroke-color':'#fff','circle-stroke-width':2}}]}});
 m2.touchZoomRotate.disableRotation();self.atlasPic=m2;
 const px=()=>{const c=m2.getCenter();return[c.lng/W*src.w,(H/2-c.lat)/H*src.h]},back=([x,y])=>[x/src.w*W,H/2-y/src.h*H];
 return new Promise((ok,no)=>{
  const end=()=>{mode='';document.body.classList.remove('geo');$('geo').hidden=true;$('geo').innerHTML='';m2.remove();URL.revokeObjectURL(u);map.getSource('draw').setData(empty);map.resize()};
  const err=()=>{const t=affine(pairs.map(p=>[p[0],toM(p[1])]));const e=pairs.map(p=>dist(toLL(app(t,p[0])),p[1]));return Math.sqrt(e.reduce((s,x)=>s+x*x,0)/e.length)};
  const draw=msg=>{let s=pairs.length<2?`Put the same spot under both crosses, then tap Match. ${pairs.length} of at least 2.`:pairs.length<4?`${pairs.length} points. Three spread toward the corners is better; a fourth shows the error.`:'';if(pairs.length>3)try{s=`${pairs.length} points, average error ${kmm(err())}.`}catch(e){s=e.message}
   $('gBar').innerHTML=`<p role="status">${esc(msg||s)}</p><input class="f" id="gC" placeholder="Or type the map’s coordinates here" aria-label="Coordinates of the point"><div class="acts"><button class="go" id="gM">Match</button><button class="go alt" id="gU"${pairs.length?'':' disabled'}>Undo</button><button class="go alt" id="gX">Cancel</button><button class="go" id="gD"${pairs.length>1?'':' disabled'}>Finish</button></div>`;
   map.getSource('draw').setData(fc(pairs,p=>pt(...p[1],{})));m2.getSource('p')?.setData(fc(pairs,p=>pt(...back(p[0]),{})));
   $('gM').onclick=()=>{const v=$('gC').value.trim(),ll=v?parseLL(v):map.getCenter().wrap().toArray(),p=px();if(!ll)return draw('Those coordinates couldn’t be read. Try 45.5, -73.6 or 18T 611000 5040000.');if(p[0]<0||p[1]<0||p[0]>src.w||p[1]>src.h)return draw('The top cross is outside the picture.');if(pairs.some(q=>Math.hypot(q[0][0]-p[0],q[0][1]-p[1])<Math.max(src.w,src.h)/50))return draw('That’s too close to another point. Pick one further away.');pairs.push([p,ll]);draw()};
   $('gU').onclick=()=>{pairs.pop();draw()};$('gX').onclick=()=>{end();no(new Say('Import cancelled.'))};
   $('gD').onclick=()=>{let t;try{t=affine(pairs.map(p=>[p[0],toM(p[1])]))}catch(e){return draw(e.message)}const e=pairs.length>3?`, error about ${kmm(err())}`:'';place2(src,t,MERC);end();ok(`Matched by hand, ${pairs.length} points${e}`)}};
  draw()})}

/* ---------- choosing files ---------- */
function pickFiles(){$('file').value='';$('file').click()}
async function importFiles(list){
 const files=[...list],ext=f=>f.name.split('.').pop().toLowerCase(),isW=f=>/^(tfw|jgw|pgw|wld|jpgw|pngw|tifw)$/.test(ext(f)),side=files.filter(f=>isW(f)||ext(f)==='prj');
 const tell=p=>{$('busyBar').style.width=p*100+'%'};
 for(const f of files.filter(f=>!side.includes(f))){
  const name=f.name.replace(/\.[^.]+$/,'');$('busy').hidden=false;$('busyT').textContent='Importing '+f.name;tell(0);
  try{
   const head=new Uint8Array(await f.slice(0,1024).arrayBuffer()),is=(...b)=>b.every((v,i)=>head[i]===v),str=new TextDecoder().decode(head);
   const stem=side.filter(s=>s.name.replace(/\.[^.]+$/,'')===name||side.length<3),wf=stem.find(isW),prj=stem.find(s=>ext(s)==='prj');let world=null;
   if(wf){const v=(await wf.text()).trim().split(/\s+/).map(s=>+s.replace(',','.'));if(v.length>=6&&v.every(isFinite)){const[a,d,b,e,c,q]=v;world={t:[a,b,c-(a+b)/2,d,e,q-(d+e)/2]};if(prj)world.crs={name:prj.name,def:await prj.text()}}}
   if(is(0x50,0x4b)){await js('lib/fflate.js');const z=fflate.unzipSync(new Uint8Array(await f.arrayBuffer())),k=Object.keys(z).find(n=>/(^|\/)doc\.kml$/i.test(n))||Object.keys(z).find(n=>/\.kml$/i.test(n));if(!k)throw new Say(Object.keys(z).some(n=>/\.shp$/i.test(n))?'Shapefiles aren’t supported. Export it as GeoJSON or KML.':'This zip has no map inside.');
    const d=xml(new TextDecoder().decode(z[k])),a=await overlays(d,z,name,tell),b=await addFeatures(readKml(d),name);if(!a&&!b)throw new Say('This KMZ only links to maps online, so there’s nothing to import.')}
   else if(str.includes('%PDF')){const{src,geo}=await pdf(await f.arrayBuffer());let info=geo&&'GeoPDF, '+geo.nm;if(!geo){$('busy').hidden=true;toast('This PDF has no position in it, so match it by hand.');info=await georef(src,name);$('busy').hidden=false}await cutTiles(src,name,info,tell)}
   else if(is(0x49,0x49,42)||is(0x4d,0x4d,0,42)||is(0x49,0x49,43)||is(0x4d,0x4d,0,43)){const t=await tiff(f,world);if(!t.geo){$('busy').hidden=true;toast('This TIFF has no position in it, so match it by hand.');t.info=await georef(t.src,name);$('busy').hidden=false}await cutTiles(t.src,name,t.info,tell)}
   else if(is(0xff,0xd8)||is(0x89,0x50)||str.startsWith('RIFF')||/^image\//.test(f.type)){const src=await picture(f);let info;if(world){const c=world.crs||guess(world.t,src.w,src.h)||await askCRS();place2(src,world.t,lin(c.def));info='Picture with world file'}else{$('busy').hidden=true;info=await georef(src,name);$('busy').hidden=false}await cutTiles(src,name,info,tell)}
   else{const s=await f.text();let r;if(/<gpx[\s>]/i.test(s))r=readGpx(xml(s));else if(/<kml[\s>]/i.test(s))r=readKml(xml(s));else if(/^\s*[{[]/.test(s)){let j;try{j=JSON.parse(s)}catch{throw new Say('This file is damaged and couldn’t be read.')}r=readJson(j)}else throw new Say('This type of file isn’t supported. Use GeoPDF, GeoTIFF, KMZ, KML, GPX, GeoJSON or a picture.');
    if(!await addFeatures(r,name))throw new Say('There’s nothing to show in this file.');const L=r.f.filter(x=>x);if(!r.poly.length&&L.length<=400){const b=new maplibregl.LngLatBounds();L.forEach(x=>x.ll?b.extend(x.ll):x.pts.flat().forEach(p=>b.extend([p[0],p[1]])));location.hash='map';$('page').hidden=true;map.fitBounds(b,{padding:60,maxZoom:14,duration:calm?0:1000});toast(`Added ${L.length} item${L.length>1?'s':''} from ${f.name}.`)}}
  }catch(e){console.warn('import',e);toast(e instanceof Say?e.message:`${f.name} couldn’t be imported. The file may be damaged or too large.`)}
  $('busy').hidden=true;
 }
}
$('file').onchange=e=>importFiles(e.target.files);
