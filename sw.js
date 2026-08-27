/* HIGROLAB — Service Worker
 * Cache-first para el "app shell" (HTML/CSS/JS propios) con actualización
 * en segundo plano (stale-while-revalidate), y cache runtime para three.js
 * (CDN) para que Solar Studio también abra sin conexión tras la primera visita.
 */
const VERSION = 'higrolab-v8.10.1-pwa1';
const SHELL_CACHE = `${VERSION}-shell`;
const RUNTIME_CACHE = `${VERSION}-runtime`;

const SHELL_FILES = [
  '/',
  '/index.html',
  '/calculadoras.html',
  '/calculadora-rocio.html',
  '/calculadora-sin-muro.html',
  '/perdidas-termicas.html',
  '/riesgo-moho.html',
  '/simulador-muro.html',
  '/simulador-solar.html',
  '/ventilacion-humedad.html',
  '/zona-interactiva.html',
  '/styles.css',
  '/rocio.js',
  '/manifest.json',
  '/assets/calculadora-sin-muro.css',
  '/assets/calculadora-sin-muro.js',
  '/assets/comunas-chile.js',
  '/assets/header-motion.js',
  '/assets/higrolab-compact.css',
  '/assets/higrolab-japandi.css',
  '/assets/higrolab-light-ui.css',
  '/assets/higrolab-petroleum-white.css',
  '/assets/higrolab-v882.css',
  '/assets/navigation.js',
  '/assets/perdidas-termicas.js',
  '/assets/reportes.js',
  '/assets/riesgo-moho.js',
  '/assets/simulador-muro.js',
  '/assets/solar-studio.css',
  '/assets/solar-studio.js',
  '/assets/thermal-zones-chile.js',
  '/assets/ventilacion-humedad.js',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-512-maskable.png',
  '/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
      .catch((err) => console.warn('[SW] precache falló para algún recurso', err))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys
        .filter((k) => k.startsWith('higrolab-') && k !== SHELL_CACHE && k !== RUNTIME_CACHE)
        .map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

function isSameOrigin(url) {
  return url.origin === self.location.origin;
}

// jsdelivr (three.js) — cache-first runtime, para que Solar Studio funcione offline
// tras la primera carga.
function isRuntimeCdn(url) {
  return url.hostname === 'cdn.jsdelivr.net';
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (isSameOrigin(url)) {
    // Stale-while-revalidate para el app shell: responde rápido desde cache
    // y actualiza en segundo plano para la próxima visita.
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const clone = response.clone();
              caches.open(SHELL_CACHE).then((cache) => cache.put(request, clone));
            }
            return response;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  if (isRuntimeCdn(url)) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((response) => {
            if (response && response.ok) cache.put(request, response.clone());
            return response;
          });
        })
      )
    );
  }
});
