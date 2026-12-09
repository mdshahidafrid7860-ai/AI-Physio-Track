// clinical-plus.js - Isometric Static Hold Timer & Low-Light Detector for AI PhysioTrack
(function () {
  var css = document.createElement("style");
  css.textContent =
    ".pt-hold-hud{position:absolute;bottom:12px;right:12px;z-index:3;background:rgba(10,22,40,.85);border:2px solid var(--amber);border-radius:12px;padding:6px 14px;text-align:right;display:none}" +
    ".pt-hold-hud.on{display:block}" +
    ".pt-hold-hud.holding{border-color:var(--teal);box-shadow:0 0 14px rgba(45,212,191,.35)}" +
    ".pt-hold-hud b{display:block;font-size:1.8rem;line-height:1;color:var(--amber)}" +
    ".pt-hold-hud.holding b{color:var(--teal)}" +
    ".pt-hold-hud small{color:var(--muted);font-size:.75rem;font-weight:600}" +
    ".pt-light-warn{background:rgba(251,191,36,.15);border:1px solid var(--amber);color:var(--amber);padding:8px 12px;border-radius:10px;font-size:.85rem;margin-top:8px;display:none}" +
    ".pt-light-warn.on{display:block}";
  document.head.appendChild(css);

  // =========================================================================
  // 1. ISOMETRIC HOLD EXERCISES CATALOG
  // =========================================================================
  var ISOMETRIC_EXERCISES = [
    { name: "Wall sit (isometric hold)", targetMin: 85, targetMax: 120, secGoal: 20, tip: "Stand side-on against a wall, knees bent near 90–110°, and hold steady." },
    { name: "Quad set (isometric knee hold)", targetMin: 162, targetMax: 180, secGoal: 15, tip: "Sit or lie side-on, tighten thigh and press knee straight, holding steady." },
    { name: "Glute bridge (isometric hold)", targetMin: 155, targetMax: 180, secGoal: 20, tip: "Lie on your back side-on, lift hips into a straight bridge, and hold." },
    { name: "Shoulder 90° abduction (isometric hold)", targetMin: 75, targetMax: 105, secGoal: 15, tip: "Face the camera, raise your arm out to shoulder height (90°), and hold steady." },
    { name: "Plank (isometric core hold)", targetMin: 160, targetMax: 180, secGoal: 30, tip: "Position side-on in a straight forearm/hand plank and keep hips level." },
    { name: "Single-leg stance (balance hold)", targetMin: 162, targetMax: 180, secGoal: 20, tip: "Stand tall side-on on one leg and hold your balance steady." }
  ];

  var catSel = document.getElementById("category");
  var exSel = document.getElementById("exercise");
  var tipEl = document.getElementById("tip");
  var cam = document.getElementById("cam");
  var angVal = document.getElementById("angVal");
  var phaseEl = document.getElementById("phase");

  if (!catSel || !exSel || !cam) return;

  // Add "Isometric holds" to Category dropdown
  var isoCatOpt = document.createElement("option");
  isoCatOpt.value = "Isometric holds";
  isoCatOpt.textContent = "Isometric holds";
  catSel.appendChild(isoCatOpt);

  // Inject Hold HUD inside camera frame
  var holdHud = document.createElement("div");
  holdHud.className = "pt-hold-hud";
  holdHud.innerHTML = '<b id="ptHoldSec">0.0s</b><small id="ptHoldTarget">HOLD ZONE</small>';
  cam.appendChild(holdHud);

  var holdSecEl = document.getElementById("ptHoldSec");
  var holdTargetEl = document.getElementById("ptHoldTarget");

  var activeIso = null;
  var heldMs = 0;
  var lastTickMs = 0;
  var holdCompleted = false;

  function checkSelectedExercise() {
    var isIsoCat = catSel.value === "Isometric holds";
    if (isIsoCat) {
      // Populate isometric options if not already populated
      if (!exSel.options.length || exSel.options[0].getAttribute("data-iso") !== "1") {
        exSel.innerHTML = "";
        ISOMETRIC_EXERCISES.forEach(function (item, idx) {
          var o = document.createElement("option");
          o.value = "iso_" + idx;
          o.textContent = item.name;
          o.setAttribute("data-iso", "1");
          exSel.appendChild(o);
        });
      }
      var idx = parseInt((exSel.value || "iso_0").replace("iso_", ""), 10) || 0;
      activeIso = ISOMETRIC_EXERCISES[idx] || ISOMETRIC_EXERCISES[0];
      if (tipEl) tipEl.textContent = activeIso.tip + " (Target hold: " + activeIso.secGoal + "s between " + activeIso.targetMin + "°–" + activeIso.targetMax + "°)";
      holdHud.classList.add("on");
      holdTargetEl.textContent = "GOAL " + activeIso.secGoal + "s (" + activeIso.targetMin + "–" + activeIso.targetMax + "°)";
    } else {
      activeIso = null;
      holdHud.classList.remove("on", "holding");
    }
    heldMs = 0;
    lastTickMs = 0;
    holdCompleted = false;
    holdSecEl.textContent = "0.0s";
  }

  catSel.addEventListener("change", function () { setTimeout(checkSelectedExercise, 20); });
  exSel.addEventListener("change", function () { setTimeout(checkSelectedExercise, 20); });

  var resetBtn = document.getElementById("resetBtn");
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      heldMs = 0;
      lastTickMs = 0;
      holdCompleted = false;
      holdSecEl.textContent = "0.0s";
      holdHud.classList.remove("holding");
    });
  }

  // Tick isometric hold timer whenever live angle stays inside targetMin..targetMax
  setInterval(function () {
    if (!activeIso) return;
    var phase = phaseEl ? phaseEl.textContent : "";
    if (phase === "Start the camera" || phase.indexOf("Setting up") !== -1) {
      lastTickMs = 0;
      holdHud.classList.remove("holding");
      return;
    }

    var rawTxt = angVal ? angVal.textContent : "";
    var curDeg = parseInt(rawTxt, 10);
    var now = Date.now();

    if (!isNaN(curDeg) && curDeg >= activeIso.targetMin && curDeg <= activeIso.targetMax) {
      if (lastTickMs > 0) heldMs += (now - lastTickMs);
      lastTickMs = now;
      holdHud.classList.add("holding");
      var sec = heldMs / 1000;
      holdSecEl.textContent = sec.toFixed(1) + "s";

      if (sec >= activeIso.secGoal && !holdCompleted) {
        holdCompleted = true;
        if (window.PT_voice && window.PT_voice.speak) {
          window.PT_voice.speak("Isometric hold complete. Well done!", true);
        }
        var msg = document.getElementById("msg");
        if (msg) {
          msg.textContent = "Isometric hold target (" + activeIso.secGoal + "s) reached!";
          msg.className = "ok";
        }
      }
    } else {
      lastTickMs = 0;
      holdHud.classList.remove("holding");
    }
  }, 150);

  // =========================================================================
  // 2. LOW-LIGHT ROOM BRIGHTNESS DETECTOR
  // =========================================================================
  var lightBanner = document.createElement("div");
  lightBanner.className = "pt-light-warn";
  lightBanner.textContent = "Low lighting detected: Face a window or turn on a front light for smoother tracking.";
  cam.parentNode.insertBefore(lightBanner, cam.nextSibling);

  var video = document.getElementById("video");
  var probeCanvas = document.createElement("canvas");
  probeCanvas.width = 32;
  probeCanvas.height = 24;
  var probeCtx = probeCanvas.getContext("2d", { willReadFrequently: true });

  setInterval(function () {
    if (!video || !video.classList.contains("on") || video.readyState < 2) {
      lightBanner.classList.remove("on");
      return;
    }
    try {
      probeCtx.drawImage(video, 0, 0, 32, 24);
      var data = probeCtx.getImageData(0, 0, 32, 24).data;
      var sumLuma = 0;
      var count = 0;
      for (var i = 0; i < data.length; i += 16) {
        // Perceived luminance (Rec. 601)
        sumLuma += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        count++;
      }
      var avgLuma = count ? (sumLuma / count) : 128;
      lightBanner.classList.toggle("on", avgLuma < 52);
    } catch (e) {}
  }, 3000);
})();
