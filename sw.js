// ─── SERVICE WORKER — Puericultura APS v2.0 ───────────────
// Dr. Reinaldo Augusto Gomes · © 2025
// Estratégia: Cache-First para assets, Network-First para updates

const CACHE_NAME    = 'puericultura-aps-v2';
const OFFLINE_URL   = './index.html';

// Arquivos a pré-cachear na instalação
const PRECACHE_URLS = [
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-144.png',
  './icons/icon-96.png',
];

// ── INSTALL: pré-cachear recursos essenciais ──────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      console.log('[SW] Pré-cacheando recursos...');
      return cache.addAll(PRECACHE_URLS);
    }).then(() => {
      console.log('[SW] Instalado com sucesso.');
      return self.skipWaiting(); // Ativa imediatamente sem esperar tab fechar
    })
  );
});

// ── ACTIVATE: limpar caches antigos ──────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames
          .filter(name => name !== CACHE_NAME)
          .map(name => {
            console.log('[SW] Removendo cache antigo:', name);
            return caches.delete(name);
          })
      );
    }).then(() => {
      console.log('[SW] Ativado. Controlando todas as abas.');
      return self.clients.claim();
    })
  );
});

// ── FETCH: Cache-First com fallback para rede ─────────────
self.addEventListener('fetch', event => {
  // Ignorar requisições não-GET (DRM, formulários)
  if (event.request.method !== 'GET') return;

  // Ignorar URLs externas (Google Fonts, etc.)
  const url = new URL(event.request.url);
  if (url.origin !== location.origin && !url.href.includes('fonts.googleapis')) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cachedResponse => {
      if (cachedResponse) {
        // Serve do cache e atualiza em background
        const fetchPromise = fetch(event.request).then(networkResponse => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        }).catch(() => {/* offline — sem problema, já serviu do cache */});

        return cachedResponse;
      }

      // Não está no cache: buscar na rede
      return fetch(event.request).then(networkResponse => {
        if (!networkResponse || networkResponse.status !== 200) {
          return networkResponse;
        }
        const responseClone = networkResponse.clone();
        caches.open(CACHE_NAME).then(cache => {
          cache.put(event.request, responseClone);
        });
        return networkResponse;
      }).catch(() => {
        // Offline e não está no cache — retorna página principal
        return caches.match(OFFLINE_URL);
      });
    })
  );
});

// ── MESSAGE: forçar atualização manual ───────────────────
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
