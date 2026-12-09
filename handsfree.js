// handsfree.js - Framing Guide Box, 3-2-1 Countdown, Audio Earcons & Air-Gesture Controls for AI PhysioTrack
(function () {
  var audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function playTone(freq, durationSec, type, delaySec, gainVal) {
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime + (delaySec || 0);
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal || 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec);
  }

  // Distinct clinical sound effects (Earcons)
  var Earcons = {
    tick: function () { playTone(520, 0.12, "sine", 0, 0.14); },
    go: function () { playTone(880, 0.28, "triangle", 0, 0.2); },
    rep: function () {
      playTone(587.33, 0.14, "sine", 0, 0.18);      // D5
      playTone(880.00, 0.26, "sine", 0.11, 0.2);    // A5
    },
    partial: function () {
      playTone(330, 0.14, "triangle", 0, 0.15);
      playTone(261.63, 0.22, "triangle", 0.15, 0.15);
    },
    goal: function () {
      playTone(523.25, 0.14, "sine", 0, 0.18);      // C5
      playTone(659.25, 0.14, "sine", 0.12, 0.18);   // E5
      playTone(783.99, 0.14, "sine", 0.24, 0.18);   // G5
      playTone(1046.50, 0.35, "sine", 0.36, 0.22);  // C6
    },
    gesture: function () {
      playTone(660, 0.12, "sine", 0, 0.16);
      playTone(990, 0.2, "sine", 0.1, 0.18);
    }
  };

  // Unlock Web Audio on any user tap
  document.addEventListener("click", ensureAudio, { passive: true });

  // =========================================================================
  // 1. VISUAL FRAMING GUIDE BOX & GESTURE HUD OVERLAY
  // =========================================================================
  var cam = document.getElementById("cam");
  if (!cam) return;

  var css = document.createElement("style");
  css.textContent =
    ".pt-frame-guide{position:absolute;inset:8% 10%;border:3px dashed rgba(251,191,36,.75);border-radius:18px;pointer-events:none;z-index:2;transition:border-color .25s ease,opacity .25s ease;opacity:0}" +
    ".pt-frame-guide.show{opacity:1}" +
    ".pt-frame-guide.ready{border-color:rgba(45,212,191,.9)}" +
    ".pt-frame-guide span{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);background:rgba(10,22,40,.78);color:#fff;font-size:.78rem;padding:3px 10px;border-radius:99px;white-space:nowrap}" +
    ".pt-countdown-big{position:absolute;inset:0;display:none;place-items:center;z-index:4;pointer-events:none;font-size:5.5rem;font-weight:900;color:var(--teal);text-shadow:0 4px 20px rgba(0,0,0,.85)}" +
    ".pt-countdown-big.on{display:grid}" +
    ".pt-gesture-pill{position:absolute;top:52px;left:12px;z-index:3;background:rgba(10,22,40,.75);border:1px solid var(--line);border-radius:99px;padding:4px 10px;font-size:.74rem;color:var(--muted);pointer-events:none;display:none}" +
    ".pt-gesture-pill.on{display:block}" +
    ".pt-gesture-pill.hold{border-color:var(--teal);color:var(--teal);font-weight:700}";
  document.head.appendChild(css);

  var guide = document.createElement("div");
  guide.className = "pt-frame-guide";
  guide.innerHTML = '<span id="ptFrameLabel">Stand inside frame</span>';
  cam.appendChild(guide);

  var countOverlay = document.createElement("div");
  countOverlay.className = "pt-countdown-big";
  cam.appendChild(countOverlay);

  var gesturePill = document.createElement("div");
  gesturePill.className = "pt-gesture-pill";
  gesturePill.textContent = "Raise both hands 2s to Save";
  cam.appendChild(gesturePill);

  // =========================================================================
  // 2. 3-2-1 AUDIBLE COUNTDOWN ON SETUP COMPLETE
  // =========================================================================
  var countdownActive = false;

  function runStartCountdown() {
    if (countdownActive) return;
    countdownActive = true;
    var n = 3;
    countOverlay.textContent = String(n);
    countOverlay.classList.add("on");
    Earcons.tick();

    var iv = setInterval(function () {
      n--;
      if (n > 0) {
        countOverlay.textContent = String(n);
        Earcons.tick();
      } else if (n === 0) {
        countOverlay.textContent = "GO";
        Earcons.go();
      } else {
        clearInterval(iv);
        countOverlay.classList.remove("on");
        countdownActive = false;
      }
    }, 850);
  }

  // Watch #phase and #feedbackText to update framing guide & trigger countdown
  var phaseEl = document.getElementById("phase");
  var fbText = document.getElementById("feedbackText");
  var msgEl = document.getElementById("msg");

  function syncGuideState() {
    var phase = phaseEl ? phaseEl.textContent : "";
    var fb = fbText ? fbText.textContent : "";
    var isSetup = phase.indexOf("Setting up") !== -1;

    if (isSetup) {
      guide.classList.add("show");
      var goodPos = fb.indexOf("Position good") !== -1 || fb.indexOf("सही") !== -1 || fb.indexOf("درست") !== -1;
      guide.classList.toggle("ready", goodPos);
      var lbl = document.getElementById("ptFrameLabel");
      if (lbl) lbl.textContent = goodPos ? "Framing Good — Hold Still" : "Fit Full Body Inside Box";
    } else {
      guide.classList.remove("show", "ready");
    }
  }

  if (phaseEl) {
    new MutationObserver(syncGuideState).observe(phaseEl, { childList: true, characterData: true, subtree: true });
  }
  if (fbText) {
    new MutationObserver(syncGuideState).observe(fbText, { childList: true, characterData: true, subtree: true });
  }
  if (msgEl) {
    new MutationObserver(function () {
      var t = msgEl.textContent || "";
      if (t.indexOf("Setup complete") !== -1 || t.indexOf("सेटअप पूरा") !== -1 || t.indexOf("سیٹ اپ مکمل") !== -1) {
        runStartCountdown();
      } else if (t.indexOf("Partial rep") !== -1) {
        Earcons.partial();
      } else if (t.indexOf("Set complete") !== -1) {
        Earcons.goal();
      }
    }).observe(msgEl, { childList: true, characterData: true, subtree: true });
  }

  // =========================================================================
  // 3. REP COUNT AUDIO CHIME
  // =========================================================================
  var repsEl = document.getElementById("reps");
  var prevReps = 0;
  if (repsEl) {
    new MutationObserver(function () {
      var cur = parseInt(repsEl.textContent, 10) || 0;
      if (cur > prevReps) {
        Earcons.rep();
        gesturePill.classList.add("on");
      } else if (cur === 0) {
        gesturePill.classList.remove("on", "hold");
      }
      prevReps = cur;
    }).observe(repsEl, { childList: true, characterData: true, subtree: true });
  }

  // =========================================================================
  // 4. HANDS-FREE AIR GESTURE (BOTH HANDS OVERHEAD FOR 2 SECONDS TO SAVE)
  // =========================================================================
  // Uses the skeleton overlay canvas pixels at the top-center zone or hooks into
  // MediaPipe results if exposed; here we sample the top-left & top-right skeleton
  // joint markers drawn on #overlay so zero changes to index.html are needed.
  var overlay = document.getElementById("overlay");
  var holdStart = 0;
  var gestureCooldown = 0;

  setInterval(function () {
    var curReps = repsEl ? (parseInt(repsEl.textContent, 10) || 0) : 0;
    var phase = phaseEl ? phaseEl.textContent : "";
    var exSel = document.getElementById("exercise");
    var exName = exSel && exSel.options[exSel.selectedIndex] ? exSel.options[exSel.selectedIndex].textContent.toLowerCase() : "";

    // Only enable hands-free save when at least 1 rep is done, camera is active,
    // and the current exercise is NOT an overhead arm exercise (to avoid false triggers)
    var isOverheadEx = exName.indexOf("overhead") !== -1 || exName.indexOf("flexion") !== -1 || exName.indexOf("abduction") !== -1;
    if (curReps < 1 || phase === "Start the camera" || isOverheadEx || !overlay || !overlay.width) {
      gesturePill.classList.remove("on", "hold");
      holdStart = 0;
      return;
    }

    gesturePill.classList.add("on");
    if (Date.now() < gestureCooldown) return;

    // Check top 14% band of the skeleton canvas for bright teal key-joint pixels (wrists raised high)
    try {
      var ctx = overlay.getContext("2d");
      var w = overlay.width;
      var bandH = Math.max(10, Math.round(overlay.height * 0.14));
      var imgData = ctx.getImageData(Math.round(w * 0.15), 0, Math.round(w * 0.7), bandH).data;
      var tealPixels = 0;
      for (var i = 0; i < imgData.length; i += 16) {
        // Key joint color in index.html is #2dd4bf (R:45, G:212, B:191)
        if (imgData[i] < 90 && imgData[i + 1] > 180 && imgData[i + 2] > 165 && imgData[i + 3] > 200) {
          tealPixels++;
        }
      }

      if (tealPixels >= 12) {
        if (!holdStart) holdStart = Date.now();
        var heldSec = (Date.now() - holdStart) / 1000;
        gesturePill.classList.add("hold");
        gesturePill.textContent = "Hands up: Saving in " + Math.max(0, (2 - heldSec)).toFixed(1) + "s...";

        if (heldSec >= 2.0) {
          holdStart = 0;
          gestureCooldown = Date.now() + 5000;
          gesturePill.classList.remove("hold");
          gesturePill.textContent = "Saved hands-free!";
          Earcons.gesture();
          var saveBtn = document.getElementById("saveBtn");
          if (saveBtn) saveBtn.click();
        }
      } else {
        holdStart = 0;
        gesturePill.classList.remove("hold");
        gesturePill.textContent = "Raise both hands 2s to Save";
      }
    } catch (e) {}
  }, 250);
})();
