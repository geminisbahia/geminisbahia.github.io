// Mínimo para que el celular y la computadora la instalen como aplicación. No guarda nada: todo viene del sistema en vivo.
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) {
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request));
});
