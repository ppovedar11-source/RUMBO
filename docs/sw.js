const CACHE_PREFIX = "rumbo-shell-";
const CACHE_NAME = "rumbo-shell-v29";
const FIREBASE_SDK_HOST = "www.gstatic.com";
const FIREBASE_SDK_PATH = "/firebasejs/13.5.1/";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-maskable.svg",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png",
  "./motion.css?v=20261224-1",
  "./motion.js?v=20261224-1",
  "./pwa-install.js"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Cache only the pinned Firebase SDK modules used by Rumbo. This lets
  // an already-opened app load its shell offline without caching arbitrary
  // third-party traffic.
  if (url.hostname === FIREBASE_SDK_HOST && url.pathname.startsWith(FIREBASE_SDK_PATH)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && response.ok && (response.type === "cors" || response.type === "basic")) {
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        return Response.error();
      }
    })());
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request, { cache: "no-store" });
        if (response && response.ok) {
          await cache.put(request, response.clone());
          if (url.pathname === "/" || url.pathname.endsWith("/index.html")) {
            await cache.put("./index.html", response.clone());
          }
        }
        return response;
      } catch {
        const exact = await cache.match(request);
        if (exact) return exact;
        if (url.pathname === "/" || url.pathname.endsWith("/index.html")) {
          return (await cache.match("./index.html")) || Response.error();
        }
        return new Response(
          "<!doctype html><html lang=\"es\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Sin conexión · Rumbo</title><body style=\"font:16px system-ui;padding:2rem;max-width:36rem;margin:auto\"><h1>Ahora mismo no hay conexión</h1><p>Vuelve a conectarte a internet para abrir esta sección de Rumbo.</p><a href=\"./\">Volver a Rumbo</a></body></html>",
          { headers: { "Content-Type": "text/html; charset=utf-8" }, status: 503 }
        );
      }
    })());
    return;
  }

  // Network-first for same-origin assets: never pin an old JS/CSS release
  // while online. Keep a cached copy only as an offline fallback.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request, { cache: "no-store" });
      if (response && response.ok && response.type === "basic") {
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      return (await cache.match(request)) || Response.error();
    }
  })());
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if ("focus" in client) return client.focus();
    }
    return self.clients.openWindow("./#hoy");
  })());
});
