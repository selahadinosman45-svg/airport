const CACHE='airport-briefings-offline-v17';
const ASSETS=["./data.js","./domestic-tables.js","./fcom-bulletins.js","./README.md","./app.js","./index.html","./style.css","./api-config.js","./live-briefings.json","./domestic-pages/HAAM.jpg","./domestic-pages/HAAX.jpg","./domestic-pages/HABC.jpg","./domestic-pages/HABD.jpg","./domestic-pages/HADC.jpg","./domestic-pages/HADD.jpg","./domestic-pages/HADR.jpg","./domestic-pages/HAGB.jpg","./domestic-pages/HAGM.jpg","./domestic-pages/HAGN.jpg","./domestic-pages/HAGO.jpg","./domestic-pages/HAJJ.jpg","./domestic-pages/HAJM.jpg","./domestic-pages/HAKD.jpg","./domestic-pages/HALA.jpg","./domestic-pages/HALL.jpg","./domestic-pages/HAMK.jpg","./domestic-pages/HANK.jpg","./domestic-pages/HASM.jpg","./domestic-pages/HASO.jpg","./domestic-pages/HASR.jpg","./domestic-pages/HCGR.jpg","./domestic-pages/HCMF.jpg","./domestic-pages/HCMH.jpg","./domestic-pages/HJWW.jpg","./domestic-pages/HUEN.jpg","./domestic-pages/diagrams/HAAM-runway.jpg","./domestic-pages/diagrams/HAAX-runway.jpg","./domestic-pages/diagrams/HABC-runway.jpg","./domestic-pages/diagrams/HABD-runway.jpg","./domestic-pages/diagrams/HADC-runway.jpg","./domestic-pages/diagrams/HADD-runway.jpg","./domestic-pages/diagrams/HADR-runway.jpg","./domestic-pages/diagrams/HAGB-runway.jpg","./domestic-pages/diagrams/HAGM-runway.jpg","./domestic-pages/diagrams/HAGN-runway.jpg","./domestic-pages/diagrams/HAGO-runway.jpg","./domestic-pages/diagrams/HAJJ-runway.jpg","./domestic-pages/diagrams/HAJM-runway.jpg","./domestic-pages/diagrams/HAKD-runway.jpg","./domestic-pages/diagrams/HALA-runway.jpg","./domestic-pages/diagrams/HALL-runway.jpg","./domestic-pages/diagrams/HAMK-runway.jpg","./domestic-pages/diagrams/HANK-runway.jpg","./domestic-pages/diagrams/HASM-runway.jpg","./domestic-pages/diagrams/HASO-runway.jpg","./domestic-pages/diagrams/HASR-runway.jpg","./domestic-pages/diagrams/HCGR-runway.jpg","./domestic-pages/diagrams/HCMF-runway.jpg","./domestic-pages/diagrams/HCMH-runway.jpg","./domestic-pages/diagrams/HJWW-runway.jpg","./domestic-pages/diagrams/HUEN-runway.jpg","./attachments/Readme.md","./attachments/acc/55F4088C-650B-4C7B-A71A-DCFECFF7EDCB.jpeg","./attachments/acc/Readme.md","./attachments/acc/7D6B8D8D-4DAA-4210-BB92-F5B7DAADC58F.jpeg","./attachments/ist/Readme.md","./attachments/ist/30E6E6F2-3302-4DC3-9E29-8AB8F2634C82.pdf","./attachments/ist/388DB1DC-8A90-4B0A-B56B-5BA931EFE97F.pdf","./attachments/hga/Readme.md","./attachments/hga/9E3EE150-9A7C-435E-BDB6-3FC085706212.jpeg","./attachments/hga/1339FADA-106B-4612-8173-975A67B442C8.pdf","./attachments/hga/D0DE1EB3-7AF2-4730-AE93-71E6799D6606.pdf","./attachments/hga/1F1E1817-1DD4-401B-B2D5-DE70AE3C989E.pdf","./attachments/hga/C848C9C4-97FF-45E1-9B53-C3F472EB97A7.pdf","./attachments/sez/09DBFBB4-344E-4602-A192-BE182A677A01.pdf","./attachments/sez/Readme.md","./attachments/sez/D567E8B1-BD1B-4A3D-ADB5-4464D224ED34.pdf","./attachments/ggr/FF6EDD5D-2591-40F4-86FF-5325409F26D7.jpeg","./attachments/ggr/Readme.md","./attachments/ggr/DF2A4251-CCA5-4CC4-B006-C0A9CE8CC69B.png","./attachments/ggr/CC3E9796-ECFD-4665-8654-30E6FFAF8270.jpeg","./attachments/ggr/171E95F0-D7BF-4286-B9B0-836931C928EA.jpeg","./attachments/tlv/53CF426E-AE01-4804-A498-D86915F54136.pdf","./attachments/tlv/D85896EF-6180-44A1-B18F-D39AB18C2781.pdf","./attachments/tlv/Readme.md","./attachments/fbm/Readme.md","./attachments/fbm/30AE174D-38F8-498A-BBEE-2AD263C56152.pdf","./scripts/Readme.md","./scripts/refresh-briefings.mjs"];
self.addEventListener('install',event=>{event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(['./','./index.html','./style.css','./app.js','./data.js','./domestic-tables.js','./fcom-bulletins.js','./api-config.js']);
  await Promise.all(ASSETS.map(async url=>{try{const r=await fetch(url,{cache:'reload'});if(r.ok)await cache.put(url,r)}catch(e){}}));
  await self.skipWaiting();
})())});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{
  const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith('airport-briefings-')&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})())});
self.addEventListener('fetch',event=>{
  const req=event.request;if(req.method!=='GET')return;
  const url=new URL(req.url);if(url.origin!==self.location.origin)return;
  const isLive=url.pathname.endsWith('/live-briefings.json')||url.pathname.endsWith('live-briefings.json');
  if(isLive){event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{const fresh=await fetch(req);if(fresh.ok)await cache.put('./live-briefings.json',fresh.clone());return fresh}
    catch(e){return (await cache.match('./live-briefings.json'))||Response.error()}
  })());return}
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const hit=await cache.match(req,{ignoreSearch:true});if(hit)return hit;
    try{const fresh=await fetch(req);if(fresh.ok)await cache.put(req,fresh.clone());return fresh}
    catch(e){if(req.mode==='navigate')return (await cache.match('./index.html'))||Response.error();return Response.error()}
  })());
});
