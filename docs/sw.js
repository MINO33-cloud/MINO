// 빌드 시 vite.config.ts가 VERSION / FILES 자리표시자를 채워 dist/sw.js로 쓴다.
const CACHE = 'busan-expo-06b1e7beb74c';
const FILES = ["./","./assets/index-B-9w6uzH.js","./assets/index-DyQ_MRgV.css","./assets/map-C3zbGHvz.png","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./index.html","./manifest.webmanifest"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('busan-expo-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// 캐시 우선: 느린 통신·비행기 모드에서도 바로 뜨게. 새 버전은 sw.js가 바뀌면 다음 실행 때 적용된다.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('./index.html').then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req)));
});
