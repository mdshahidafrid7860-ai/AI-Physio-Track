const CACHE_NAME = "physiotrack-v12";
const APP_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./privacy.html",
  "./assess.js",
  "./assess-pro.js",
  "./auth.js",
  "./programs.js",
  "./physio-report.js",
  "./cloud-videos.js",
  "./comms.js",
  "./clinic-pro.js",
  "./i18n.js",
  "./voice.js",
  "./ui.js",
  "./safety-flow.js",
  "./handsfree.js",
  "./motivation.js",
  "./clinical-plus.js",
  "./patient-care.js",
  "./themes.js",
  "./accuracy-pro.js",
  "./profile.js",
  "./fullscreen-workout.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = event.request.url;
  if (
    url.includes("cdn.jsdelivr.net") ||
    url.includes("storage.googleapis.com") ||
    APP_ASSETS.some((asset) => url.endsWith(asset.replace("./", "/")))
  ) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        });
      })
    );
  }
});
