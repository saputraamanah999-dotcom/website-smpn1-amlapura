// Conservative service worker: caches only same-origin static assets and a
// fallback copy of the public shell. It NEVER caches /api responses, admin or
// portal pages, so private data is never stored in a shared cache.
const CACHE = 'smpn1-public-v1-logo2';
const PRECACHE = ['/', '/logo.png', '/manifest.webmanifest', '/robots.txt'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // never cache API responses

  if (req.mode === 'navigate') {
    // Network-first for pages; fall back to the cached public shell when offline.
    if (url.pathname.startsWith('/admin') || url.pathname.startsWith('/portal')) return;
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('/', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  if (url.pathname.startsWith('/assets/') || /\.(svg|png|jpe?g|webp|gif|css|js|woff2?)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
      )
    );
  }
});

/* ===========================================================================
   WEB PUSH — notifikasi browser (diperbarui 26 Des 2026)
   Pesan dikirim server (web-push VAPID) saat ada kiriman publik baru untuk
   staf, atau kabar personal (peminjaman buku, nilai tugas, pengajuan izin)
   untuk warga sekolah. Format pesan JSON: { title, body, url }.
=========================================================================== */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'SMP Negeri 1 Amlapura', body: event.data ? event.data.text() : '' };
  }
  const title = String(data.title || 'SMP Negeri 1 Amlapura').slice(0, 120);
  const body = String(data.body || '').slice(0, 300);
  const url = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/';
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: 'smpn1-' + url,
      data: { url },
    }).catch(() => {})
  );
});

// Klik notifikasi → buka/fokus situs pada URL terkait.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const hit = all.find((c) => c.url === target);
    if (hit && 'focus' in hit) return hit.focus();
    const any = all.find((c) => 'focus' in c);
    if (any) {
      try { any.postMessage({ type: 'navigate', url: target }); } catch { /* abaikan */ }
      return any.focus();
    }
    return self.clients.openWindow(target);
  })());
});
