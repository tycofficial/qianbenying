'use strict';
const $=s=>document.querySelector(s);
const el=(tag,cl,t)=>{const x=document.createElement(tag);if(cl)x.className=cl;if(t)x.textContent=t;return x};
const say=(k,t)=>{$(k).textContent=t};
const two=n=>String(n).padStart(2,'0');
const dur=n=>{let s=Math.round(n*100);return two(Math.floor(s/6000))+':'+two(Math.floor(s%6000/100))+'.'+two(s%100)};
const mb=n=>n>=1e9?(n/1e9).toFixed(2)+' GB':(n/1e6).toFixed(1)+' MB';
function url(s){
 if(typeof s==='string'&&/^https:\/\/github\.com\/tycofficial\/qianbenying\/releases\/download\/[a-z0-9._-]+\/[A-Za-z0-9_.-]+\.mp4$/.test(s))return s;
 if(typeof s!=='string'||!/^\/?[A-Za-z0-9_-][a-zA-Z0-9_.\/-]*$/.test(s)||s.includes('..'))throw Error('地址不可用');
 const u=new URL(s,document.baseURI);if(u.origin!==location.origin)throw Error('无效地址');return u.href
}
function glyph(k){
 const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),u=document.createElementNS(ns,'use');
 u.setAttribute('href','#'+k);s.setAttribute('aria-hidden','true');s.append(u);return s
}
let edition,active,timer,waiting,reading=false;
function toast(t){let a=$('#toast');a.hidden=false;a.textContent=t;clearTimeout(timer);timer=setTimeout(()=>a.hidden=true,3000)}
function button(cl,t,click){let b=el('button',cl,t);b.type='button';b.onclick=click;return b}
function validate(d){
 if(!(d.total>0&&Number.isFinite(d.total))||!Number.isFinite(Date.parse(d.updated))||!Array.isArray(d.versions)||!Array.isArray(d.stills))throw Error('无影片');
 for(const v of d.versions){url(v.src);if(v.preview)url(v.preview);url(v.poster);if(!v.id||!v.label||!(Number.isFinite(v.seconds)&&v.seconds>0&&v.seconds<=d.total+.05&&v.bytes>0))throw Error('清单不全')}
 d.stills.forEach(i=>url(i.src));return d
}
function chosen(item,top=false){
 active=item;const j=edition.versions.indexOf(item);
 const info=dur(item.seconds);
 $('.back').src=url(item.poster);$('#watch').disabled=false;
 let d=$('#download');d.href=url(item.src);d.download=item.filename;d.removeAttribute('aria-disabled');
 say('#badge',item.label);say('#spec','1080p　·　30 fps　·　'+mb(item.bytes)+(item.silent?'　·　无声':'　·　立体声'));
 say('#time',info);say('#release',Math.abs(edition.total-item.seconds)<.05?'全曲收录':'已收录 '+info);
 say('#span','全曲 '+dur(edition.total));
 let t=Math.min(item.seconds*100/edition.total,100);$('#track b').style.width=t+'%';
 $('#track').setAttribute('aria-valuenow',t.toFixed(2));$('#track').setAttribute('aria-valuetext',info+' / '+dur(edition.total));
 document.querySelectorAll('.select').forEach((b,i)=>{b.textContent=i===j?'当前版本':'切换版本';b.className='select '+(i===j?'selected':'link');b.disabled=i===j;b.setAttribute('aria-pressed',String(i===j))});
 if(top){$('#show').scrollIntoView({block:'start'});$('#watch').focus({preventScroll:true})}
}
const theater=$('#theater'),vid=theater.querySelector('video'),photo=$('#photo');
function play(item){
 if(theater.open)return;chosen(item);say('#theater span',item.label+'　·　'+dur(item.seconds));$('#videoError').hidden=true;
 vid.poster=url(item.poster);vid.src=url(item.preview||item.src);theater.showModal();
 vid.play().catch(e=>{if(e.name==='NotSupportedError')$('#videoError').hidden=false})
}
vid.onerror=()=>{if(theater.open)$('#videoError').hidden=false};
$('#watch').onclick=()=>play(active);
for(const d of [photo,theater]){
 d.querySelector('button').onclick=()=>d.close();
 d.addEventListener('click',e=>{if(e.target===d)d.close()})
}
theater.onclose=()=>{vid.pause();vid.removeAttribute('src');vid.load();if(waiting)notify()};
function showStill(i){
 let t=photo.querySelector('img');t.src=url(i.src);t.alt=i.alt;say('#photo span',i.alt);photo.showModal()
}
function render(data,id){
 const prev=edition;edition=data;waiting=null;$('#notice').hidden=true;
 const f=$('#cuts');f.replaceChildren();
 for(const v of data.versions){
  let row=el('article','cut'),preview=button('thumb','',()=>play(v)),art=el('img');
  preview.setAttribute('aria-label','播放'+v.label);art.alt='';art.src=url(v.poster);preview.append(art,glyph('play'));
  let about=el('div','cutText');about.append(el('h3','',v.label),el('p','',v.description),el('div','legend',dur(v.seconds)+'　·　'+mb(v.bytes)+(v.silent?'　·　无声':'')));
  let actions=el('div','cutActions'),pick=button('select','切换版本',()=>chosen(v,true));
  const d=el('a','link','下载');d.prepend(glyph('save'));d.href=url(v.src);d.download=v.filename;d.setAttribute('aria-label','下载'+v.label);
  actions.append(pick,d);row.append(preview,about,actions);f.append(row)
 }
 let gallery=$('#gallery');gallery.replaceChildren();
 for(const i of data.stills){
  let b=button('tile','',()=>showStill(i)),r=el('div','frame'),p=el('img');
  p.loading='lazy';p.alt='';p.src=url(i.src);r.append(p,glyph('plus'));b.append(r,document.createTextNode(i.alt));gallery.append(b)
 }
 $('#stills').hidden=!data.stills.length;
 const date=new Date(data.updated),fmt=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const stamp=$('#updated');stamp.dateTime=date.toISOString();stamp.textContent='更新于 '+fmt.format(date);stamp.title='北京时间';
 if(!data.versions.length){
   say('#badge','音乐影像');say('#spec','1080p　·　30 fps　·　立体声');say('#time',dur(data.total));
   say('#span','全曲 '+dur(data.total));say('#release','高清影片正在上传');
   $('#track b').style.width=(data.frameCount/7574*100)+'%';
   $('#track').setAttribute('aria-valuenow',String(Math.round(data.frameCount/7574*100)));
   $('#watch').hidden=true;$('#download').hidden=true;$('#editions .line h2').textContent='放映信息';
   const more=el('a','primary shotsLink','浏览剧照');more.href='#stills';$('#show .buttons').append(more);
   const desc=el('div','openingText','朱桥上驶来第一班晨车。花瓣从指间飞走，水上的灯一盏盏亮到城外。');
   f.append(desc);return;
 }
 document.querySelector('.shotsLink')?.remove();$('#editions .line h2').textContent='影片版本';
 $('#watch').hidden=false;$('#download').hidden=false;
 chosen(data.versions.find(v=>v.id===id)||data.versions[0]);
 if(prev&&active)toast('当前版本 · '+active.label)
}
function notify(){
 if(!waiting)return;
 const box=$('#notice');box.replaceChildren(document.createTextNode('新片段已就绪。'),button('','查看新版',()=>{if(waiting&&!theater.open)render(waiting)}));box.hidden=false
}
async function update(manual=false){
 if(reading)return;reading=true;$('#refresh').disabled=true;
 try{
  const controller=new AbortController(),watchdog=setTimeout(()=>controller.abort(),15000);
  let r;try{
   const slot=manual?Date.now():Math.floor(Date.now()/60000);
   r=await fetch('./edition.json?at='+slot,{cache:'no-store',signal:controller.signal});
  }finally{clearTimeout(watchdog)}
  if(!r.ok)throw Error(String(r.status));const d=validate(await r.json());
  if(!edition){render(d);return}
  if(Date.parse(d.updated)<Date.parse(edition.updated)){if(manual)toast('已保留较新的影片');return}
  if(edition.updated===d.updated && edition.versions.length===d.versions.length){if(manual)toast('当前已是最新版本');if(!waiting)$('#notice').hidden=true;return}
  if(theater.open||photo.open){waiting=d;notify();return}
  render(d,!active||active.id===edition.versions[0]?.id?null:active.id)
 }catch{
  if(!edition||manual){const a=$('#notice');a.hidden=false;a.textContent='未能读取最新影片，请稍后检查更新。';if(!edition)say('#release','等待连接')}
 }finally{reading=false;$('#refresh').disabled=false}
}
$('#refresh').onclick=()=>update(true);
$('#share').onclick=async()=>{try{await navigator.clipboard.writeText(location.origin+location.pathname);toast('放映室链接已复制')}catch{window.prompt('复制放映室链接',location.origin+location.pathname)}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()});
try{const first=document.querySelector('#filmIndex');if(first)render(validate(JSON.parse(first.textContent)))}catch{}
setInterval(()=>{if(!document.hidden)update()},60000);update();
