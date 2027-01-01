const CACHE_NAME = 'abuela-pwa-v4'
const PRECACHE_URLS = [
  '/',
  '/pos',
  '/index.html',
  '/manifest.webmanifest',
  '/manifest-pos.webmanifest',
  '/favicon.png',
  '/logo.png',
  '/logo.png?v=2',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  ...Array.from({ length: 19 }, (_, i) => `/images/menu/${i + 1}.jpg`),
]

// Endpoints sensibles que JAMÁS deben guardarse en caché HTTP del Service Worker
const NEVER_CACHE_PREFIXES = [
  '/api/admin',
  '/api/pos',
  '/api/auth',
  '/api/orders',
  '/api/chat',
  '/api/payments',
  '/api/analytics',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (NEVER_CACHE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return
  }

  // Network-first con respaldo en caché para navegación HTML y la carta (/api/menu)
  if (request.mode === 'navigate' || url.pathname === '/api/menu') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(() =>
          caches.match(request).then((cached) => {
            if (cached) return cached
            if (request.mode === 'navigate') {
              return caches.match('/index.html').then((idx) => idx || caches.match('/'))
            }
            return new Response(JSON.stringify({ offline: true }), {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            })
          })
        )
    )
    return
  }

  // Cache-first para bundles hasheados de Vite (/assets/*) para arranque instantáneo sin internet
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached
        return fetch(request).then((response) => {
          if (response && response.ok) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return response
        })
      })
    )
    return
  }

  // Stale-while-revalidate para imágenes, íconos y manifests
  if (
    url.pathname.startsWith('/images/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/logo.png' ||
    url.pathname === '/favicon.png' ||
    url.pathname.endsWith('.webmanifest')
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone()
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
            }
            return response
          })
          .catch(() => cached)
        return cached || networkFetch
      })
    )
  }
})
