/* HIGROLAB — registro del Service Worker (PWA) */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('[HIGROLAB] No se pudo registrar el service worker', err);
    });
  });
}
