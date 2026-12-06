/**
 * Service Worker nativo para RateCents (cero librerias externas).
 * - App shell estatico: Stale-While-Revalidate con versionado explicito.
 * - APIs dinamicas de tasas y sesion (ve.dolarapi.com, open.er-api.com, api.jw-solutions.com):
 *   estrategia estricta Network-Only (nunca se cachean en SW).
 */

const CACHE_NAME = 'ratecents-shell-v2';

const APP_SHELL = [
  '/',
  '/index.html',
  '/proyeccion.html',
  '/widget.html',
  '/manifest.webmanifest',
  '/site.config.json',
  '/src/styles/tokens.css',
  '/src/styles/base.css',
  '/src/styles/components.css',
  '/src/styles/seasonal-ambient.css',
  '/src/config/site-config.js',
  '/src/js/dom-safe.js',
  '/src/js/ui-shell.js',
  '/src/js/disclosure.js',
  '/src/js/i18n.js',
  '/src/js/locale-context.js',
  '/src/js/api-client.js',
  '/src/js/modal-dialog.js',
  '/src/js/pro-funnel.js',
  '/src/js/app.js',
  '/src/js/projection-page.js',
  '/src/js/widget-page.js',
  '/src/js/rates-service.js',
  '/src/js/cache-manager.js',
  '/src/js/calculator-engine.js',
  '/src/js/projection-engine.js',
  '/src/js/projection-narrative.js',
  '/src/js/svg-chart.js',
  '/src/js/network-footer.js',
  '/src/js/ga4-consent.js',
  '/src/js/seasonal-ambient.js',
  '/data/i18n/en.json',
  '/data/i18n/pt-BR.json',
  '/data/i18n/pt-PT.json',
  '/data/i18n/fr.json',
  '/data/i18n/de.json',
  '/data/i18n/it.json',
  '/assets/brand/favicon.svg',
  '/assets/brand/wordmark.svg',
  '/assets/brand/apple-touch-icon.png'
];

const NETWORK_ONLY_HOSTS = new Set([
  've.dolarapi.com',
  'open.er-api.com',
  'api.jw-solutions.com',
  'www.google-analytics.com',
  'region1.google-analytics.com',
  'www.googletagmanager.com'
]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('ratecents-shell-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Network-Only estricto para APIs externas de tasas, sesion Pro y analitica
  if (url.origin !== self.location.origin || NETWORK_ONLY_HOSTS.has(url.hostname)) {
    event.respondWith(fetch(request));
    return;
  }

  // App shell estatico: Stale-While-Revalidate
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(request).then((cached) => {
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              cache.put(request, response.clone()).catch(() => {});
            }
            return response;
          })
          .catch(() => {
            if (cached) return cached;
            if (request.mode === 'navigate') {
              return cache.match('/index.html');
            }
            return Response.error();
          });

        return cached || networkPromise;
      })
    )
  );
});
