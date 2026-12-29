const VERSION='98b7e944d65d';
const FILES=[
  "apple-touch-icon.png",
  "back/1.png",
  "back/11.jpg",
  "back/12.jpg",
  "back/13.jpg",
  "back/14.jpg",
  "back/36.jpg",
  "back/37.jpg",
  "back/44.gif",
  "back/45.gif",
  "back/46.gif",
  "back/47.gif",
  "back/48.gif",
  "back/49.gif",
  "back/9.jpg",
  "back/monochrome.jpg",
  "back/zxc.gif",
  "back/zxc2.gif",
  "color-thief.umd.js",
  "css/all.min.css",
  "fox-adaptive.png",
  "fox-mask.png",
  "icon192.png",
  "index.html",
  "js/backgrounds.js",
  "js/clock.js",
  "js/customStations.js",
  "js/db.js",
  "js/equalizer.js",
  "js/layout.js",
  "js/main.js",
  "js/particles.min.js",
  "js/player.js",
  "js/radio.js",
  "js/settings.js",
  "js/stations.js",
  "js/themes.js",
  "js/ui.js",
  "logo1.png",
  "manifest.json",
  "pwa.js",
  "settings.css",
  "tailwind.css",
  "webfonts/fa-brands-400.woff2",
  "webfonts/fa-regular-400.woff2",
  "webfonts/fa-solid-900.woff2",
  "webfonts/fa-v4compatibility.woff2"
];
const root=self.registration.scope;
const prefix='967-ios:'+root+':', name=prefix+VERSION;
const assets=new Set(FILES.map(path=>new URL(path,root).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
    const cache=await caches.open(name);
    await cache.addAll([...assets].map(url=>new Request(url,{cache:'reload',redirect:'error'})));
    await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
    for(const k of await caches.keys()) if(k.startsWith(prefix)&&k!==name) await caches.delete(k);
    await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
    const req=event.request;
    if(req.method!=='GET'||!req.url.startsWith(root)||req.headers.has('range'))return;
    const url=new URL(req.url);
    url.search='';
    const target=url.href===root ? root+'index.html' : url.href;
    if(!assets.has(target))return;
    event.respondWith(caches.open(name).then(async cache=>(await cache.match(target))||fetch(req)));
});
