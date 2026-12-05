const ONBELLEK = "crs-ai-prompt-rehberi-v3";
const DOSYALAR = [
  "./",
  "./index.html",
  "./styles.css?v=3",
  "./veri.js?v=3",
  "./app.js?v=3",
  "./assets/img/kapak-levha.jpg",
  "./favicon.svg",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(ONBELLEK).then((c) => c.addAll(DOSYALAR)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== ONBELLEK).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request).then(
      (cached) =>
        cached ||
        fetch(e.request)
          .then((resp) => {
            if (resp && resp.ok && e.request.url.startsWith(self.location.origin)) {
              const copy = resp.clone();
              caches.open(ONBELLEK).then((c) => c.put(e.request, copy));
            }
            return resp;
          })
          .catch(() => caches.match("./index.html"))
    )
  );
});
