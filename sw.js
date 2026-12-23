
const CACHE_NAME = "little-bouquet-v6";

const FILES_TO_CACHE = [
  "./",
  "./index.html",
  "./bouquet.js",
  "./manifest.webmanifest",
  "./flower.svg",
  "./apple-touch-icon.png"
];

// Service Worker installieren
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(FILES_TO_CACHE);
    })
  );

  self.skipWaiting();
});

// Alte Caches löschen und neuen Worker aktivieren
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

// Dateien laden
self.addEventListener("fetch", (event) => {
  const request = event.request;

  // Nur GET-Anfragen behandeln
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Externe Ressourcen direkt laden
  if (url.origin !== self.location.origin) return;

  // HTML und Navigation: Network-first
  if (
    request.mode === "navigate" ||
    request.destination === "document"
  ) {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
          }

          return response;
        } catch (error) {
          const cached = await caches.match(request);

          if (cached) return cached;

          const fallback = await caches.match("./index.html");

          if (fallback) return fallback;

          return new Response("Offline – keine gespeicherte Seite verfügbar.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" }
          });
        }
      })()
    );

    return;
  }

  // JavaScript, Bilder und andere Dateien: Network-first
  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request);

        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }

        return response;
      } catch (error) {
        const cached = await caches.match(request);

        if (cached) return cached;

        return new Response("Datei offline nicht verfügbar.", {
          status: 503
        });
      }
    })()
  );
});
