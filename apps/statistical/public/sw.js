// Created by Jan Armel Java Ajeno. Copyright (c) 2026. All rights reserved.
// Offline support. Only this site's own files are cached. User data is never stored here.
const CACHE = 'srw-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('srw-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  event.respondWith(
    fetch(event.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(event.request, copy)); return res; }
      // A part of an older version that was removed from the site: a page opened before the update still needs it.
      return url.pathname.includes('/assets/') ? caches.match(event.request).then((hit) => hit ?? res) : res;
    }).catch(() => caches.match(event.request).then((hit) => hit ?? caches.match('./'))),
  );
});
