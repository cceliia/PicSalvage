// Local session. Only the selected File handles and image ranges are retained.
const thumbs=makeThumbnails(), chosen=new Set(), folderSupported='webkitdirectory' in $('folder');
let files=[],data=[],visible=[],page=0,filter='all',job=null,jobURL='',session=0,isExample=false;
const pageSize=40;
const formats={JPEG:'jpg',PNG:'png',GIF:'gif',WebP:'webp'};
const bytes=n=>{
 let u=0;while(n>=1024&&u<4){n/=1024;u++}
 return Number(n.toFixed(1))+' '+['B','KiB','MiB','GiB','TiB'][u];
};
function blobOf(m){
 return files[m.fileIndex].slice(m.start,m.end,'image/'+m.format.toLowerCase());
}
function entry(m){
 return {blob:blobOf(m),name:'PicSalvage_'+String(m.id+1).padStart(4,'0')+'_'+m.width+'x'+m.height+(m.hdr?'_HDR':'')+'.'+formats[m.format]};
}
function saveOne(m){
 try{const e=entry(m);save(e.blob,e.name)}catch{say('无法保存图片，请检查源文件是否仍可读取。')}
}
function screen(which){
 for(const id of ['landing','scan','results'])$(id).hidden=id!==which;
 $('caution').hidden=which!=='landing';
 $('drop').hidden=true;
}
function stopWorker(){
 if(job){job.terminate();job=null}
 if(jobURL){URL.revokeObjectURL(jobURL);jobURL=''}
}
function clearSession(){
 session++;stopWorker();thumbs.clear();chosen.clear();releasePreview();
 $('grid').replaceChildren();$('pages').replaceChildren();
 files=[];data=[];visible=[];isExample=false;
 $('files').value='';$('scanSource').textContent='';$('viewSource').textContent='';
 $('info').textContent='';$('viewMeta').textContent='';$('warn').textContent='';
 $('folder').value='';$('months').value='';$('unique').checked=true;$('formats').value='';filter='all';page=0;
 $('demoBtn').disabled=false;
}
function home(){clearSession();screen('landing');goTop()}
function fail(title,text){
 stopWorker();
 $('scanTitle').textContent=title;$('scanSource').textContent=text;
 $('tracking').hidden=true;$('cancelScan').textContent='返回首页';$('retry').hidden=false;
 files=[];data=[];
}
function start(list,example=false,folderNote=''){
 clearSession();
 const key=session;
 files=list; isExample=example;
 screen('scan');goTop();
 $('tracking').hidden=false;$('progress').value=0;$('found').textContent='已找到 0 张图片';
 $('scanSource').textContent=files.length===1?files[0].name:'共 '+files.length+' 个文件';
 $('percent').textContent='0%';$('scanTitle').textContent='正在查找图片';
 $('retry').hidden=true;$('cancelScan').textContent='取消扫描';
 const error=()=>fail('无法开始扫描','请用新版 Chrome、Edge、Safari 或 Firefox 打开网页。手机文件预览器可能不支持本地扫描。');
 try{
  jobURL=URL.createObjectURL(new Blob([$('engine').textContent],{type:'text/javascript'}));
  job=new Worker(jobURL);
  job.onerror=()=>{if(key===session)error()};
  job.onmessage=({data:m})=>{
   if(session!==key)return;
   if(m.type==='batch'){
    for(const item of m.items){item.id=data.length;data.push(item)}
   }else if(m.type==='progress'){
    const p=Math.min(100,Math.floor(100*m.loaded/m.total));
    $('progress').value=p;$('percent').textContent=p+'%';
    $('found').textContent='已找到 '+m.found+' 张图片';
    const f=files[m.fileIndex];
    $('scanSource').textContent=(files.length>1?(m.fileIndex+1)+' / '+files.length+' · ':'')+f.name+' · '+bytes(f.size);
   }else if(m.type==='error')fail('文件读取失败',m.message);
   else if(m.type==='done'){
    stopWorker();
    if(!data.length){
     const hint=files.every(f=>/\.idx$/i.test(f.name))?'这是索引文件，请改选对应的 .0 或 .1 数据文件。':'试试同目录下的 .0、.1 或其他缓存文件。缓存可能已清理，也可能没有完整、可识别的图片。';
     return fail('未找到可提取的图片',m.warnings.length?m.warnings.join(' '):hint);
    }
    if(folderNote)m.warnings.push(folderNote);
    showResults(m);
   }
  };
  job.postMessage({files});
 }catch{error()}
}
$('cancelScan').onclick=home;
$$('[data-choose]').forEach(b=>b.onclick=()=>$('files').click());
$('files').onchange=e=>{
 const list=Array.from(e.target.files);
 if(list.length)start(list);
};
// A directory picker may also be used offline. Never inspect a device outside
// the user's selection. Prefer full_size when a Xiaomi cache root is chosen.
function wanted(path){
 const bits=path.toLowerCase().split('/').filter(Boolean);
 const name=bits.pop()||'', root=bits.lastIndexOf('gallery_disk_cache');
 if(root>=0&&bits[root+1]!=='full_size')return false;
 if(['small_size','remote_data'].includes(bits[0]))return false;
 return !/^(?:journal(?:\.\w+)?|\.nomedia|\.ds_store|thumbs\.db)$|\.idx$/i.test(name);
}
function folderList(list,failures=0){
 if(!list.length){
  screen('scan');goTop();
  return fail('没有可读取的缓存','索引文件（.idx 或 journal）不含预览。小米设备请选取 full_size 的副本，也可点「选择文件」多选缓存文件。');
 }
 start(list,false,failures?failures+' 个文件无法读取，已跳过。':'');
}
$('folderBtn').hidden=!folderSupported;
$('folderBtn').onclick=()=>$('folder').click();
$('folder').onchange=e=>{
 const list=Array.from(e.target.files);
 if(list.length)folderList(list.filter(f=>wanted(f.webkitRelativePath||f.name)));
};
async function scanDropped(entries){
 clearSession();const key=session;
 screen('scan');goTop();$('scanTitle').textContent='正在读取文件夹';
 $('tracking').hidden=true;$('retry').hidden=true;$('cancelScan').textContent='取消读取';
 const stack=[...entries],filesToRead=[];
 const found=[];let failed=0;
 try{
  while(stack.length){
   if(key!==session)return;
   const node=stack.pop();
   if(node.isFile){if(wanted(node.fullPath))filesToRead.push(node);continue}
   if(!node.isDirectory||!wanted(node.fullPath+'/child')&&node.name.toLowerCase()!=='gallery_disk_cache')continue;
   const reader=node.createReader();
   for(;;){
    const chunk=await new Promise((ok,fail)=>reader.readEntries(ok,fail));
    if(key!==session)return;
    if(!chunk.length)break;
    for(const entry of chunk)stack.push(entry);
   }
  }
  filesToRead.sort((a,b)=>a.fullPath.localeCompare(b.fullPath));
  for(let i=0;i<filesToRead.length;i+=24){
   if(key!==session)return;
   $('scanSource').textContent='已读取 '+i+' / '+filesToRead.length+' 个文件';
   const chunk=await Promise.all(filesToRead.slice(i,i+24).map(entry=>
    new Promise(resolve=>entry.file(resolve,()=>{failed++;resolve(null)}))));
   for(const f of chunk)if(f)found.push(f);
  }
  if(session===key)folderList(found,failed);
 }catch{if(key===session)fail('无法打开文件夹','请改用「选择文件夹」，或打开该目录后分批多选文件。')}
}
$('demoBtn').onclick=async()=>{
 const key=++session;
 $('demoBtn').disabled=true;
 try{
  const file=await makeDemo();
  if(key===session)start([file],true);
 }catch{say('示例暂时无法打开，请换用新版浏览器。')}
 finally{$('demoBtn').disabled=false}
};
let depth=0;
function drag(e){
 if(!Array.from(e.dataTransfer?.types||[]).includes('Files'))return false;
 e.preventDefault();
 return !$('landing').hidden&&!document.querySelector('dialog[open]');
}
document.addEventListener('dragenter',e=>{if(drag(e)){depth++;$('drop').hidden=false}});
document.addEventListener('dragover',e=>{if(drag(e))e.dataTransfer.dropEffect='copy';else if(e.defaultPrevented)e.dataTransfer.dropEffect='none'});
document.addEventListener('dragleave',()=>{if(--depth<=0){depth=0;$('drop').hidden=true}});
document.addEventListener('drop',e=>{
 const ready=drag(e);
 depth=0;$('drop').hidden=true;
 if(!ready)return;
 const list=Array.from(e.dataTransfer.files);
 const entries=Array.from(e.dataTransfer.items||[]).map(it=>it.webkitGetAsEntry?.()).filter(Boolean);
 if(entries.some(it=>it.isDirectory))return scanDropped(entries);
 if(!list.length)return say('请打开文件夹，直接选择里面的缓存文件。');
 start(list);
});
window.addEventListener('blur',()=>{depth=0;$('drop').hidden=true});
$('reset').onclick=()=>{if(isExample||!chosen.size)home();else $('confirm').showModal()};
$('startOver').onclick=()=>{$('confirm').close();home()};

