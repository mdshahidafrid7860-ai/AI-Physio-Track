// sw.js - Offline App & MediaPipe Model Cache for AI PhysioTrack
var CACHE_NAME = "physiotrack-v2";
var APP_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./fullscreen-workout.js"
  "./profile.js"
  "./themes.js"
  "./patient-care.js"
  "./assess-pro.js"
  "./assess.js",
  "./auth.js",
  "./programs.js",
  "./physio-report.js",
  "./cloud-videos.js",
  "./i18n.js",
  "./voice.js",
  "./ui.js",
  "./safety-flow.js"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.allSettled(APP_ASSETS.map(function (url) { return cache.add(url); }));
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  // Cache-first strategy for MediaPipe WASM & .task model files (heavy downloads)
  if (req.url.indexOf("mediapipe") !== -1 || req.url.indexOf(".task") !== -1) {
    event.respondWith(
      caches.match(req).then(function (cached) {
        if (cached) return cached;
        return fetch(req).then(function (res) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
          return res;
        });
      })
    );
    return;
  }

  // Network-first with offline cache fallback for app scripts & HTML
  event.respondWith(
    fetch(req)
      .then(function (res) {
        var copy = res.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        return res;
      })
      .catch(function () {
        return caches.match(req);
      })
  );
});
