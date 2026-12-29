self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
// No archive or account response is stored in Cache Storage.
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url);
 if(u.origin===self.location.origin&&event.request.mode==='navigate')
 event.respondWith(fetch(event.request).catch(()=>new Response('<html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="background:#101217;color:white;font:18px system-ui;padding:10vw"><h1>Seyir</h1>Bağlantı yok. İnternet geldiğinde sayfayı yenile.</body></html>',{headers:{'Content-Type':'text/html; charset=utf-8'}})))
});
