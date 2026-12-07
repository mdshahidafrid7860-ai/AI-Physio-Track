// voice.js - Real-time Spoken Alignment & Posture Coach for AI PhysioTrack
(function () {
  if (!("speechSynthesis" in window)) return;

  var STORAGE_KEY = "physiotrack:voice";
  var enabled = true;
  try {
    if (localStorage.getItem(STORAGE_KEY) === "off") enabled = false;
  } catch (e) {}

  var lastSpoken = "";
  var lastSpokenAt = 0;
  var COOLDOWN_MS = 4500; // Minimum gap before repeating the exact same instruction

  // Phrases that should be spoken aloud during alignment, calibration, and exercise
  var SPEAKABLE_PATTERNS = [
    /step into/i,
    /step back/i,
    /turn side/i,
    /face the camera/i,
    /face directly/i,
    /position good/i,
    /setup complete/i,
    /hold still/i,
    /keep your back/i,
    /move in the right/i,
    /move it forward/i,
    /move it backward/i,
    /move it out/i,
    /avoid excessive/i,
    /move slowly/i,
    /adjust your position/i,
    /set complete/i,
    /assessment complete/i,
    /calibrating/i,
    // Hindi equivalents (if i18n.js is active)
    /कैमरे के सामने/,
    /पीछे हटें/,
    /करवट/,
    /मुंह करके/,
    /पोज़िशन सही/,
    /सेटअप पूरा/,
    /पीठ सीधी/,
    /धीरे-धीरे/
  ];

  function shouldSpeak(text) {
    if (!text) return false;
    return SPEAKABLE_PATTERNS.some(function (rx) { return rx.test(text); });
  }

  function speak(text, force) {
    if (!enabled || !text) return;
    var clean = text.replace(/\(.*?\)/g, "").trim(); // Strip parenthetical degree numbers for smoother speech
    if (!clean) return;

    var now = Date.now();
    if (!force && clean === lastSpoken && (now - lastSpokenAt) < COOLDOWN_MS) return;

    // Interrupt outdated alignment cue if a new instruction arrives
    if (clean !== lastSpoken) {
      window.speechSynthesis.cancel();
    }

    var utter = new SpeechSynthesisUtterance(clean);
    var lang = document.documentElement.lang || "en";
    utter.lang = lang === "hi" ? "hi-IN" : "en-IN";
    utter.rate = 0.96;  // Slightly slower for clear patient comprehension
    utter.pitch = 1.0;

    lastSpoken = clean;
    lastSpokenAt = now;
    window.speechSynthesis.speak(utter);
  }

  // Add a Voice On/Off toggle button right next to View style / Start Camera
  function injectVoiceButton() {
    var styleBtn = document.getElementById("styleBtn");
    if (!styleBtn || !styleBtn.parentNode) return;

    var btn = document.createElement("button");
    btn.id = "voiceBtn";
    btn.className = "full";
    btn.textContent = enabled ? "Voice guide: On" : "Voice guide: Off";

    btn.addEventListener("click", function () {
      enabled = !enabled;
      try { localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off"); } catch (e) {}
      btn.textContent = enabled ? "Voice guide: On" : "Voice guide: Off";
      if (!enabled) {
        window.speechSynthesis.cancel();
      } else {
        speak(document.documentElement.lang === "hi" ? "आवाज़ निर्देश चालू है" : "Voice guidance enabled", true);
      }
    });

    styleBtn.parentNode.insertBefore(btn, styleBtn.nextSibling);
  }

  // Unlock mobile audio synthesis when user taps Start Camera or Posture Scan
  document.addEventListener("click", function (e) {
    if (e.target && (e.target.id === "startBtn" || e.target.id === "ptAssessStartBtn")) {
      if (enabled) {
        var warm = new SpeechSynthesisUtterance("");
        window.speechSynthesis.speak(warm);
      }
    }
    if (e.target && e.target.id === "stopBtn") {
      window.speechSynthesis.cancel();
      lastSpoken = "";
    }
  });

  // Watch #feedbackText, #msg, and #ptAssessPrompt for alignment changes
  function watchElement(id) {
    var el = document.getElementById(id);
    if (!el) return;
    var obs = new MutationObserver(function () {
      var txt = el.textContent.trim();
      if (shouldSpeak(txt)) speak(txt, false);
    });
    obs.observe(el, { childList: true, subtree: true, characterData: true });
  }

  injectVoiceButton();
  watchElement("feedbackText");
  watchElement("msg");
  // Also watch posture assessment prompt if added dynamically
  setTimeout(function () { watchElement("ptAssessPrompt"); }, 500);

  // Expose manual trigger if needed
  window.PT_voice = { speak: speak };
})();
