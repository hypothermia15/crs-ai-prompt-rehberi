const ONBELLEK = "crs-ai-prompt-rehberi-v5";
const DOSYALAR = [
  "./",
  "./index.html",
  "./styles.css?v=4",
  "./veri.js?v=5",
  "./app.js?v=5",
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

// Ağ öncelikli (network-first): çevrimiçiyken güncel güvenlik ve prompt içeriğini sunar,
// çevrimdışıyken önbellekten yanıt verir.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((resp) => {
        if (resp && resp.ok) {
          const copy = resp.clone();
          caches.open(ONBELLEK).then((c) => c.put(e.request, copy));
        }
        return resp;
      })
      .catch(() =>
        caches.match(e.request, { ignoreSearch: true }).then(
          (cached) => cached || (e.request.mode === "navigate" ? caches.match("./index.html") : undefined)
        )
      )
  );
});