function showResults(report){
 const duplicates=data.filter(m=>m.duplicate).length, hdr=data.filter(m=>m.hdr).length;
 const kinds=[...new Set(data.map(m=>m.format))];
 $('formats').replaceChildren(new Option('全部格式',''),...kinds.map(s=>new Option(s,s)));
 $('formats').parentElement.hidden=kinds.length<=1;
 const months=new Set();
 for(const m of data){
  const t=files[m.fileIndex].lastModified,d=new Date(t);
  m.month=t>0&&Number.isFinite(d.getTime())?d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'):'';
  if(m.month)months.add(m.month);
 }
 $('months').replaceChildren(new Option('缓存月份',''),...[...months].sort().reverse().map(t=>new Option(t,t)));
 $('months').parentElement.hidden=months.size<2;
 $('unique').parentElement.hidden=!duplicates;
 $('filters').querySelector('[data-filter="hdr"]').hidden=!hdr;
 $('galleryTitle').textContent='找到 '+data.length+' 张图片';
 $('reset').innerHTML=icon('repeat')+(isExample?'退出示例':'重新开始');
 $('info').textContent=[isExample?'内置示例':files.length+' 个文件',hdr?hdr+' 张 HDR':'',duplicates?duplicates+' 张重复':'',bytes(files.reduce((s,f)=>s+f.size,0))].filter(Boolean).join(' · ');
 const warnings=report.warnings.slice();
 if(report.skipped)warnings.push('已略过 '+report.skipped+' 个未通过结构检查的片段。');
 $('warn').textContent=warnings.join(' ');$('warn').hidden=!warnings.length;
 screen('results');refilter();$('galleryTitle').focus({preventScroll:true});
}
const matches={all:()=>true,large:m=>Math.max(m.width,m.height)>=1440,wide:m=>m.width>m.height,tall:m=>m.width<m.height,square:m=>m.width===m.height,hdr:m=>m.hdr};
function refilter(){
 const fmt=$('formats').value,month=$('months').value;
 const seen=new Set();
 visible=data.filter(m=>{
  if((fmt&&m.format!==fmt)||(month&&m.month!==month)||!matches[filter](m))return false;
  if($('unique').checked&&seen.has(m.hash))return false;
  seen.add(m.hash);return true;
 });
 if($('unique').checked&&chosen.size){
  // Retain one copy for each selection, even when a duplicate falls in another month.
  const kept=new Map(visible.map(m=>[m.hash,m])), count=chosen.size;
  for(const m of chosen)if(!kept.has(m.hash))kept.set(m.hash,m);
  const mapped=[...chosen].map(m=>kept.get(m.hash));
  chosen.clear();for(const m of mapped)chosen.add(m);
  if(chosen.size<count)say('已合并选中的重复图片');
 }
 $$('#filters button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===filter));
 page=0;
 render();
}
$$('#filters button').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;refilter()});
 $('months').onchange=$('formats').onchange=$('unique').onchange=refilter;
