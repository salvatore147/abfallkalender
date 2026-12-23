// Benachrichtigungen (OneSignal Web Push) – muss ganz oben stehen
try { importScripts('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js'); } catch (e) {}
// Offline-Speicher der App. Bei jeder neuen Version VERSION hochzaehlen.
const VERSION = 'abfall-v21';
const DATEIEN = ['./', 'index.html', 'manifest.webmanifest', 'fraunces-600.ttf', 'manrope-500.ttf', 'manrope-700.ttf',
  'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.hostname === 'cdnjs.cloudflare.com') { // PDF-/Excel-Bibliotheken: einmal laden, dann offline
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(n => { const k = n.clone(); caches.open(VERSION).then(c => c.put(e.request, k)); return n; })));
    return;
  }
  if (url.origin !== location.origin) return; // Google-Daten nie zwischenspeichern
  if (e.request.mode === 'navigate') {
    // Seite: erst Netz (damit Updates ankommen), offline aus dem Speicher
    e.respondWith(fetch(e.request, { cache: 'no-store' }).then(r => { const k = r.clone(); caches.open(VERSION).then(c => c.put('index.html', k)); return r; })
      .catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
