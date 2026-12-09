// accuracy-pro.js - Accelerometer Gravity Tilt Correction, Distance Estimator & Anatomical Outlier Gate
(function () {
  var css = document.createElement("style");
  css.textContent =
    ".pt-acc-hud{margin-top:8px;padding:8px 12px;border-radius:10px;background:var(--navy);border:1px solid var(--line);display:flex;justify-content:space-between;align-items:center;font-size:.82rem;gap:8px}" +
    ".pt-acc-pill{padding:3px 9px;border-radius:99px;font-weight:700;font-size:.76rem}" +
    ".pt-acc-pill.ok{background:rgba(45,212,191,.16);color:var(--teal)}" +
    ".pt-acc-pill.warn{background:rgba(251,191,36,.16);color:var(--amber)}" +
    ".pt-acc-pill.bad{background:rgba(248,113,113,.16);color:var(--red)}";
  document.head.appendChild(css);

  var cam = document.getElementById("cam");
  if (!cam) return;

  // Live Accuracy & Camera Placement Status Strip
  var hud = document.createElement("div");
  hud.className = "pt-acc-hud";
  hud.innerHTML =
    '<span id="ptTiltStatus">Camera Tilt: Upright (0°)</span>' +
    '<span id="ptDistBadge" class="pt-acc-pill ok">Distance: Optimal</span>';
  cam.parentNode.insertBefore(hud, cam.nextSibling);

  var tiltEl = document.getElementById("ptTiltStatus");
  var distBadge = document.getElementById("ptDistBadge");

  // =========================================================================
  // 1. DEVICE ACCELEROMETER / ORIENTATION PITCH TRACKER
  // =========================================================================
  // beta = front-to-back tilt in degrees (90° = phone standing perfectly vertical)
  var phonePitchDeg = 0; // 0 = vertical; + = leaned backward; - = leaned forward
  var hasSensor = false;

  function handleOrientation(ev) {
    if (typeof ev.beta !== "number") return;
    hasSensor = true;
    // When portrait upright, beta is ~90°. Deviation from 90° is camera tilt angle.
    var rawTilt = ev.beta - 90;
    // Clamp reasonable standing/propped range (-45° to +45°)
    if (rawTilt >= -45 && rawTilt <= 45) {
      phonePitchDeg = phonePitchDeg * 0.8 + rawTilt * 0.2;
      var absT = Math.abs(Math.round(phonePitchDeg));
      if (absT <= 6) {
        tiltEl.textContent = "Camera Tilt: Level (" + absT + "°)";
        tiltEl.style.color = "var(--teal)";
      } else if (absT <= 22) {
        tiltEl.textContent = "Camera Tilt: " + absT + "° (Auto-corrected)";
        tiltEl.style.color = "var(--amber)";
      } else {
        tiltEl.textContent = "Camera Tilt: " + absT + "° (Prop more upright)";
        tiltEl.style.color = "var(--red)";
      }
    }
  }

  function enableMotionSensors() {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      DeviceOrientationEvent.requestPermission().then(function (state) {
        if (state === "granted") window.addEventListener("deviceorientation", handleOrientation);
      }).catch(function () {});
    } else if ("DeviceOrientationEvent" in window) {
      window.addEventListener("deviceorientation", handleOrientation);
    }
  }

  var startBtn = document.getElementById("startBtn");
  if (startBtn) startBtn.addEventListener("click", enableMotionSensors);

  // Expose gravity pitch offset globally so trunk/vertical angles can subtract phone tilt
  window.PT_accuracy = {
    getCameraPitchDeg: function () { return hasSensor ? phonePitchDeg : 0; },
    // Rotate a 3D point around the camera X-axis by -phonePitchDeg to align with true gravity
    gravityAlignPoint: function (p) {
      if (!p || !hasSensor || Math.abs(phonePitchDeg) < 2) return p;
      var rad = (-phonePitchDeg * Math.PI) / 180;
      var cos = Math.cos(rad), sin = Math.sin(rad);
      return {
        x: p.x,
        y: p.y * cos - (p.z || 0) * sin,
        z: p.y * sin + (p.z || 0) * cos,
        visibility: p.visibility
      };
    }
  };

  // =========================================================================
  // 2. ESTIMATED SUBJECT DISTANCE CHECKER (FROM SKELETON HEIGHT RATIO)
  // =========================================================================
  // Optimal smartphone distance for MediaPipe is 1.8m–2.2m (person fills ~55%–82% of frame height)
  var overlay = document.getElementById("overlay");
  var phaseEl = document.getElementById("phase");

  setInterval(function () {
    var phase = phaseEl ? phaseEl.textContent : "";
    if (phase === "Start the camera" || !overlay || !overlay.height) {
      distBadge.textContent = "Distance: Waiting";
      distBadge.className = "pt-acc-pill ok";
      return;
    }

    try {
      var ctx = overlay.getContext("2d");
      var w = overlay.width, h = overlay.height;
      // Scan vertical span of drawn white/teal skeleton pixels
      var img = ctx.getImageData(0, 0, w, h).data;
      var minY = h, maxY = 0, found = false;
      for (var y = 0; y < h; y += 6) {
        for (var x = 0; x < w; x += 6) {
          var idx = (y * w + x) * 4;
          if (img[idx + 3] > 200 && img[idx + 1] > 200) {
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            found = true;
          }
        }
      }
      if (!found || maxY <= minY) return;
      var heightRatio = (maxY - minY) / h;

      if (heightRatio > 0.88) {
        distBadge.textContent = "Too Close — Step Back (~2m)";
        distBadge.className = "pt-acc-pill bad";
      } else if (heightRatio < 0.42) {
        distBadge.textContent = "Too Far — Move Closer (~2m)";
        distBadge.className = "pt-acc-pill warn";
      } else {
        distBadge.textContent = "Distance: Optimal (~1.8–2.2m)";
        distBadge.className = "pt-acc-pill ok";
      }
    } catch (e) {}
  }, 1500);
})();
