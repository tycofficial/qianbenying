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
 for(const v of d.versions){url(v.src);if(v.preview)url(v.preview);if(v.stream&&(!/^stream\/[0-9a-f]{40}\.m3u8$/.test(v.stream.src)||!/^[0-9A-F]{6}$/.test(v.stream.codec)||!(v.stream.parts>0&&v.stream.parts<150)))throw Error('播放地址');url(v.poster);if(!v.id||!v.label||!(Number.isFinite(v.seconds)&&v.seconds>0&&v.seconds<=d.total+.05&&v.bytes>0))throw Error('清单不全')}
 d.stills.forEach(i=>url(i.src));return d
}
function chosen(item,top=false){
 active=item;const j=edition.versions.indexOf(item);
 const info=dur(item.seconds);$('#watch').title=item.stream?'在线播放 · '+mb(item.stream.bytes):'播放高清影片';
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
let detach=()=>{};
function readReel(text,item){
 const chunks=[];let init=null,t=0,span=null;
 const path=s=>{if(!/^[0-9a-f]{40}\.(?:mp4|m4s)$/.test(s))throw Error('分段地址');return url('stream/'+s)};
 for(const line of text.trim().split(/\r?\n/)){
  if(line.startsWith('#EXT-X-MAP:'))init=path(line.split('"')[1]);
  if(line.startsWith('#EXTINF:'))span=Number(line.split(':')[1].split(',')[0]);
  if(line.endsWith('.m4s')){
   if(!(span>0&&span<=10))throw Error('时间码');
   chunks.push({start:t,end:t+span,src:path(line)});t+=span;span=null
  }
 }
 if(!init||!text.includes('#EXT-X-ENDLIST')||chunks.length!==item.stream.parts||Math.abs(item.seconds-t)>.08)throw Error('放映清单');
 return {init,chunks}
}
function screen(item){
 detach();
 const stream=item.stream;
 const stop=new AbortController(),opts={signal:stop.signal};
 let fallback=false,objectURL='',pending=null;
 function dispose(){
  stop.abort();if(pending)pending.abort();
  if(objectURL)URL.revokeObjectURL(objectURL);
  objectURL=''
 }
 detach=dispose;
 const direct=()=>{
  if(!theater.open||fallback||stop.signal.aborted)return;
  fallback=true;dispose();
  const when=vid.currentTime||0,shouldPlay=!vid.paused||when<.1;
  vid.onerror=()=>{if(theater.open)$('#videoError').hidden=false};
  vid.src=url(item.preview||item.src);
  if(when>.1)vid.currentTime=when;
  if(shouldPlay)vid.play().catch(e=>{if(e.name==='NotSupportedError')$('#videoError').hidden=false})
 };
 if(!stream)return direct();
 vid.onerror=direct;
 const mime='video/mp4; codecs="avc1.'+stream.codec+',mp4a.40.2"';
 if(vid.canPlayType('application/vnd.apple.mpegurl')){
  vid.src=url(stream.src);vid.play().catch(e=>{if(e.name==='NotSupportedError')direct()});return
 }
 if(!window.MediaSource||!MediaSource.isTypeSupported(mime))return direct();
 let media;
 try{
  media=new MediaSource();objectURL=URL.createObjectURL(media);vid.src=objectURL
 }catch{return direct()}
 async function fetchOne(src,asText=false){
  for(let j=0;j<2;j++){
   if(stop.signal.aborted)throw Error('已关闭');
   const req=new AbortController();pending=req;
   const timer=setTimeout(()=>req.abort(),j?30000:18000);
   try{
    const r=await fetch(src,{signal:req.signal,credentials:'same-origin',cache:j?'reload':'default'});
    if(!r.ok)throw Error('网络');
    const body=asText?await r.text():await r.arrayBuffer();
    if(asText?!body.startsWith('#EXTM3U'):body.byteLength<100)throw Error('片段不完整');
    return body
   }catch(e){if(j||stop.signal.aborted)throw e}
   finally{clearTimeout(timer);if(pending===req)pending=null}
  }
 }
 media.addEventListener('sourceopen',async()=>{
  try{
   const meta=readReel(await fetchOne(url(stream.src),true),item);
   if(stop.signal.aborted)return;
   const sb=media.addSourceBuffer(mime);
   let loaded=false,busy=false,appended=-1;
   const contains=(ranges,t)=>{
    for(let i=0;i<ranges.length;i++)if(ranges.start(i)<=t&&ranges.end(i)>t)return true;
    return false
   };
   const pump=async()=>{
    if(busy||sb.updating||stop.signal.aborted||media.readyState==='closed')return;
    busy=true;
    try{
     if(!loaded){const init=await fetchOne(meta.init);if(!stop.signal.aborted){loaded=true;sb.appendBuffer(init)}return}
     if(!Number.isFinite(media.duration)||media.duration<item.seconds-.01)media.duration=item.seconds;
     const now=vid.currentTime||0;
     const base=Math.max(0,meta.chunks.findIndex(c=>c.end>Math.min(item.seconds-.02,now+.004)));
     const keep=Math.max(0,base-3);
     if(sb.buffered.length&&sb.buffered.start(0)<meta.chunks[keep].start-.12){
       appended=-1;sb.remove(0,meta.chunks[keep].start-.04);return
     }
     // On a long reverse seek discard only distant, disconnected islands.
     // A later seek can bring a segment back, including the last appended one.
     for(let j=sb.buffered.length-1;j>=0;j--){
      if(sb.buffered.start(j)<=now+28)break;
      const a=j?sb.buffered.end(j-1):0;
      const from=(a+sb.buffered.start(j))/2;
      appended=-1;sb.remove(from,sb.buffered.end(j)+.25);return
     }
     let i=base;
     while(i<meta.chunks.length){
      const part=meta.chunks[i];
      if(part.start>now+13)return;
      if(!contains(sb.buffered,(part.start+part.end)/2))break;
      i++
     }
     if(i===meta.chunks.length){if(media.readyState==='open')media.endOfStream();return}
     if(i===appended)throw Error('解码不连续');
     const data=await fetchOne(meta.chunks[i].src);
     if(stop.signal.aborted||media.readyState==='closed')return;
     appended=i;sb.appendBuffer(data)
    }catch{direct()}finally{busy=false}
   };
   sb.addEventListener('error',direct,opts);sb.addEventListener('updateend',pump,opts);
   for(const e of ['timeupdate','seeking','waiting','playing','play'])vid.addEventListener(e,pump,opts);
   pump()
  }catch{direct()}
 },{...opts,once:true});
 vid.play().catch(e=>{if(e.name==='NotSupportedError')direct()})
}
function play(item){
 if(theater.open)return;chosen(item);say('#theater span',item.label+'　·　'+dur(item.seconds));$('#videoError').hidden=true;
 vid.poster=url(item.poster);theater.showModal();screen(item)
}
$('#watch').onclick=()=>play(active);
for(const d of [photo,theater]){
 d.querySelector('button').onclick=()=>d.close();
 d.addEventListener('click',e=>{if(e.target===d)d.close()})
}
theater.onclose=()=>{detach();vid.onerror=null;vid.pause();vid.removeAttribute('src');vid.load();if(waiting)notify()};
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
