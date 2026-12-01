// 화면 파일만 캐시한다. Supabase 등 외부 요청과 고객 데이터는 캐시하지 않는다.
const CACHE = 'sales-hub-v3';
const SHELL = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-64.png'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || caches.match('./')))
  );
});

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Sales Hub', {
    body: d.body || '',
    icon: 'icon-192.png?v=2',
    badge: 'icon-192.png?v=2',
    tag: d.tag || 'sales-hub',
    lang: 'ko',
    // PC에서는 닫을 때까지 화면에 남긴다(민규 요청 2026-12-01: 팝업이 바로 사라짐). 지원하지 않는 기기는 무시한다.
    requireInteraction: true,
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      // 열려 있는 화면이 있으면 앞으로 가져오고 알림함을 펼치게 한다
      if (list.length) return list[0].focus().then((c) => { (c || list[0]).postMessage({ noti: 1 }); });
      return self.clients.openWindow(self.registration.scope);
    })
  );
});
