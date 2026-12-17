// npm run web이 만든 파일. 직접 고치지 않는다.
const CACHE = 'jelly-stack-2de218e4dbf9';
const FILES = ["./","app.css","fonts/GothicA1-Bold.ttf","fonts/GothicA1-Medium.ttf","fonts/Jua-Regular.ttf","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","index.html","js/app.js","js/core/data.js","js/core/dates.js","js/core/routines.js","js/core/stats.js","js/data/flavors.js","js/data/icons.js","js/data/themes.js","js/platform.js","js/screens/calendar.js","js/screens/edit.js","js/screens/guide.js","js/screens/home.js","js/screens/manage.js","js/screens/theme.js","js/screens/trend.js","js/store/indexeddb.js","js/store/memory.js","js/store/sqlite.js","js/store/store.js","js/ui/dom.js","js/ui/jelly.js","js/ui/sound.js","js/vendor/capacitor.js","manifest.webmanifest"];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('jelly-stack-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// 저장해 둔 파일을 먼저 쓴다. 기록은 여기를 거치지 않고 기기 안에만 있다.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req.mode === 'navigate' ? './' : req, { ignoreSearch: true });
    return hit || fetch(req);
  }));
});
