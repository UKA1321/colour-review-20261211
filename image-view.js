'use strict';
const element = id => document.getElementById(id);
const labels = {raw:'未校原图',ref:'取色参考图',new:'本次校色结果',truth:'同帧人工图',pose:'同姿势模特底图'};
let ready=false, sequence=0;
function toggleZoom(){
  if(!ready)return;
  const full=element('stage').classList.toggle('native');
  element('zoom').textContent=full?'整图':'原尺寸 1:1';
}
element('zoom').addEventListener('click',toggleZoom);
element('photo').addEventListener('click',toggleZoom);
const database=fetch('./data.json').then(response=>{if(!response.ok)throw Error();return response.json()});
async function openImage(){
  const current=++sequence;
  ready=false;
  const displayed=element('photo'),button=element('zoom'),status=element('status'),download=element('download');
  button.disabled=true;button.textContent='原尺寸 1:1';element('stage').classList.remove('native');
  displayed.hidden=true;download.hidden=true;status.textContent='正在读取图片…';
  try{
    const db=await database;if(current!==sequence)return;
    const [id,role]=location.hash.slice(1).split('/');
    const row=db.rows.find(item=>item.id===id),asset=db.media[row?.paths[role]];
    if(!asset||!Object.hasOwn(labels,role))throw Error();
    const name=row.sku+' · '+row.view+' · '+labels[role];
    document.title=name;element('caption').textContent=name;displayed.alt=name;
    element('back').href='./#'+row.id;
    download.href=asset.full;download.hidden=false;
    displayed.src=asset.preview;displayed.hidden=false;status.textContent='已显示整图预览，正在加载原尺寸…';
    const native=new Image();native.referrerPolicy='no-referrer';native.src=asset.full;
    await native.decode();if(current!==sequence)return;
    if(native.naturalWidth!==asset.width||native.naturalHeight!==asset.height)throw Error();
    displayed.referrerPolicy='no-referrer';displayed.src=native.src;
    ready=true;button.disabled=false;status.textContent=asset.width+' × '+asset.height+' 原始像素';
  }catch{
    if(current!==sequence)return;status.textContent=download.hidden?'找不到这张图片。':'原尺寸图片加载失败，可刷新或下载后查看。';
  }
}
addEventListener('hashchange',openImage);
openImage();
