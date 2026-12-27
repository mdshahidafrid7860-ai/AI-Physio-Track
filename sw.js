const CACHE_NAME = "physiotrack-cache";
const APP_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./pt-camera-guard.js"
  "./pt-core.js"
  "./regional-exercise-workflow.js"
  "./intro-onboarding.js"
  "./mode-categories.js"
  "./regional-motion.js"
  "./posture-scan.js"
  "./report-export.js"
  "./checkin.js"
  "./patient-activity.js"
  "./onboarding.js"
  "./stretch.js"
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
  if (event.request.method !== "GET") return;
  const url = event.request.url;

  // 1. Heavy MediaPipe models & WASM: Cache-First for instant camera startup
  if (url.includes("cdn.jsdelivr.net") || url.includes("storage.googleapis.com")) {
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
    return;
  }

  // 2. Your app files (HTML, JS, JSON): Network-First so updates appear without bumping CACHE_NAME
  if (url.startsWith(self.location.origin)) {
    event.respondWith(
      fetch(event.request, { cache: "no-cache" })
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(event.request))
    );
  }
});
