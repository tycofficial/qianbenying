'use strict';
// One foreground download per dedicated subdirectory. No site or media
// routes, storage, scheduled tasks or network requests in this worker.
const root=new URL('./',self.location.href).href;
const scope=self.registration.scope;
const target=scope+'film.mp4';
let ticket=null;
self.addEventListener('message',ev=>{
 const d=ev.data,port=ev.ports[0];
 if(ticket||!port||!d||d.op!=='screening-file-1')return;
 if(!ev.source||ev.source.type!=='window')return;
 const from=new URL(ev.source.url);
 if(![root,root+'index.html'].includes(from.origin+from.pathname))return;
 if(!/^[a-f0-9]{32}$/.test(d.nonce)||scope!==root+'receive/'+d.nonce+'/')return;
 if(!Number.isSafeInteger(d.bytes)||d.bytes<=0||d.bytes>=2**31)return;
 if(typeof d.name!=='string'||!/^[\p{L}\p{N}\p{M}·ー（）()・ _-]{1,112}\.mp4$/u.test(d.name))return;
 if(!(d.body instanceof ReadableStream)||d.body.locked)return;
 ticket={name:d.name,bytes:d.bytes,body:d.body,port};
 port.postMessage('prepared')
});
self.addEventListener('fetch',ev=>{
 const r=ev.request;
 if(r.method!=='GET'||r.url!==target||!ticket)return;
 const item=ticket;ticket=null;
 const file=encodeURIComponent(item.name).replace(/[()']/g,x=>'%'+x.charCodeAt(0).toString(16));
 const headers=new Headers({
  'Content-Type':'application/octet-stream',
  'Content-Disposition':"attachment; filename=\"Senbonzakura-1080p30.mp4\"; filename*=UTF-8''"+file,
  'Content-Length':String(item.bytes),
  'Cache-Control':'no-store, no-transform',
  'Cross-Origin-Resource-Policy':'same-origin',
  'X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'none'; frame-ancestors 'self'"
 });
 ev.respondWith(new Response(item.body,{headers}));
 item.port.postMessage('opened');item.port.close()
});