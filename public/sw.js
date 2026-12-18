// Service Worker para "Mi Bebé" — Notificaciones Push y en Segundo Plano
// Diseñado para compatibilidad universal: Android (Chrome, Samsung, Edge), iOS (Safari PWA), macOS, Windows y Linux.

const CACHE_NAME = 'mibebe-v3';
const SHELL_URL = '/index.html';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Pantalla de respaldo sin conexion. Solo se guarda el HTML de la app (sin datos de salud):
// nunca se cachean /api, /uploads ni /mibebe-media.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/^\/(api|uploads|mibebe-media)\//.test(url.pathname)) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(SHELL_URL, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(SHELL_URL).then((cached) => cached || Response.error()))
  );
});

// Escucha de Notificaciones Push entrantes del servidor (incluso si la app o navegador están cerrados)
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: 'Recordatorio - Mi Bebé', body: event.data.text() };
    }
  }

  const title = data.title || 'Recordatorio - Mi Bebé';
  const targetUrl = data.url || '/recordatorios';

  // Configuración de notificación compatible con todos los navegadores y plataformas móviles
  const options = {
    body: data.body || 'Tienes un recordatorio o medicamento programado.',
    icon: data.icon || '/icon-192.png',
    badge: data.badge || '/badge-72.png',
    tag: data.tag || 'mibebe_alarm_' + Date.now(),
    renotify: true, // Vuelve a alertar y vibrar si coincide con una alarma previa
    requireInteraction: true, // Se mantiene visible en el sistema operativo hasta que la usuaria interactúe
    silent: false,
    timestamp: Date.now(),
    vibrate: [300, 150, 300, 150, 450],
    data: {
      url: targetUrl,
      dateOfArrival: Date.now(),
    },
    actions: [
      { action: 'open', title: 'Ver en la App' },
      { action: 'close', title: 'Entendido' },
    ],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Al pulsar sobre la notificación nativa del sistema
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'close') {
    return;
  }

  const rawUrl = event.notification.data?.url || '/recordatorios';
  let fullUrl = new URL('/recordatorios', self.location.origin).href;
  try {
    const candidate = new URL(rawUrl, self.location.origin);
    // Solo se abren rutas de esta misma app (evita redirecciones a sitios externos)
    if (candidate.origin === self.location.origin) fullUrl = candidate.href;
  } catch (e) { /* se usa la ruta por defecto */ }

  const target = new URL(fullUrl);
  const path = target.pathname + target.search;
  event.waitUntil((async () => {
    const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // 1. Si la app ya esta abierta: se trae al frente y se lleva a la ruta del aviso
    const client = clientList.find((c) => new URL(c.url).origin === self.location.origin) || clientList[0];
    if (client) {
      try { await client.focus(); } catch (e) { /* algunos sistemas no permiten el foco */ }
      // La propia app cambia de pagina (sirve aunque la ventana no este controlada por este service worker)
      client.postMessage({ type: 'open-url', url: path });
      return;
    }
    // 2. Si la app estaba cerrada, se abre directamente en la ruta
    if (self.clients.openWindow) await self.clients.openWindow(fullUrl);
  })());
});

// Al cerrar o descartar la notificación
self.addEventListener('notificationclose', (event) => {
  // Manejo de descarte silencioso
});