function update(){
 const count=chosen.size, all=visible.length&&visible.every(m=>chosen.has(m));
 $('selectAll').textContent=all?'取消全选':'全选';
 $('selectAll').disabled=!visible.length;$('clearAll').hidden=!count;
 $('shown').textContent='显示 '+visible.length+' 张'+(filter==='large'?' · 长边 ≥ 1440 px':'');
 $('exportBtn').disabled=!count&&!visible.length;
 $('exportBtn').querySelector('span').textContent=count?'保存所选':visible.length===1?'保存图片':'保存全部';
 const subset=count?[...chosen]:visible;
 const external=count?count-visible.reduce((n,m)=>n+(chosen.has(m)?1:0),0):0;
 $('selStatus').textContent=(count?'已选 ':'共 ')+subset.length+' 张 · '+bytes(subset.reduce((s,m)=>s+m.end-m.start,0))+(external?'（含其他筛选下的 '+external+' 张）':'');
 $$('.tilePick').forEach(b=>b.setAttribute('aria-pressed',chosen.has(data[Number(b.dataset.id)])));
}
function toggle(m){
 if(chosen.has(m))chosen.delete(m);else chosen.add(m);
 update();
}
function button(text,cls,click){
 const b=document.createElement('button');b.textContent=text;b.className=cls;b.onclick=click;return b;
}
function render(){
 thumbs.clear();
 const grid=$('grid'),pages=$('pages');
 grid.replaceChildren();pages.replaceChildren();
 if(!visible.length){
  const empty=document.createElement('div');empty.className='emptyGrid';empty.textContent='没有符合条件的图片';
  empty.append(button('清除筛选','textBtn',()=>{filter='all';$('formats').value='';$('months').value='';refilter()}));grid.append(empty);
 }
 const start=page*pageSize, end=Math.min(start+pageSize,visible.length);
 for(let i=start;i<end;i++){
  const m=visible[i],tile=document.createElement('div'),canvas=document.createElement('canvas');
  const title=m.width+' × '+m.height;
  tile.className='tile';
  const thumb=button('','thumb',()=>openPhoto(i));
  thumb.setAttribute('aria-label','预览第 '+(i+1)+' 张，'+title);
  thumb.append(canvas);
  if(m.hdr||m.duplicate){
   const tag=document.createElement('span');tag.textContent=[m.hdr?'HDR':'',m.duplicate?'重复':''].filter(Boolean).join(' · ');thumb.append(tag);
  }
  const pick=button('','tilePick',()=>toggle(m));pick.innerHTML=icon('check');pick.dataset.id=m.id;
  pick.setAttribute('aria-label','选择第 '+(i+1)+' 张');
  const meta=document.createElement('div');meta.className='catMeta';
  meta.append(document.createTextNode(title),Object.assign(document.createElement('span'),{textContent:m.format}));
  tile.append(thumb,pick,meta);grid.append(tile);
  thumbs.observe(canvas,blobOf(m),m.width,m.height,()=>{thumb.textContent='暂不可预览'});
 }
 if(visible.length>pageSize){
  const total=Math.ceil(visible.length/pageSize);
  const flip=step=>{page+=step;render();$('results').scrollIntoView({behavior:'instant'})};
  const prev=button('上一页','secondary',()=>flip(-1)),next=button('下一页','secondary',()=>flip(1));
  prev.disabled=!page;next.disabled=page+1===total;
  pages.append(prev,document.createTextNode((page+1)+' / '+total),next);
 }
 pages.hidden=!pages.childElementCount;update();
}
$('selectAll').onclick=()=>{
 const all=visible.every(m=>chosen.has(m));
 for(const m of visible)all?chosen.delete(m):chosen.add(m);
 update();
};
$('clearAll').onclick=()=>{chosen.clear();update()};
$('exportBtn').onclick=()=>{
 const items=chosen.size?data.filter(m=>chosen.has(m)):visible;
 if(items.length===1)return saveOne(items[0]);
 if(items.length)try{packImages(items.map(entry))}catch{say('无法打包，请减少所选图片后重试。')}
};
const viewer=$('viewer'),photo=$('photo');
let index=0,previewURL='';
function releasePreview(){
 photo.removeAttribute('src');
 if(previewURL)URL.revokeObjectURL(previewURL);
 previewURL='';
}
function openPhoto(i){
 releasePreview();
 index=(i+visible.length)%visible.length;
 const m=visible[index];
 $('viewCount').textContent=(index+1)+' / '+visible.length;
 $('viewPick').checked=chosen.has(m);
 $('viewMeta').textContent=m.width+' × '+m.height+' · '+m.format+(m.hdr?' HDR':'')+' · '+bytes(m.end-m.start);
 $('viewSource').textContent=(files.length>1&&m.month?'文件修改于 '+m.month+' · ':'')+files[m.fileIndex].name+' · '+(m.id+1);
 $$('.stage button').forEach(b=>b.hidden=visible.length===1);
 photo.hidden=false;$('failView').hidden=true;
 photo.onerror=()=>{if(previewURL){photo.hidden=true;$('failView').hidden=false}};
 const max=window.matchMedia('(pointer: coarse)').matches||navigator.deviceMemory<=4?20000000:40000000;
 if(m.width*m.height<=max){
  previewURL=URL.createObjectURL(blobOf(m));photo.src=previewURL;
 }else{photo.hidden=true;$('failView').hidden=false}
 if(!viewer.open)viewer.showModal();
}
$('viewPick').onchange=()=>toggle(visible[index]);
$('single').onclick=()=>saveOne(visible[index]);
viewer.querySelector('.previous').onclick=()=>openPhoto(index-1);
viewer.querySelector('.next').onclick=()=>openPhoto(index+1);
viewer.onclose=releasePreview;
viewer.onkeydown=e=>{
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();openPhoto(index+(e.key==='ArrowRight'?1:-1))}
};
const stage=viewer.querySelector('.stage');
let touch=null;
stage.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true});
stage.addEventListener('touchend',e=>{
 if(!touch||e.changedTouches.length!==1)return;
 const point=e.changedTouches[0],dx=point.clientX-touch.clientX;
 if(Math.abs(dx)>55&&Math.abs(dx)>2*Math.abs(point.clientY-touch.clientY))openPhoto(index+(dx>0?-1:1));
 touch=null;
},{passive:true});
})();
