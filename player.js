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
 const u=new URL(s,document.baseURI);if(u.origin!==location.origin)throw Error('无效地址');
  // Artwork is referenced by both the embedded catalogue and the live
  // cut. A new print must never inherit a stale browser image.
  if(/^hana-[a-z0-9-]+[.]jpg$/.test(s)&&edition?.updated)u.searchParams.set('v',String(Date.parse(edition.updated)));
  return u.href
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
 d.stills.forEach(i=>{url(i.src);if(i.thumb)url(i.thumb)});return checkShelf(d)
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
    v.frames<1||v.frames>7574||Math.abs(v.seconds-v.frames/30)>.001||v.silent||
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
// A second, read-only DIANNOW connection. The public theatre never uses the desktop peer.
const projectionIdentity=Object.freeze({"spki":"MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEcWufQuVhu0xGmquCHJHUwYjvNF211bV+MwL3RkGrz8rIYOaF8DlrS5bzswtX1tyqabuQupLGU2PnnHWDzTvKXw==","peer":"dian-hana-6938b5802b9267e45a9e52b8f76"});
const lane=(()=>{
 const permitted=typeof RTCPeerConnection!=='undefined'&&typeof WebSocket!=='undefined'&&
    !!globalThis.crypto?.subtle&&location.hostname==='tycofficial.github.io'&&/^[/]qianbenying([/]|$)/.test(location.pathname);
 const pin=projectionIdentity, text=new TextEncoder(),hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
 const code=()=>hex(crypto.getRandomValues(new Uint8Array(12)));
 const raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const stamp=async s=>hex(await crypto.subtle.digest('SHA-256',s));
 const wait=ms=>new Promise(yes=>setTimeout(yes,ms));
 let opt=true,connection=null,hold=0,serial=0,key=null,bytes=0;
 try{opt=localStorage.getItem('flower-route')!=='web'}catch{}
 function status(name,info=''){
  const q=$('#route');
  if(!q)return;
  q.dataset.state=name;
  q.textContent=({direct:'电脑直连',web:'网页线路',link:'连接电脑',off:'仅用网页'})[name];
  q.title=info||(name==='direct'?'DIANNOW 只读传片 · 断线自动回退':name==='off'?'点击允许电脑直传':'正在使用网页线路 · 点击可关闭直连');
  q.setAttribute('aria-pressed',String(opt&&permitted));
  const playing=$('#routeLive');if(playing)playing.textContent=name==='direct'?'电脑直连':'网页线路'
 }
 function disconnect(c){
  if(!c||c.closed)return;
  c.closed=true;clearTimeout(c.timer);clearInterval(c.pulse);
  try{c.ws?.close()}catch{}try{c.dc?.close()}catch{}try{c.pc?.close()}catch{}
  for(const p of [...c.pending.values()])p.fail();
  c.resolve(false);
  if(connection===c){
   hold=Date.now()+(c.up?4700:40000);connection=null;status(!opt?'off':'web')
  }
 }
 function write(c,obj){
  if(c.closed||c.dc?.readyState!=='open')throw Error('已断开');
  c.dc.send(JSON.stringify(obj))
 }
 function hello(c){
  if(c.pending.size||c.lock)return;
  c.challenge=code();c.lock=true;
  write(c,{hello:c.challenge});
  clearTimeout(c.timer);c.timer=setTimeout(()=>disconnect(c),5000)
 }
 async function receive(c,data){
  if(c.closed)return;
  if(typeof data==='string'){
   if(data.length>54000)throw Error('控制帧过长');
   const env=JSON.parse(data);
   if(env.miss){c.pending.get(env.id)?.fail();return}
   if(typeof env.signed!=='string'||typeof env.signature!=='string')throw Error('连接失败');
   key??=await crypto.subtle.importKey('spki',raw(pin.spki),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
   if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,raw(env.signature),text.encode('HANA-LIVE-1\n'+env.signed)))throw Error('连接未验证');
   const m=JSON.parse(env.signed);
   if(c.closed)return;
   if(m.challenge!==c.challenge)throw Error('消息已失效');
   if(m.v===1&&m.index&&c.lock){
    const index=validate(m.index);
    if(index.versions.length!==4||m.unit!==2097152||!Array.isArray(m.original))throw Error('发布记录不符');
    c.catalogue=index;c.ranges=new Set(m.original);c.unit=m.unit;
    c.lock=false;c.up=true;clearTimeout(c.timer);
    c.resolve(true);status('direct');
    if(typeof applyProjection==='function')applyProjection(index);
    return
   }
   const p=c.pending.get(m.id);if(!p)return;
   if(p.data||m.part!==p.name||m.i!==p.i||!Number.isInteger(m.bytes)||m.bytes<64||m.bytes>p.limit||!/^[0-9a-f]{64}$/.test(m.hash))throw Error('片段不匹配');
   p.data=new Uint8Array(m.bytes);p.hash=m.hash;p.size=0;p.touch();return
  }
  if(!(data instanceof ArrayBuffer)||data.byteLength<=8||data.byteLength>16384)throw Error('分块长度不符');
  const h=new DataView(data),id=h.getUint32(0),offset=h.getUint32(4);
  const p=c.pending.get(id);if(!p)return;
  if(!p.data||offset!==p.size||offset+data.byteLength-8>p.data.byteLength)throw Error('分块偏移不符');
  const fragment=new Uint8Array(data,8);
  p.data.set(fragment,offset);p.size+=fragment.length;p.touch();
  if(p.size===p.data.length){
   if(p.hash!==await stamp(p.data))throw Error('文件不完整');
   if(p.name.includes('.')){
    const mark=text.encode('blob '+p.size+String.fromCharCode(0)),joined=new Uint8Array(p.size+mark.length);
    joined.set(mark);joined.set(p.data,mark.length);
    if(hex(await crypto.subtle.digest('SHA-1',joined))!==p.name.slice(0,40))throw Error('影片已变更')
   }
   if(c.closed)return;
   bytes+=p.data.length;p.ok(p.data.buffer)
  }
 }
 function start(force=false){
  if(!opt||!permitted||document.hidden&&!force)return null;
  if(connection&&!connection.closed)return connection;
  if(!force&&Date.now()<hold)return null;
  const c=connection={pending:new Map(),challenge:'',lock:false,closed:false,up:false,queue:Promise.resolve()};
  c.ready=new Promise(resolve=>{c.resolve=resolve});
  c.timer=setTimeout(()=>disconnect(c),9700);
  status('link');
  try{
   const who='hana-'+code(),rid='mv-'+code();
   const pc=c.pc=new RTCPeerConnection({iceServers:['hitv.com','chat.bilibili.com','miwifi.com','cloudflare.com'].map(h=>({urls:'stun:stun.'+h+':3478'})),bundlePolicy:'max-bundle'});
   const dc=c.dc=pc.createDataChannel('hana-film-v1',{ordered:true});
   dc.binaryType='arraybuffer';
   dc.onclose=dc.onerror=()=>disconnect(c);
   dc.onmessage=e=>{c.queue=c.queue.then(()=>receive(c,e.data)).catch(()=>disconnect(c))};
   dc.onopen=()=>{
    try{hello(c)}catch{return disconnect(c)}
    c.pulse=setInterval(()=>{if(!document.hidden&&c.up){try{hello(c)}catch{disconnect(c)}}},15000)
   };
   pc.onconnectionstatechange=()=>{if(['closed','failed'].includes(pc.connectionState))disconnect(c)};
   const ws=c.ws=new WebSocket('wss://0.peerjs.com/peerjs?key=peerjs&id='+who+'&token='+code()+'&version=1.5.5');
   let signal=false,offered=false,answered=false;
   const send=async()=>{
    if(offered||c.closed||!signal||!pc.localDescription)return;
    if(pc.iceGatheringState!=='complete'&&!pc.localDescription.sdp.includes(' typ srflx '))await Promise.race([wait(950),new Promise(resolve=>pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete')resolve()},{once:true}))]);
    if(c.closed||offered||ws.readyState!==1)return;
    offered=true;
    ws.send(JSON.stringify({type:'OFFER',dst:pin.peer,payload:{type:'data',connectionId:rid,label:'hana-film-v1',serialization:'none',reliable:true,sdp:{type:'offer',sdp:pc.localDescription.sdp}}}))
   };
   ws.onmessage=async e=>{
    try{
     if(c.closed||typeof e.data!=='string'||e.data.length>54000)return;
     const o=JSON.parse(e.data);
     if(o.type==='OPEN'){signal=true;await send();return}
     if(['EXPIRE','ID-TAKEN','ERROR','LEAVE','INVALID-KEY'].includes(o.type)){if(!answered)disconnect(c);return}
     if(o.type==='ANSWER'&&o.src===pin.peer&&o.payload?.connectionId===rid&&o.payload?.sdp?.type==='answer'&&!answered){
      answered=true;await pc.setRemoteDescription(o.payload.sdp);ws.close()
     }
    }catch{disconnect(c)}
   };
   ws.onerror=ws.onclose=()=>{if(!answered)disconnect(c)};
   pc.createOffer().then(o=>pc.setLocalDescription(o)).then(send).catch(()=>disconnect(c))
  }catch{disconnect(c)}
  return c
 }
 async function ready(ms){
  const c=connection||start();if(!c||c.closed)return null;
  if(!c.up&&!await Promise.race([c.ready,wait(ms).then(()=>false)]))return null;
  for(let t=0;c.lock&&!c.closed&&t<30;t++)await wait(26);
  return c.closed||!c.up||c.lock?null:c
 }
 function transfer(c,name,i,signal,limit=9000000){
  if(!c||c.closed||signal?.aborted||c.pending.size>6)return Promise.reject(Error('无直传'));
  const id=++serial;
  return new Promise((ok,fail)=>{
   let tick,end,closed=false,prev=0;
   const done=()=>{closed=true;clearTimeout(tick);clearTimeout(end);signal?.removeEventListener('abort',abort);c.pending.delete(id)};
   const abort=()=>{if(closed)return;try{write(c,{cancel:id})}catch{}done();fail(Error('直传中断'))};
   const stalled=()=>{abort();disconnect(c)};
   const touch=()=>{if(Date.now()-prev>140){prev=Date.now();clearTimeout(tick);tick=setTimeout(stalled,10600)}};
   c.pending.set(id,{name,i,limit,touch,fail:abort,ok:b=>{done();ok(b)}});
   end=setTimeout(stalled,42000);
   tick=setTimeout(stalled,5600+Math.max(0,c.pending.size-1)*8500);
   signal?.addEventListener('abort',abort,{once:true});
   try{write(c,{id,part:name,i})}catch{abort()}
  })
 }
 function boot(){
  const b=$('#route');
  if(!b)return;
  if(!permitted){b.hidden=true;return}
  b.hidden=false;b.onclick=()=>{
   opt=!opt;try{localStorage.setItem('flower-route',opt?'auto':'web')}catch{}
   if(!opt){disconnect(connection);status('off')}
   else{hold=0;start(true)}
  };
  if(!opt)status('off');else start();
  window.addEventListener('pagehide',()=>disconnect(connection));
  window.addEventListener('offline',()=>disconnect(connection));
  window.addEventListener('online',()=>{hold=0;start()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)start()});
  setInterval(()=>{if(!document.hidden&&!connection)start()},20000)
 }
 return {start,ready,transfer,boot,get current(){return connection?.up?connection:null},get available(){return permitted&&opt},get bytes(){return bytes}}
})();


function applyProjection(doc){
 const prev=waiting||edition;
 if(prev){
  const a=prev.versions[0],b=doc.versions[0];
  if(Date.parse(doc.updated)<Date.parse(prev.updated)||a?.id===b?.id||
      a?.id?.startsWith('hibiki-')&&(a.frames>b.frames||a.master&&!b.master))return
 }
 if(theater.open||photo.open){waiting=doc;notify();return}
 render(doc,!active||active.id===edition?.versions[0]?.id?null:active.id)
}
async function requestAsset(src,opts,allowRepo,stream){
 const path=approvedPart(src),name=path.slice(7);
 if(!lane.available||opts.signal?.aborted)return requestWeb(src,opts,allowRepo,stream);
 async function desk(c){
  const bytes=await lane.transfer(c,name,0,opts.signal);
  return new Response(bytes,{headers:{'Content-Type':name.endsWith('m3u8')?'application/vnd.apple.mpegurl':'video/mp4'}})
 }
 if(!lane.current&&opts.cache==='reload'&&lane.available)lane.start(true);
 const c=await lane.ready(name.endsWith('m3u8')?1250:opts.cache==='reload'?4400:230);
 if(c){
  try{return await desk(c)}catch(e){
   if(opts.signal?.aborted)throw e;
   if(!lane.current&&opts.cache!=='reload'){
    lane.start(true);
    const next=await lane.ready(4600);
    if(next)try{return await desk(next)}catch{}
   }
  }
 }
 if(!c&&name.endsWith('m3u8')){
  // If the first request to the public site stalls while the computer
  // is waking, use whichever genuine copy is available first.
  const root=requestWeb(src,opts,allowRepo,stream).then(async r=>{
   if(!r?.ok)throw Error('网页线路');
   const b=await r.arrayBuffer();
   if(b.byteLength>49000||b.byteLength<64)throw Error('目录长度');
   return new Response(b)
  });
  return Promise.any([root,lane.ready(7100).then(x=>desk(x))])
 }
 return requestWeb(src,opts,allowRepo,stream)
}
function saveBlob(blob,file,box,remove){
 const href=URL.createObjectURL(blob),link=el('a');
 link.href=href;link.download=file;link.hidden=true;box.append(link);link.click();link.remove();
 setTimeout(()=>{URL.revokeObjectURL(href);remove?.().catch(()=>{})},120000)
}
// A short-lived, per-click download response. The player, pictures,
// playlists and online updates all remain outside the worker's scope.
async function openFilmSink(v,job){
 if(!navigator.serviceWorker||!globalThis.TransformStream||!globalThis.MessageChannel||!isSecureContext)return null;
 const base=new URL('./',location.href);
 const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 const scope=new URL('receive/'+id+'/',base).href;
 const file=new URL('receive-mp4.js',base);
 let reg,box,port,writer,ended=false,active=false,finished=0;
 const signal=job.signal;
 const abort=()=>{if(writer&&!ended)writer.abort().catch(()=>{});release()};
 const release=()=>{
  if(ended)return;
  ended=true;signal.removeEventListener('abort',abort);window.removeEventListener('pagehide',abort);
  port?.close();box?.remove();
  if(reg&&reg.scope===scope)reg.unregister().catch(()=>{})
 };
 function within(task,ms){
  return new Promise((resolve,reject)=>{
   const fail=()=>stop(reject,new Error('浏览器下载未就绪'));
   const timer=setTimeout(fail,ms);
   function stop(fn,val){clearTimeout(timer);signal.removeEventListener('abort',fail);fn(val)}
   signal.addEventListener('abort',fail,{once:true});
   task.then(x=>stop(resolve,x),e=>stop(reject,e));
   if(signal.aborted)fail()
  })
 }
 try{
  const registered=navigator.serviceWorker.register(file.href,{scope,updateViaCache:'none'});
  registered.then(r=>{if(ended&&r.scope===scope)r.unregister().catch(()=>{})}).catch(()=>{});
  reg=await within(registered,9000);
  if(reg.scope!==scope)throw Error('下载目录不符');
  const worker=reg.active||reg.waiting||reg.installing;
  if(!worker||worker.scriptURL!==file.href)throw Error('下载组件不可用');
  if(worker.state!=='activated'){
   await within(new Promise((resolve,reject)=>{
    function state(){
     if(worker.state==='activated'||worker.state==='redundant'){
      worker.removeEventListener('statechange',state);
      if(worker.state==='activated')resolve();else reject(Error('不能启动下载'))
     }
    }
    worker.addEventListener('statechange',state);state()
   }),6000)
  }
  const link=new MessageChannel(),stream=new TransformStream();
  writer=stream.writable.getWriter();port=link.port1;
  writer.closed.catch(()=>{if(active&&!ended)job.abort()});
  const start=new Promise((resolve,reject)=>{
   port.onmessage=e=>{
    if(e.data==='prepared'&&!box){
     box=document.createElement('iframe');
     box.hidden=true;box.title='保存影片';
     box.src=scope+'film.mp4';document.body.append(box)
    }else if(e.data==='opened'&&box)resolve();
    else reject(Error('下载通道不可用'))
   };
   port.onmessageerror=()=>reject(Error('下载通道不可用'))
  });
  worker.postMessage({op:'screening-file-1',nonce:id,name:v.filename,bytes:v.bytes,body:stream.readable},[link.port2,stream.readable]);
  await within(start,6500);
  if(signal.aborted)throw Error('取消');
  active=true;
  signal.addEventListener('abort',abort,{once:true});window.addEventListener('pagehide',abort,{once:true});
  return {
   async write(packet){
    const n=packet.byteLength;
    if(ended||n<=0||finished+n>v.bytes)throw Error('传片长度不符');
    await within(writer.write(new Uint8Array(packet)),60000);finished+=n
   },
   async close(){
    if(ended||finished!==v.bytes)throw Error('传片未完成');
    active=false;
    await within(writer.close(),60000);
    setTimeout(release,2000)
   },
   abort
  }
 }catch{abort();return null}
}
async function downloadOriginal(v){
 if(saving){$('#collect').scrollIntoView({block:'nearest'});return}
 const controls=$('#collect'),bar=controls.querySelector('progress'),cancel=$('#cancelSave');
 const job=new AbortController();saving=job;
 const digest=v.sha256?.slice(7);
 let path,dir,writable,sink,received=0,done=false;
 controls.hidden=false;bar.value=0;cancel.hidden=false;cancel.onclick=()=>job.abort();
 say('#saving','正在选择下载线路');
 const close=async()=>{if(dir&&path)await dir.removeEntry(path).catch(()=>{})};
 const free=async()=>{sink?.abort();try{await writable?.abort()}catch{}await close()};
 const handOver=()=>{
  const link=el('a');link.href=url(v.src);link.download=v.filename;link.hidden=true;
  controls.append(link);link.click();link.remove();toast('已改用网页下载原文件')
 };
 try{
  let c=await lane.ready(lane.available?4100:0);
  if(!digest||!c?.ranges?.has(digest)||!Number.isSafeInteger(v.bytes)||v.bytes<1||v.bytes>=2**31)throw Error('未连接');
  const parts=[],unit=c.unit;
  if(v.bytes>100000000)sink=await openFilmSink(v,job);
  if(!sink&&v.bytes>100000000&&navigator.storage?.getDirectory){
   try{
    const quota=await navigator.storage.estimate();
    if(quota.quota-quota.usage>v.bytes*1.14){
     dir=await navigator.storage.getDirectory();
     path='hana-'+crypto.randomUUID()+'.mp4';
     const file=await dir.getFileHandle(path,{create:true});
     writable=await file.createWritable()
    }
   }catch{await free();dir=path=writable=null}
  }
  const start=performance.now();
  const count=Math.ceil(v.bytes/unit);
  const inFlight=new Map();
  let width=1,controller=new AbortController(),streak=0;
  job.signal.addEventListener('abort',()=>controller.abort(),{once:true});
  // Keep a single written prefix. A retry discards only uncommitted
  // requests. A new session must advertise exactly this signed release.
  const stop=()=>{
   if(job.signal.aborted)throw Error('已取消')
  };
  const backoff=ms=>new Promise(resolve=>{
   const end=()=>{clearTimeout(timer);job.signal.removeEventListener('abort',end);resolve()};
   const timer=setTimeout(end,ms);job.signal.addEventListener('abort',end,{once:true})
  });
  function queue(index){
   if(index>=count||inFlight.has(index))return;
   const sent=performance.now();
   const packet=lane.transfer(c,digest,index,controller.signal,unit)
    .then(body=>({body,elapsed:performance.now()-sent}),()=>({body:null}));
   inFlight.set(index,packet)
  }
  async function resume(){
   controller.abort();inFlight.clear();width=1;streak=0;
   controller=new AbortController();
   for(const ms of [160,650,1300,2100,3300]){
    stop();
    if(!lane.available)break;
    say('#saving','保留进度 · '+mb(received)+' / '+mb(v.bytes)+'　正在重连');
    await backoff(ms);stop();
    lane.start(true);
    const bridge=await lane.ready(9400);
    stop();
    if(bridge?.ranges?.has(digest)&&bridge.unit===unit&&!bridge.closed){
     c=bridge;
     return
    }
   }
   throw Error('暂时无法直传')
  }
  try{
   for(let i=0;i<count;i++){
    let body,elapsed;
    for(let tries=0;;tries++){
     stop();
     queue(i);
     if(width===2)queue(i+1);
     ({body,elapsed}=await inFlight.get(i));inFlight.delete(i);
     stop();
     if(body)break;
     if(tries>=3)throw Error('重试后仍然中断');
     await resume()
    }
    if(i*unit!==received||body.byteLength!==Math.min(v.bytes-received,unit))throw Error('分块大小');
    if(elapsed<3000){if(++streak>=2)width=2}else{streak=0;width=1}
    const length=body.byteLength;
    if(sink)await sink.write(body);
    else if(writable)await writable.write(body);
    else parts.push(new Blob([body]));
    received+=length;bar.value=100*received/v.bytes;
    const rate=received/Math.max(1,(performance.now()-start)/1000);
    say('#saving','电脑直传 · '+mb(received)+' / '+mb(v.bytes)+'　'+mb(rate)+'/s')
   }
  }finally{controller.abort();inFlight.clear()}
  if(job.signal.aborted||received!==v.bytes)throw Error('已停止');
  if(sink){
   await sink.close();done=true;toast('已发送完整影片，请在浏览器下载列表查看');return
  }
  let file;
  if(writable){
   await writable.close();
   file=await (await dir.getFileHandle(path)).getFile()
  }else file=new Blob(parts,{type:'video/mp4'});
  if(file.size!==v.bytes||job.signal.aborted)throw Error('未完成');
  saveBlob(file,v.filename,controls,close);done=true;toast('原文件已交给浏览器保存')
 }catch{
  if(!done)await free();
  if(!job.signal.aborted)handOver()
 }finally{controls.hidden=true;saving=null}
}


async function requestWeb(src,opts,allowRepo,stream){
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
  a.href=url(v.src);a.download=v.filename;a.title='下载高清原文件 · '+mb(v.bytes);
  a.onclick=e=>{if(lane.available&&v.sha256&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();downloadOriginal(v)}};return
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
  async function clientPull(){
   while(index<src.length){
    const i=index++,b=await pull(src[i]);
    if(op.signal.aborted)throw Error('停止');
    pieces[i]=b;received+=b.size;bar.value=100*received/v.bytes;
    say('#saving',(lane.current?'电脑直传 · ':'在线版 · ')+mb(received)+' / '+mb(v.bytes))
   }
  }
  if(lane.current)await clientPull();
  else await Promise.all([clientPull(),clientPull(),clientPull()]);
  if(received!==v.bytes||op.signal.aborted)throw Error('不完整');
  saveBlob(new Blob(pieces,{type:'video/mp4'}),v.filename,box);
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
function screen(item,from=0){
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
  const when=vid.currentTime||(!vid.readyState?from:0),shouldPlay=!vid.paused||when<.1||!vid.readyState;
  vid.onerror=()=>{if(theater.open)$('#videoError').hidden=false};
  if(item.instant){$('#videoError').hidden=false;return}
  vid.src=url(item.preview||item.src);
  if(when>.1)vid.currentTime=when;
  if(shouldPlay)vid.play().catch(e=>{if(e.name==='NotSupportedError')$('#videoError').hidden=false})
 };
 const native=src=>{
  vid.src=src;
  if(from)vid.addEventListener('loadedmetadata',()=>{vid.currentTime=from},{...opts,once:true});
  vid.play().catch(e=>{if(e.name==='NotSupportedError')direct()})
 };
 if(!stream)return direct();
 vid.onerror=direct;
 const mime='video/mp4; codecs="avc1.'+stream.codec+',mp4a.40.2"';
 const Source=window.MediaSource||window.ManagedMediaSource;
 if(!lane.available&&!stream.shelf&&vid.canPlayType('application/vnd.apple.mpegurl')){
  native(url(stream.src));return
 }
 if(!Source||!Source.isTypeSupported(mime)){
  if(vid.canPlayType('application/vnd.apple.mpegurl')){
   native(stream.shelf&&(!stream.pages||stream.pages.length<stream.parts+1)?directURL(url(stream.src)):url(stream.src));return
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
   let jump=from;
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
     // Select the correct segment immediately, even if metadata is
     // still pending. Do not fetch the first segment on a late entry.
     const now=jump||vid.currentTime||0;
     if(jump&&vid.readyState>=1){vid.currentTime=jump;jump=0}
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
   if(from)vid.addEventListener('loadedmetadata',()=>{if(jump){vid.currentTime=jump;jump=0}pump()},{...opts,once:true});
   sb.addEventListener('error',direct,opts);sb.addEventListener('updateend',pump,opts);
   for(const e of ['timeupdate','seeking','waiting','playing','play'])vid.addEventListener(e,pump,opts);
   pump()
  }catch{direct()}
 },{...opts,once:true});
 vid.play().catch(e=>{if(e.name==='NotSupportedError')direct()})
}
function play(item,from=0,poster=item.poster){
 if(theater.open)return;chosen(item);say('#theater span',item.label+'　·　'+dur(item.seconds));$('#videoError').hidden=true;
 vid.poster=url(poster);theater.showModal();screen(item,from)
}
$('#watch').onclick=()=>play(active);
for(const d of [photo,theater]){
 d.querySelector('button').onclick=()=>d.close();
 d.addEventListener('click',e=>{if(e.target===d)d.close()})
}
theater.onclose=()=>{detach();vid.onerror=null;vid.pause();vid.removeAttribute('src');vid.load();if(waiting)resumeLatest()};
photo.onclose=()=>{photoLoad++;atPhoto=-1;swipeFrom=null;resumeLatest()};
function resumeLatest(){
 if(waiting&&!photo.open&&!theater.open)render(waiting,active?.id===edition.versions[0]?.id?null:active?.id)
}
let atPhoto=-1,swipeFrom=null,photoLoad=0;
const codeAt=frame=>[Math.floor(frame/1800),Math.floor(frame/30)%60].map(two).join(':');
function photoTime(still,v){
 return Number.isSafeInteger(still.frame)&&still.frame>=0&&v?.id.startsWith('hibiki-')&&still.frame<v.frames?still.frame/30:null
}
function showStill(i){
 const pos=edition.stills.indexOf(i),size=edition.stills.length;
 if(pos<0)return;
 const p=photo.querySelector('.plate img'),err=photo.querySelector('.plateError'),id=++photoLoad;
 atPhoto=pos;err.hidden=true;swipeFrom=null;
 say('#photo .dialogBar span',i.alt);say('#photoNumber',two(pos+1)+' / '+two(size));
 for(const name of ['#earlier','#later'])$(name).hidden=size<2;
 const v=edition.versions[0],cue=photoTime(i,v),go=$('#screenHere');
 go.hidden=cue===null;go.onclick=null;
 if(cue!==null){
  say('#screenHere b','从 '+codeAt(i.frame)+' 播放');
  go.setAttribute('aria-label','从 '+dur(cue)+' 播放《花信》');
  go.onclick=()=>{photo.close();play(v,cue,i.src)}
 }
 const thumb=i.thumb&&url(i.thumb),src=url(i.src);
 p.alt=i.alt;
 if(thumb){
  p.src=thumb;
  const proof=new Image();
  proof.onload=()=>{if(id===photoLoad)p.src=src};
  proof.onerror=()=>{if(id===photoLoad)err.hidden=false};
  proof.src=src
 }else p.src=src;
 if(!photo.open)photo.showModal()
}
function flip(by){
 if(!photo.open||atPhoto<0)return;
 const all=edition.stills;
 showStill(all[(atPhoto+by+all.length)%all.length])
}
$('#earlier').onclick=()=>flip(-1);$('#later').onclick=()=>flip(1);
photo.addEventListener('keydown',e=>{
 if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();flip(e.key==='ArrowRight'?1:-1)
 }
});
const paper=$('#photo .plate');
paper.addEventListener('pointerdown',e=>{
 swipeFrom=e.isPrimary&&e.button===0&&(!window.visualViewport||window.visualViewport.scale<=1.02)?[e.pointerId,e.clientX,e.clientY]:null;
 if(swipeFrom)paper.setPointerCapture(e.pointerId)
});
paper.addEventListener('pointercancel',()=>{swipeFrom=null});
paper.addEventListener('pointerup',e=>{
 let first=swipeFrom;swipeFrom=null;
 if(!first||first[0]!==e.pointerId)return;
 const dx=e.clientX-first[1],dy=e.clientY-first[2];
 if(Math.abs(dx)>40&&Math.abs(dx)>1.6*Math.abs(dy))flip(dx>0?-1:1)
});
// Separate, complete encode with the same audio. Bind it to the
// approved master so a subsequent cut cannot inherit a stale file.
function addSmallerPrint(about,v){
 const print={"master":"sha256:05610376f6b83340fd0b86ddc086dc1299e720ed66b42cfcc04b29dba555a427","id":"hibiki-7574-18f6b2136c896df4","frames":7574,"url":"https://github.com/tycofficial/qianbenying/releases/download/screening/Senbonzakura-Hanadayori-7574f-c1256278f9-1080p30-Compact.mp4","filename":"Senbonzakura-Hanadayori-7574f-c1256278f9-1080p30-Compact.mp4","bytes":471662961,"sha256":"sha256:c1256278f92aeb45c93fbb25c33820343f6186750a238b42488dc16d69f4d7a1"};
 if(v.instant||!v.master||v.sha256!==print.master||v.frames!==print.frames||v.id!==print.id)return;
 const bar=about.querySelector('.legend'),save=el('a','miniSave');
 const size=mb(print.bytes),title='完整轻量版 · 1080p · 与高清版音轨相同 · '+size;
 saveLink(save,{...print,src:print.url,instant:false});
 save.title=title;
 save.setAttribute('aria-label','下载'+v.label+'的轻量版，1080p，'+size);
 save.append(glyph('save'),document.createTextNode('轻量下载'),el('span','miniBytes',size));
 bar.classList.add('hasSmallPrint');bar.append(save)
}
function render(data,id){
 const prev=edition;edition=data;waiting=null;$('#notice').hidden=true;
 const f=$('#cuts');f.replaceChildren();
 for(const v of data.versions){
  let row=el('article','cut'),preview=button('thumb','',()=>play(v)),art=el('img');
  preview.setAttribute('aria-label','播放'+v.label);art.alt='';art.src=url(v.poster);preview.append(art,glyph('play'));
  let about=el('div','cutText');about.append(el('h3','',v.label),el('p','',v.description),el('div','legend',dur(v.seconds)+'　·　'+mb(v.bytes)+(v.silent?'　·　无声':'')));
  addSmallerPrint(about,v);
  let actions=el('div','cutActions'),pick=button('select','切换版本',()=>chosen(v,true));
  const d=el('a','link','下载');d.prepend(glyph('save'));saveLink(d,v);d.setAttribute('aria-label','下载'+v.label);
  actions.append(pick,d);row.append(preview,about,actions);f.append(row)
 }
 let gallery=$('#gallery');gallery.replaceChildren();
 for(const i of data.stills){
  let b=button('tile','',()=>showStill(i)),r=el('div','frame'),p=el('img');
  p.loading='lazy';p.decoding='async';p.alt='';
  if(i.thumb)p.addEventListener('error',()=>{p.src=url(i.src)},{once:true});
  p.src=url(i.thumb||i.src);r.append(p,glyph('plus'));
  b.append(r,el('span','stillName',i.alt));
  if(photoTime(i,data.versions[0])!==null)b.append(el('small','',codeAt(i.frame)));
  gallery.append(b)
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
  await Promise.allSettled(todo);ok=ok||!!lane.current;syncStatus(ok);
  if(!ok&&(!edition||manual)){const a=$('#notice');a.hidden=false;a.textContent='暂时无法连接，已保留当前版本。';if(!edition)say('#release','等待连接')}
  else if(ok&&!waiting){$('#notice').hidden=true;if(manual&&!changed)toast('当前已是最新版本')}
 }finally{reading=false;$('#refresh').disabled=false}
}
$('#refresh').onclick=()=>{lane.start(true);update(true)};
$('#share').onclick=async()=>{try{await navigator.clipboard.writeText(location.origin+location.pathname);toast('放映室链接已复制')}catch{window.prompt('复制放映室链接',location.origin+location.pathname)}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()});
try{const first=document.querySelector('#filmIndex');if(first)render(validate(JSON.parse(first.textContent)))}catch{}
lane.boot();
window.addEventListener('online',()=>update());
window.addEventListener('pageshow',e=>{if(e.persisted)update()});
setInterval(()=>{if(!document.hidden)update()},15000);update();
