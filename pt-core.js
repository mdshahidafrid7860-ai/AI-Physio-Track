// pt-core.js - Shared Landmark Frame Bus, EMA Smoother, Unified Save & Offline Sync Queue
(function () {
  var HISTORY_KEY = "physiotrack:sessions";
  var QUEUE_KEY = "physiotrack:sync_queue";
  var subscribers = [];
  var smoothed = null;
  var ALPHA = 0.35; // 0-1: higher = faster response, lower = smoother

  function getRawLandmarks() {
    var list = [
      window.PT_normalizedLandmarks,
      window.latestPoseLandmarks,
      window.poseLandmarks,
      window.ptLandmarks,
      window.lastLandmarks
    ];
    for (var i = 0; i < list.length; i++) {
      if (Array.isArray(list[i]) && list[i].length >= 29) return list[i];
    }
    return null;
  }

  function smoothLandmarks(raw) {
    if (!smoothed || smoothed.length !== raw.length) {
      smoothed = raw.map(function (p) {
        return { x: p.x, y: p.y, z: p.z || 0, visibility: p.visibility ?? 1 };
      });
      return smoothed;
    }
    for (var i = 0; i < raw.length; i++) {
      var p = raw[i];
      var s = smoothed[i];
      s.x = s.x + ALPHA * (p.x - s.x);
      s.y = s.y + ALPHA * (p.y - s.y);
      s.z = (s.z || 0) + ALPHA * ((p.z || 0) - (s.z || 0));
      s.visibility = typeof p.visibility === "number" ? p.visibility : s.visibility;
    }
    return smoothed;
  }

  function readJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); }
    catch (e) { return fallback; }
  }

  function writeJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  var pendingPatches = {};
  var flushTimer = null;

  function flushPatchToLatestSession() {
    flushTimer = null;
    var sessions = readJson(HISTORY_KEY, []);
    if (!sessions.length) return;

    var latest = sessions[0];
    if (pendingPatches.regionalMotion) {
      latest.regionalMotion = Object.assign({}, latest.regionalMotion || {}, pendingPatches.regionalMotion);
    }
    if (pendingPatches.biomarkers) {
      latest.biomarkers = Object.assign({}, latest.biomarkers || {}, pendingPatches.biomarkers);
    }
    latest.syncStatus = navigator.onLine ? (latest.syncStatus || "local_only") : "pending";
    sessions[0] = latest;
    writeJson(HISTORY_KEY, sessions);

    enqueueSync(latest);
    pendingPatches = {};
  }

  function enqueueSync(record) {
    var queue = readJson(QUEUE_KEY, []);
    var id = record.id || (record.date + "_" + record.time + "_" + (record.exercise || "session"));
    record.id = id;
    record.syncStatus = "pending";
    var exists = queue.some(function (q) { return q.id === id; });
    if (!exists) queue.unshift(record);
    writeJson(QUEUE_KEY, queue.slice(0, 100));
  }

  window.PTCore = {
    onFrame: function (fn) {
      subscribers.push(fn);
      return function () {
        subscribers = subscribers.filter(function (f) { return f !== fn; });
      };
    },
    patchLatestSession: function (partial) {
      if (!partial || typeof partial !== "object") return;
      if (partial.regionalMotion) {
        pendingPatches.regionalMotion = Object.assign({}, pendingPatches.regionalMotion || {}, partial.regionalMotion);
      }
      if (partial.biomarkers) {
        pendingPatches.biomarkers = Object.assign({}, pendingPatches.biomarkers || {}, partial.biomarkers);
      }
      if (!flushTimer) flushTimer = setTimeout(flushPatchToLatestSession, 80);
    },
    getSyncQueue: function () { return readJson(QUEUE_KEY, []); },
    flushQueueWith: async function (uploaderFn) {
      if (!navigator.onLine || typeof uploaderFn !== "function") return;
      var queue = readJson(QUEUE_KEY, []);
      var remaining = [];
      for (var i = 0; i < queue.length; i++) {
        try {
          await uploaderFn(queue[i]);
        } catch (e) {
          remaining.push(queue[i]);
        }
      }
      writeJson(QUEUE_KEY, remaining);
    }
  };

  setInterval(function () {
    if (document.hidden || !subscribers.length) return;
    var raw = getRawLandmarks();
    if (!raw) return;
    var clean = smoothLandmarks(raw);
    var now = performance.now();
    for (var i = 0; i < subscribers.length; i++) {
      try { subscribers[i](clean, raw, now); } catch (e) {}
    }
  }, 120);

  window.addEventListener("online", function () {
    if (typeof window.PTFirestoreSync === "function") {
      window.PTCore.flushQueueWith(window.PTFirestoreSync);
    }
  });
})();
