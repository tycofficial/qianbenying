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
 if(d.incoming){
  const u=d.incoming;
  if(!u.instant||!u.stream||!/^progress-[0-9]{4}-[a-f0-9]{8,18}$/.test(u.id)||u.frames!==d.frameCount||u.bytes<u.stream.bytes||u.bytes>u.stream.bytes+300000||u.frames<1||u.frames>7574||Math.abs(u.seconds-u.frames/30)>.001)throw Error('增量影片无效');
  d={...d,versions:[u,...d.versions.filter(v=>v.archived||!v.id.startsWith('progress-'))]};
  delete d.incoming
 }
 if(!(d.total>0&&Number.isFinite(d.total))||!Number.isFinite(Date.parse(d.updated))||!Array.isArray(d.versions)||!Array.isArray(d.stills))throw Error('无影片');
 for(const v of d.versions){if(!v.instant)url(v.src);else if(!v.stream||v.src||!v.filename.endsWith('.mp4'))throw Error('进度数据');if(v.preview)url(v.preview);if(v.stream&&(!/^stream\/[0-9a-f]{40}\.m3u8$/.test(v.stream.src)||!/^[0-9A-F]{6}$/.test(v.stream.codec)||!(v.stream.parts>0&&v.stream.parts<150)))throw Error('播放地址');url(v.poster);if(!v.id||!v.label||!(Number.isFinite(v.seconds)&&v.seconds>0&&v.seconds<=d.total+.05&&v.bytes>0))throw Error('清单不全')}
 d.stills.forEach(i=>url(i.src));return checkShelf(d)
}
const remote='https://api.github.com/repos/tycofficial/qianbenying/contents/';
let reserve=0;
function approvedPart(src){
 const u=new URL(src,document.baseURI),root=new URL('.',document.baseURI);
 if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname))throw Error('影片目录');
 const file=u.pathname.slice(root.pathname.length);
 if(!/^stream\/[0-9a-f]{40}\.(mp4|m4s|m3u8)$/.test(file))throw Error('分段路径');
 return file
}
const shelf='hanadayori';
const mediaOrigin='https://raw.githubusercontent.com/tycofficial/qianbenying/'+shelf+'/';
let mediaUnavailableUntil=0;
const directURL=src=>mediaOrigin+approvedPart(src);
function checkShelf(d){
 const v=d.versions[0];
 if(!v.stream?.shelf)return d;
 if(v.stream.shelf!==shelf||!/^hibiki-[0-9]{4}-[0-9a-f]{8,18}$/.test(v.id)||v.frames!==d.frameCount||
    v.frames<1||v.frames>7290||Math.abs(v.seconds-v.frames/30)>.001||v.silent||
    (v.instant&&(v.bytes<v.stream.bytes||v.bytes>v.stream.bytes+300000))||
    d.versions.length!==4||d.versions.slice(1).some(k=>k.stream?.shelf))throw Error('放映日期或版本不正确');
 return d
}
async function limited(src,opts,ms){
 const tmp=new AbortController(),cancel=()=>tmp.abort();
 if(opts.signal?.aborted)throw Error('停止');
 opts.signal?.addEventListener('abort',cancel,{once:true});
 const id=setTimeout(cancel,ms);
 try{return await fetch(src,{...opts,signal:tmp.signal})}
 finally{clearTimeout(id);opts.signal?.removeEventListener('abort',cancel)}
}
async function requestAsset(src,opts,allowRepo,stream){
 const path=approvedPart(src),project=stream?.shelf===shelf;
 const onPages=!project||stream?.pages?.includes(path.slice(7));
 let r;
 if(onPages){
  try{r=await fetch(src,opts)}catch(e){if(opts.signal?.aborted||!project&&!allowRepo)throw e}
  if(r?.ok)return r;
  if(!project&&(!allowRepo||reserve<8||r&&r.status!==404))return r
 }
 async function raw(){
  try{
   const q=await limited(directURL(src),{...opts,credentials:'omit',referrerPolicy:'no-referrer'},4500);
   if(q.ok)return q
  }catch(e){if(opts.signal?.aborted)throw e}
  mediaUnavailableUntil=Date.now()+180000
 }
 let attempted=false;
 if(project&&Date.now()>=mediaUnavailableUntil){
  attempted=true;r=await raw();if(r?.ok)return r
 }
 try{
  const q=await fetch(remote+path+'?ref='+(project?shelf:'main'),{signal:opts.signal,cache:opts.cache,credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'application/vnd.github.raw+json'}});
  reserve=Number(q.headers.get('x-ratelimit-remaining')||0);
  if(reserve<8)cooldown=Date.now()+900000;
  if(q.ok||!project||attempted)return q
 }catch(e){if(opts.signal?.aborted||!project||attempted)throw e}
 return raw()
}
let saving=null;
function saveLink(a,v){
 a.onclick=null;a.removeAttribute('role');
 if(!v.instant){
  a.href=url(v.src);a.download=v.filename;a.title='下载高清原文件 · '+mb(v.bytes);return
 }
 a.href='#collect';a.setAttribute('role','button');a.removeAttribute('download');
 a.title='下载最新在线版 · '+mb(v.bytes);
 a.onclick=e=>{e.preventDefault();collect(v)}
}
async function collect(v){
 if(saving){$('#collect').scrollIntoView({block:'nearest'});return}
 const op=new AbortController();saving=op;
 const box=$('#collect'),bar=box.querySelector('progress');
 const cancel=$('#cancelSave');cancel.onclick=()=>op.abort();cancel.hidden=false;
 bar.value=0;box.hidden=false;say('#saving','准备下载 · '+dur(v.seconds));
 async function pull(src,text=false){
  for(let k=0;k<3;k++){
   if(op.signal.aborted)throw Error('停止');
   const one=new AbortController(),halt=()=>one.abort();
   op.signal.addEventListener('abort',halt,{once:true});
   const alarm=setTimeout(halt,28000);
   try{
    const r=await requestAsset(src,{signal:one.signal,cache:k?'reload':'default'},v.fromRepo,v.stream);
    if(!r.ok)throw Error('传输中断');
    const buf=await r.arrayBuffer();
    if(buf.byteLength<64||buf.byteLength>9000000)throw Error('片段太短');
    if(globalThis.crypto?.subtle){
     const p=new TextEncoder().encode('blob '+buf.byteLength+String.fromCharCode(0));
     const a=new Uint8Array(p.length+buf.byteLength);a.set(p);a.set(new Uint8Array(buf),p.length);
     const digest=new Uint8Array(await crypto.subtle.digest('SHA-1',a));
     const hex=Array.from(digest,i=>i.toString(16).padStart(2,'0')).join('');
     if(!approvedPart(src).endsWith('/'+hex+(text?'.m3u8':src.slice(-4))))throw Error('片段校验')
    }
    return text?new TextDecoder().decode(buf):new Blob([buf])
   }catch(e){if(k===2||op.signal.aborted)throw e}
   finally{clearTimeout(alarm);op.signal.removeEventListener('abort',halt)}
  }
 }
 try{
  const meta=readReel(await pull(url(v.stream.src),true),v);
  const src=[meta.init,...meta.chunks.map(c=>c.src)],pieces=new Array(src.length);
  let received=0,index=0;
  async function lane(){
   while(index<src.length){
    const i=index++,b=await pull(src[i]);
    if(op.signal.aborted)throw Error('停止');
    pieces[i]=b;received+=b.size;bar.value=100*received/v.bytes;
    say('#saving','在线版 · '+mb(received)+' / '+mb(v.bytes))
   }
  }
  await Promise.all([lane(),lane(),lane()]);
  if(received!==v.bytes||op.signal.aborted)throw Error('不完整');
  const href=URL.createObjectURL(new Blob(pieces,{type:'video/mp4'}));
  const link=el('a');link.href=href;link.download=v.filename;link.hidden=true;box.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(href),60000);
  box.hidden=true;toast('最新在线版已交给浏览器保存')
 }catch{
  if(op.signal.aborted)box.hidden=true;
  else{op.abort();cancel.hidden=true;say('#saving','下载未完成，点下载可重试。')}
 }finally{saving=null}
}
function chosen(item,top=false){
 active=item;const j=edition.versions.indexOf(item);
 const info=dur(item.seconds);$('#watch').title=item.stream?'在线播放 · '+mb(item.stream.bytes):'播放高清影片';
 $('.back').src=url(item.poster);$('#watch').disabled=false;
 let d=$('#download');saveLink(d,item);d.removeAttribute('aria-disabled');
 say('#badge',item.label);say('#spec','1080p　·　30 fps　·　'+mb(item.bytes)+(item.silent?'　·　无声':'　·　立体声'));
 const cut=item.id.startsWith('hibiki-'),span=cut?(edition.duration||edition.total):edition.total;
 $('.sub').textContent=cut?'花信':(item.id.startsWith('original-')?'四季器物志':'声の行方');
 say('#time',info);say('#release',cut?(item.master?'正式完成':'最新画面 '+info):Math.abs(span-item.seconds)<.05?'全曲收录':'已收录 '+info);
 say('#span',cut?'全片 '+dur(span):'全曲 '+dur(span));
 let t=Math.min(item.seconds*100/span,100);$('#track b').style.width=t+'%';
 $('#track').setAttribute('aria-valuenow',t.toFixed(2));$('#track').setAttribute('aria-valuetext',info+' / '+dur(span));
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
  if(item.instant){$('#videoError').hidden=false;return}
  vid.src=url(item.preview||item.src);
  if(when>.1)vid.currentTime=when;
  if(shouldPlay)vid.play().catch(e=>{if(e.name==='NotSupportedError')$('#videoError').hidden=false})
 };
 if(!stream)return direct();
 vid.onerror=direct;
 const mime='video/mp4; codecs="avc1.'+stream.codec+',mp4a.40.2"';
 const Source=window.MediaSource||window.ManagedMediaSource;
 if(!stream.shelf&&vid.canPlayType('application/vnd.apple.mpegurl')){
  vid.src=url(stream.src);vid.play().catch(e=>{if(e.name==='NotSupportedError')direct()});return
 }
 if(!Source||!Source.isTypeSupported(mime)){
  if(stream.shelf&&vid.canPlayType('application/vnd.apple.mpegurl')){
   vid.src=directURL(url(stream.src));vid.play().catch(e=>{if(e.name==='NotSupportedError')direct()});return
  }
  return direct()
 }
 let media;
 try{
  if(!window.MediaSource&&window.ManagedMediaSource)vid.disableRemotePlayback=true;
  media=new Source();objectURL=URL.createObjectURL(media);vid.src=objectURL
 }catch{return direct()}
 async function fetchOne(src,asText=false){
  for(let j=0;j<2;j++){
   if(stop.signal.aborted)throw Error('已关闭');
   const req=new AbortController();pending=req;
   const timer=setTimeout(()=>req.abort(),j?30000:18000);
   try{
    const r=await requestAsset(src,{signal:req.signal,credentials:'same-origin',cache:j?'reload':'default'},item.fromRepo,item.stream);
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
theater.onclose=()=>{detach();vid.onerror=null;vid.pause();vid.removeAttribute('src');vid.load();if(waiting)resumeLatest()};
photo.onclose=()=>resumeLatest();
function resumeLatest(){
 if(waiting&&!photo.open&&!theater.open)render(waiting,active?.id===edition.versions[0]?.id?null:active?.id)
}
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
  const d=el('a','link','下载');d.prepend(glyph('save'));saveLink(d,v);d.setAttribute('aria-label','下载'+v.label);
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
 if(prev&&active&&prev.versions[0]?.id!==data.versions[0]?.id)toast('影片已同步至 '+dur(data.versions[0].seconds))
}
function notify(){
 if(!waiting)return;
 const box=$('#notice');box.replaceChildren(document.createTextNode('新片段已就绪。'),button('','查看新版',()=>{if(waiting&&!theater.open)render(waiting)}));box.hidden=false
}
let lastMirror=0,cooldown=0,lastBranch=0;
function syncStatus(ok){
 const badge=$('#sync');badge.toggleAttribute('data-idle',!ok);
 badge.textContent=ok?'自动同步':'等待重连';
 badge.title=(ok?'上次检查 ':'网络暂不可用 · ')+new Date().toLocaleTimeString('zh-CN')+' · 打开页面时每 15 秒查新'
}
async function update(manual=false){
 if(reading)return;reading=true;$('#refresh').disabled=true;
 let ok=false,changed=false;
 function accept(raw,repo){
  const d=validate(raw);
  const prev=waiting||edition;
  if(repo)for(const item of d.versions)item.fromRepo=true;
  if(prev){
   const delta=Date.parse(d.updated)-Date.parse(prev.updated);
   if(delta<0)return;
   const last=prev.versions[0],next=d.versions[0];
   if(last?.id?.startsWith('hibiki-')&&(next.frames<last.frames||last.master&&!next.master))return;
   if(!delta&&prev.versions[0]?.id===d.versions[0]?.id&&prev.versions.length===d.versions.length&&prev.versions[0]?.instant===d.versions[0]?.instant){
    if(!repo)for(const v of prev.versions)v.fromRepo=false;
    return
   }
   if(!delta&&prev.versions[0]?.id===d.versions[0]?.id&&!prev.versions[0]?.instant&&d.versions[0]?.instant)return;
  }
  changed=true;
  if(theater.open||photo.open){waiting=d;notify();return}
  render(d,!active||active.id===edition?.versions[0]?.id?null:active.id)
 }
 async function read(repo){
  const controller=new AbortController(),alarm=setTimeout(()=>controller.abort(),repo?8500:10500);
  try{
   const slot=manual?Date.now():Math.floor(Date.now()/15000);
   const src=repo?remote+'edition.json?ref='+shelf:'./edition.json?at='+slot;
   const r=await fetch(src,{cache:'no-store',signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',headers:repo?{Accept:'application/vnd.github.raw+json'}:{}});
   if(repo){
    reserve=Number(r.headers.get('x-ratelimit-remaining')||0);
    if(!r.ok||reserve<9)cooldown=Date.now()+900000
   }
   if(!r.ok)return;
   const data=await r.json();
   accept(data,repo);ok=true
  }catch{if(repo)cooldown=Date.now()+300000}
  finally{clearTimeout(alarm)}
 }
 try{
  const now=Date.now();
  const todo=[read(false)];
  if(location.hostname==='tycofficial.github.io'&&(manual||now-lastBranch>29000)&&now>=mediaUnavailableUntil){
   lastBranch=now;
   todo.push((async()=>{
    try{
     const q=await limited(mediaOrigin+'edition.json?at='+Math.floor(now/30000),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'},4500);
     if(!q.ok)throw Error('放映数据');
     const d=await q.json();if(d.versions[0]?.stream?.shelf!==shelf)return;
     accept(d,true);ok=true
    }catch{mediaUnavailableUntil=Date.now()+180000}
   })())
  }
  // Query public release metadata during an active edit only. No visitor
  // credentials. The self-hosted copy remains the primary source.
  let prev=lastMirror;
  try{prev=Math.max(prev,Number(localStorage.getItem('film-check-v3'))||0)}catch{}
  if(location.hostname==='tycofficial.github.io'&&now>cooldown&&
    (manual||!edition||(edition.versions[0]?.instant||edition.versions[0]?.id.startsWith('progress-'))||now-Date.parse(edition.updated)<7200000)&&
    (manual?now-prev>12000:now-prev>74000)){
    lastMirror=now;
    try{localStorage.setItem('film-check-v3',String(now))}catch{}
    todo.push(read(true))
  }
  await Promise.allSettled(todo);syncStatus(ok);
  if(!ok&&(!edition||manual)){const a=$('#notice');a.hidden=false;a.textContent='暂时无法连接，已保留当前版本。';if(!edition)say('#release','等待连接')}
  else if(ok&&!waiting){$('#notice').hidden=true;if(manual&&!changed)toast('当前已是最新版本')}
 }finally{reading=false;$('#refresh').disabled=false}
}
$('#refresh').onclick=()=>update(true);
$('#share').onclick=async()=>{try{await navigator.clipboard.writeText(location.origin+location.pathname);toast('放映室链接已复制')}catch{window.prompt('复制放映室链接',location.origin+location.pathname)}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()});
try{const first=document.querySelector('#filmIndex');if(first)render(validate(JSON.parse(first.textContent)))}catch{}
window.addEventListener('online',()=>update());
window.addEventListener('pageshow',e=>{if(e.persisted)update()});
setInterval(()=>{if(!document.hidden)update()},15000);update();
