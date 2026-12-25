/**
 * sw.js — Minimal safe network-first passthrough Service Worker
 * Enables native Desktop/Mobile PWA "Install App" prompt without caching stale API responses.
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.pathname.includes('/api/')) return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request)),
  );
});
