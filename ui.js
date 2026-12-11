'use strict';
const $=id=>document.getElementById(id);
const dom=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const roles={raw:'未校原图',new:'本次校色结果',ref:'取色参考图',truth:'同帧人工图 · 评分用',pose:'同姿势模特底图'};
const fmt=n=>n==null?'—':n.toFixed(2);
let database,views,row,mode='side',zoom=0,center,activePoint,posePoint,pointIndex=0,inkIndex=0,areaIndex=0,marks=[],panels=[],images=new Map(),token=0;
function options(sel,values){sel.replaceChildren(...values.map(v=>{const o=dom('option',v[1]);o.value=v[0];return o}))}
function photoPage(r,role){return 'image.html#'+encodeURIComponent(r.id)+'/'+role}
function file(role){return role==='pairs'?row.paths.pairs:photoPage(row,role)}
function imageFor(role,native){
 const asset=database.media[row.paths[role]],url=native?asset.full:asset.preview;
 if(!images.has(url)){
  const image=new Image();image.referrerPolicy='no-referrer';image.onload=draw;image.onerror=draw;
  images.set(url,image);image.src=url
 }
 return images.get(url)
}
function link(role,title){const a=dom('a',title||'打开大图 ↗');a.href=file(role);a.target='_blank';a.rel='noopener';return a}
function plan(role){
 const size=row.sizes[role]||row.size;
 if(!zoom)return {point:size.map(n=>n/2),size,fit:true};
 if(role==='pose')return {point:posePoint||size.map(n=>n/2),size,fit:!posePoint};
 if(role==='ref'&&!row.sameRef){
   if(activePoint)return {point:activePoint.b,size,fit:false};
   return {point:size.map(n=>n/2),size,fit:true}
 }
 const m=row.warp;
 if((role==='ref'||role==='truth')&&m){
   const [x,y]=center;return {point:m.map(v=>v[0]*x+v[1]*y+v[2]),size,fit:false}
 }
 if(role==='ref'||role==='truth')return {point:size.map(n=>n/2),size,fit:true};
 return {point:center,size,fit:false}
}
function draw(){
 if(!row)return;
 for(const panel of panels){
  const c=panel.canvas,role=panel.role,w=Math.max(2,Math.round(c.clientWidth*devicePixelRatio)),h=Math.max(2,Math.round(c.clientHeight*devicePixelRatio));
  if(c.width!==w)c.width=w;if(c.height!==h)c.height=h;
  const ctx=c.getContext('2d'),p=plan(role==='mix'?'raw':role),z=p.fit?Math.min(w/p.size[0],h/p.size[1]):zoom;
  const x=Math.round(w/2-z*p.point[0]),y=Math.round(h/2-z*p.point[1]);panel.scale=z;
  ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.imageSmoothingEnabled=p.fit||zoom<=1;
  const photo=k=>{const im=imageFor(k,!p.fit);if(im.complete&&im.naturalWidth)ctx.drawImage(im,x,y,z*p.size[0],z*p.size[1]);else{ctx.fillStyle='#46655d';ctx.font=(14*devicePixelRatio)+'px system-ui';ctx.fillText(im.complete?'载入失败，可打开大图':(p.fit?'正在载入预览…':'正在载入原尺寸图片…'),12*devicePixelRatio,28*devicePixelRatio)}};
  if(role==='mix'){
   photo('new');let split=w*Number($('slider').value)/100;ctx.save();ctx.beginPath();ctx.rect(0,0,split,h);ctx.clip();photo('raw');ctx.restore();ctx.fillStyle='white';ctx.fillRect(split-1,0,2,h);
  }else photo(role);
 }
}
function build(){
 panels=[];const board=$('board');board.replaceChildren();board.classList.toggle('single',mode!=='side');
 const all=mode==='side'?['raw','new','ref',...(row.paths.pose&&row.id.endsWith('-dual')?['pose']:[]),...(!row.sameRef&&row.paths.truth?['truth']:[])]:['mix'];
 for(const role of all){
  const fig=dom('figure'),cap=dom('figcaption');fig.dataset.role=role;
  cap.append(dom('span',role==='mix'?'左侧原图／右侧本次结果':(role==='ref'&&row.sameRef?'取色参考 · 同帧人工图':roles[role])),link(role==='mix'?'new':role));
  const c=dom('canvas');const panel={role,canvas:c,scale:1};panels.push(panel);
  c.setAttribute('aria-label',cap.firstChild.textContent);let drag=null;
  c.onpointerdown=e=>{if(!zoom||role==='pose'||role==='ref'&&!row.sameRef)return;c.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,...center]};
  c.onpointermove=e=>{if(!drag)return;let dx=(e.clientX-drag[0])*devicePixelRatio/panel.scale,dy=(e.clientY-drag[1])*devicePixelRatio/panel.scale;
    if((role==='truth'||role==='ref')&&row.warp){const [[a,b],[c,d]]=row.warp,det=a*d-b*c;if(Math.abs(det)>1e-8)[dx,dy]=[(d*dx-b*dy)/det,(a*dy-c*dx)/det]}
    activePoint=null;posePoint=null;center=[Math.max(0,Math.min(row.size[0]-1,drag[2]-dx)),Math.max(0,Math.min(row.size[1]-1,drag[3]-dy))];draw()};
  c.onlostpointercapture=()=>drag=null;fig.append(cap,c);board.append(fig)
 }
 $('slide-label').hidden=mode==='side';for(const k of ['side','split'])$(k).setAttribute('aria-pressed',String(mode===k));draw()
}
function show(r){
 token++;row=r;images.clear();activePoint=null;posePoint=null;pointIndex=0;inkIndex=0;areaIndex=0;marks=[];zoom=0;center=row.size.map(n=>n/2);mode='side';
 const el=$('case');el.value=row.id;
 $('points').textContent=fmt(row.seconds.autoPoints)+' 秒';$('paint').textContent=fmt(row.seconds.paint)+' 秒';$('time').textContent=fmt(row.seconds.fromLaunchToPNG)+' 秒';
 $('score').textContent=row.cloth?fmt(row.cloth.raw.p90)+' → '+fmt(row.cloth.new.p90):row.swatchText||'无法独立评分';
 $('target').hidden=!(row.cloth||row.inkSwatches);$('guard').hidden=!(row.guardPoint||row.sceneAreaColours);
 $('target').textContent=row.inkSwatches?'逐色看布料':'看色差位置';$('guard').textContent=row.sceneAreaColours?'逐区看肤色与背景':'看保护区';
 $('note').textContent=row.pattern+' · '+row.scene+' · '+row.size.join(' × ')+' 像素 · '+row.points+' 对取色点。';
 const detail=[row.sameRef?'人工同帧图同时参与取色，使用避开拟合点的位置核对布色。':row.cloth?'同帧人工图仅用于成图后评分。':'该样片没有可评分的同帧人工对照。'];
 if(row.cloth)detail.push('衣料中位 ΔE00 '+fmt(row.cloth.raw.median)+' → '+fmt(row.cloth.new.median)+'，'+row.cloth.new.above.toFixed(1)+'% 的测量位置超过 2.5。');
 if(row.guardPoint)detail.push(row.guardPoint.label+'的原片与结果抽样 P90 色差 '+fmt(row.guardPoint.p90)+'。');
 $('detail').textContent=row.qualityNote||detail.join(' ');build()
}
function fillChoices(id){
 let filtered=views.filter(r=>$('scene').value==='全部'||r.scene===$('scene').value);
 options($('case'),filtered.map(r=>[r.id,r.sku+' · '+r.view+' · '+r.scene]));
 if(filtered.length){show(filtered.find(r=>r.id===id)||filtered[0]);$('case').disabled=false}else{$('case').disabled=true;$('board').replaceChildren();$('detail').textContent='当前没有可显示的成图。'}
}
function route(){
 const id=location.hash.slice(1);
 const picked=views.find(r=>r.id===id);
 if(picked&&$('scene').value!=='全部'&&picked.scene!==$('scene').value)$('scene').value='全部';
 $('gallery').hidden=false;
 fillChoices(picked?.id||row?.id||database.start)
}
for(const id of ['side','split'])$(id).onclick=()=>{mode=id;build()};
for(const [id,z] of [['one',1],['two',2],['fit',0]])$(id).onclick=()=>{zoom=z;draw()};
function focus(xy,msg){center=xy;zoom=1;$('note').textContent=msg+' · 原片坐标 ('+xy.join(', ')+')';draw()}
$('target').onclick=()=>{
 posePoint=null;
 if(row.inkSwatches){const entries=Object.entries(row.inkSwatches);const [name,s]=entries[inkIndex++%entries.length];activePoint={b:s.referenceWitness};focus(s.witness,name+' · 原图、商品参考各自同色区域的代表点 · ΔE00 '+fmt(s.raw)+' → '+fmt(s.new));return}
 activePoint=null;focus(row.cloth.witness.xy,'衣料 P90 附近的实测位置，结果 ΔE00 '+fmt(row.cloth.witness.newDE))
};
$('guard').onclick=()=>{
 activePoint=null;
 if(row.sceneAreaColours){const labels={'skin-belly':'腹部','skin-thigh':'大腿','background-left':'左背景','background-right':'右背景'};const entries=Object.entries(row.sceneAreaColours);
  const [name,s]=entries[areaIndex++%entries.length];posePoint=s.posePoint;focus(s.point,labels[name]+' · 与姿势底图同部位的区域代表色 ΔE00 '+fmt(s.raw)+' → '+fmt(s.new));return}
 focus(row.guardPoint.point,row.guardPoint.label+'保护区')
};
$('pair').onclick=async()=>{const key=token;try{if(!marks.length){const resp=await fetch(file('pairs'));if(!resp.ok)throw Error();const json=await resp.json();if(key!==token)return;marks=Object.values(json).flat().filter(v=>v.accepted)}
 if(!marks.length)return;posePoint=null;activePoint=marks[pointIndex];pointIndex=(pointIndex+Math.max(1,Math.floor(marks.length/19)))%marks.length;mode='side';focus(activePoint.a,'本次采样，对应参考坐标 ('+activePoint.b.join(', ')+')');build()
 }catch{$('note').textContent='取色记录读取失败。'}};
$('slider').oninput=draw;$('scene').onchange=()=>{fillChoices();if(row)history.replaceState(null,'','#'+row.id)};
$('case').onchange=()=>location.hash=$('case').value;
for(const [id,step] of [['next',1],['prev',-1]])$(id).onclick=()=>{const e=$('case');let i=(e.selectedIndex+step+e.length)%e.length;location.hash=e.options[i].value};

addEventListener('hashchange',()=>{if(database)route()});addEventListener('resize',draw);
fetch('./data.json').then(r=>r.json()).then(d=>{
 database=d;views=d.rows;$('headline').textContent=d.title;
 const groups=['全部',...new Set(views.map(r=>r.scene))];options($('scene'),groups.map(t=>[t,t]));route()
}).catch(()=>{$('headline').textContent='成图对照读取失败，请重新载入。'});
