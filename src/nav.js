// Navigation, local-only download and guide.
(() => {
'use strict';
const $ = id => document.getElementById(id);
const $$ = selector => [...document.querySelectorAll(selector)];
const icon = id => '<svg class="i" aria-hidden="true"><use href="#'+id+'"/></svg>';
// Capture only initial markup, before any local file or result is available.
const clean = document.documentElement.cloneNode(true);
clean.querySelectorAll('script[src],iframe,link:not([rel=icon])').forEach(n=>n.remove());
const offline = new Blob(['<!doctype html>\n',clean.outerHTML],{type:'text/html;charset=utf-8'});
const save = (blob,name) => PicExport.save(blob,name);
$('offlineBtn').onclick=()=>save(offline,'PicSalvage.html');
let noticeId;
function say(text){
 $('notice').textContent=text;
 clearTimeout(noticeId);
 noticeId=setTimeout(()=>$('notice').textContent='',3200);
}
function menu(on){
 $('nav').classList.toggle('open',on);
 $('menuBtn').setAttribute('aria-expanded',on);
 $('menuBtn').innerHTML=icon(on?'close':'menu');
}
$('menuBtn').onclick=()=>menu(!$('nav').classList.contains('open'));
document.addEventListener('click',e=>{if(!e.composedPath().includes($('menuBtn'))&&$('nav').classList.contains('open'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
const navLinks=$$('nav a');
function navState(){
 const nearEnd = window.scrollY+window.innerHeight >= document.documentElement.scrollHeight-5;
 const current = nearEnd||$('faq').getBoundingClientRect().top<160?2:$('tutorial').getBoundingClientRect().top<160?1:0;
 navLinks.forEach((a,i)=>a.classList.toggle('active',i===current));
}
window.addEventListener('scroll',navState,{passive:true});
function goTop(){window.scrollTo({top:0,behavior:'instant'});navState()}
$$('a[href="#tool"]').forEach(a=>a.onclick=e=>{e.preventDefault();goTop()});
$$('dialog:not(#pack) [data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
for(const dialog of $$('dialog:not(#pack)')) dialog.addEventListener('click',e=>{
 if(e.target!==dialog)return;
 const box=dialog.getBoundingClientRect();
 if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close();
});
async function copyValue(text,element,done){
 try{await navigator.clipboard.writeText(text);say(done)}
 catch{
  const r=document.createRange();r.selectNodeContents(element);
  const sel=getSelection();sel.removeAllRanges();sel.addRange(r);
  let ok=false;try{ok=document.execCommand('copy')}catch{}
  if(ok)sel.removeAllRanges();
  say(ok?done:'已选中，请手动复制');
 }
}
$('copyBtn').onclick=()=>copyValue($('dir').textContent,$('dir'),'路径已复制');
const opDir=$('dir').textContent;
const miDir='Android/data/com.miui.gallery/files/gallery_disk_cache/full_size/';
const first=(term,path)=>['搜索缓存文件','关键词：'+term,'<strong>强烈建议使用 MT 管理器。</strong>在手机内部存储中搜索 <strong>'+term+'</strong>，或直接打开下面的目录。<code>'+path+'</code>'];
const lastStep=['选择文件，保存图片','回到本页，选中想要的照片','点<strong>选择文件</strong>，打开刚复制的缓存。点缩略图查看大图，勾选后批量保存。'];
const guides=[
 {path:opDir,keys:['screennailcache','blob cache','imgcache'],steps:[
  first('screennailcache',opDir),
  ['复制缓存文件','优先选 screennailcache.0','把 <strong>screennailcache.0</strong> 复制到手机「下载」文件夹或电脑。如果有同名的 .1，也一起复制。<br><br>还可以在下面的目录里找 imgcache.0 或 imgcache.1。<code>Android/data/com.coloros.gallery3d/cache/</code>'],lastStep],
  note:''},
 {path:miDir,keys:['gallery_disk_cache','full_size','com.miui.gallery'],steps:[
  first('gallery_disk_cache',miDir),
  ['复制整个文件夹','只需复制 full_size','把 <strong>full_size</strong> 整个复制到手机「下载」文件夹或电脑，里面的 .0 文件无需改名。'],
  ['批量预览和保存','选择文件夹，勾选想要的照片','点<strong>选择文件夹</strong>，选中刚才复制的 full_size。按缓存月份筛选，勾选后保存。手机上也可以分批多选文件。']],
  note:''},
 {path:'',keys:['imgcache','.thumbnails','thumbdb'],steps:[
  ['搜索缓存目录','关键词：imgcache','在内部存储里搜索 <strong>imgcache</strong> 或 <strong>.thumbnails</strong>。点号开头的目录需要在文件管理器里开启「显示隐藏文件」。'],
  ['复制缓存','文件或整个文件夹','对照下方的品牌路径，把缓存文件或文件夹复制到手机「下载」目录或电脑。'],lastStep],
  note:'以下是特定版本记录位置，仅供参考'}
];
const candidates=[
 ['安卓系统','按媒体编号保存的 JPEG 缩略图。',['Pictures/.thumbnails/']],
 ['三星','在这里找 imgcache.0、imgcache.1 或 mini.0。',['Android/data/com.sec.android.gallery3d/cache/']],
 ['华为/荣耀','第一处是缩略图数据库。开启云图库同步后，还可查看第二处。',['Android/data/com.huawei.photos/files/thumbdb/photoshare.db','.photoShare/']],
 ['LG','搜索 imgcache、imgcache_screen 或 smallimgcache。',['Android/data/com.android.gallery3d/cache/']],
 ['vivo/iQOO','在文件管理器里搜索相册包名。',['com.vivo.gallery'],'关键词'],
 ['魅族','在文件管理器里搜索图库包名。',['com.meizu.media.gallery'],'关键词']
];
let expanded=null;
function closeDevice(){
 if(!expanded)return;
 $(expanded.getAttribute('aria-controls')).hidden=true;
 expanded.setAttribute('aria-expanded','false');
 expanded=null;
}
// Two compact buttons per row. The active panel uses both columns for long paths.
for(let i=0;i<candidates.length;i+=2){
 const row=document.createElement('div'),panels=[];
 row.className='deviceRow';
 candidates.slice(i,i+2).forEach(([name,tip,paths,kind='路径'],j)=>{
  const b=document.createElement('button'),panel=document.createElement('div');
  b.id='deviceLabel-'+(i+j);panel.id='devicePath-'+(i+j);
  b.className='deviceLabel';b.textContent=name;b.insertAdjacentHTML('beforeend',icon('plus'));
  b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls',panel.id);
  panel.className='devicePanel';panel.hidden=true;
  panel.setAttribute('role','region');panel.setAttribute('aria-labelledby',b.id);
  b.onclick=()=>{
   const opening=expanded!==b;
   closeDevice();
   if(!opening)return;
   expanded=b;b.setAttribute('aria-expanded','true');panel.hidden=false;
   if(b.getBoundingClientRect().top<0||panel.getBoundingClientRect().bottom>innerHeight)
    row.scrollIntoView({block:'nearest',behavior:'instant'});
  };
  panel.append(Object.assign(document.createElement('p'),{textContent:tip}));
  for(const path of paths){
   const line=document.createElement('div'),c=document.createElement('code'),copy=document.createElement('button');
   // Prefer directory boundaries on narrow screens. A wbr adds no clipboard text.
   path.split('/').forEach((part,index)=>{
    if(index)c.append('/',document.createElement('wbr'));
    c.append(part);
   });
   copy.innerHTML=icon('copy')+'复制';copy.className='textBtn';
   copy.setAttribute('aria-label','复制'+kind+' '+path);
   copy.onclick=()=>copyValue(path,c,kind+'已复制');
   line.append(c,copy);panel.append(line);
  }
  row.append(b);panels.push(panel);
 });
 row.append(...panels);$('moreDevices').append(row);
}
let device=0,step=0;
function guide(n){
 if(n!==device)closeDevice();
 device=n;
 const selected=guides[n];
 $$('.device button').forEach((b,i)=>b.setAttribute('aria-pressed',i===n));
 $$('.step').forEach((b,i)=>{
  const [title,caption]=selected.steps[i];
  b.querySelector('strong').textContent=title;b.querySelector('.stepSub').textContent=caption;
  b.setAttribute('aria-label','第 '+(i+1)+' 步，'+title+'，查看详情');
 });
 $('pathBar').hidden=!selected.path;$('dir').textContent=selected.path;
 $('context').textContent=selected.note;
 $('context').hidden=!selected.note;
 $('moreDevices').hidden=n!==2;
 $('keyList').replaceChildren();
 for(const key of selected.keys){
  const b=document.createElement('button');
  b.innerHTML='<span>'+key+'</span>'+icon('copy');
  b.setAttribute('aria-label','复制关键词 '+key);
  b.onclick=()=>copyValue(key,b.firstChild,'已复制 '+key);$('keyList').append(b);
 }
}

function showStep(i){
 step=i;
 const dialog=$('guideDialog');
 $('guideArt').dataset.step=i;
 $('guideArt').replaceChildren($$('.step')[i].querySelector('.illustration svg').cloneNode(true));
 $('stepTitle').textContent=(i+1)+'. '+guides[device].steps[i][0];
 $('stepContent').innerHTML=guides[device].steps[i][2];
 $('backStep').textContent=i?'上一步':'关闭';
 $('nextStep').textContent=i!==2?'下一步':!$('results').hidden?'返回结果':!$('scan').hidden&&$('retry').hidden?'查看进度':device===1&&folderSupported?'选择文件夹':'选择文件';
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
$$('.step').forEach((b,i)=>b.onclick=()=>showStep(i));
$$('.device button').forEach((b,i)=>b.onclick=()=>guide(i));
$('backStep').onclick=()=>step?showStep(step-1):$('guideDialog').close();
$('nextStep').onclick=()=>{
 if(step!==2)return showStep(step+1);
 $('guideDialog').close();goTop();
 if(!$('landing').hidden||(!$('retry').hidden&&!$('scan').hidden))$(device===1&&folderSupported?'folder':'files').click();
};
guide(0);

