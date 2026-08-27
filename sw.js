/* HIGROLAB — Service Worker
 * Cache-first para el "app shell" (HTML/CSS/JS propios) con actualización
 * en segundo plano, y cache runtime para three.js (CDN) para que Solar
 * Studio también abra sin conexión tras la primera visita.
 *
 * v2: corrige un bug de la versión anterior — si no había nada en caché Y
 * la red fallaba, el fetch handler podía terminar entregando "undefined"
 * al navegador, y Chrome lo reporta como net::ERR_FAILED (parece el sitio
 * roto, aunque el deploy esté perfecto). Ahora siempre se entrega una
 * Response válida.
 */
const VERSION = 'higrolab-v8.10.1-pwa2';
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

const OFFLINE_FALLBACK = () => new Response(
  'HIGROLAB no pudo cargar este recurso (sin conexión y sin copia en caché todavía). Vuelve a intentarlo con internet al menos una vez para que quede disponible offline.',
  { status: 503, statusText: 'Offline', headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      // Cachea cada archivo por separado: si uno falla (404, red lenta,
      // etc.) el resto igual queda precacheado, en vez de que cache.addAll()
      // aborte todo el precache por un solo recurso.
      Promise.allSettled(
        SHELL_FILES.map((file) =>
          cache.add(file).catch((err) => console.warn('[SW] no se pudo precachear', file, err))
        )
      )
    ).then(() => self.skipWaiting())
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
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) {
        // Respuesta rápida desde caché; actualiza en segundo plano sin
        // bloquear ni poder romper esta respuesta si la red falla.
        fetch(request)
          .then((response) => {
            if (response && response.ok) {
              caches.open(SHELL_CACHE).then((cache) => cache.put(request, response));
            }
          })
          .catch(() => { /* sin conexión: se queda con lo cacheado, sin problema */ });
        return cached;
      }
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          caches.open(SHELL_CACHE).then((cache) => cache.put(request, response.clone()));
        }
        return response;
      } catch (err) {
        return OFFLINE_FALLBACK();
      }
    })());
    return;
  }

  if (isRuntimeCdn(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
      } catch (err) {
        return OFFLINE_FALLBACK();
      }
    })());
  }
});
