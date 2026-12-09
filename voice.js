// voice.js - Real-time Spoken Alignment & Posture Coach (English, Hindi, Urdu) for AI PhysioTrack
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
    // English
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

    // Hindi
    /कैमरे के सामने/,
    /पीछे हटें/,
    /करवट/,
    /मुंह करके/,
    /पोज़िशन सही/,
    /सेटअप पूरा/,
    /पीठ सीधी/,
    /धीरे-धीरे/,

    // Urdu
    /کیمرے کے سامنے/,
    /پیچھے ہٹیں/,
    /کروٹ/,
    /منہ کر کے/,
    /پوزیشن درست/,
    /سیٹ اپ مکمل/,
    /کمر سیدھی/,
    /آہستہ آہستہ/
  ];

  function shouldSpeak(text) {
    if (!text) return false;
    return SPEAKABLE_PATTERNS.some(function (rx) { return rx.test(text); });
  }

  function getLocale() {
    var lang = document.documentElement.lang || "en";
    if (lang === "hi") return "hi-IN";
    if (lang === "ur") return "ur-IN";
    return "en-IN";
  }

  function pickVoice(locale) {
    var voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    // Exact locale match (e.g., ur-IN, hi-IN, en-IN)
    var exact = voices.find(function (v) { return v.lang && v.lang.toLowerCase() === locale.toLowerCase(); });
    if (exact) return exact;
    // Language prefix fallback (e.g., ur-PK for ur-IN)
    var prefix = locale.split("-")[0].toLowerCase();
    return voices.find(function (v) { return v.lang && v.lang.toLowerCase().indexOf(prefix) === 0; }) || null;
  }

  function speak(text, force) {
    if (!enabled || !text) return;
    // Strip parenthetical English/degree notes so speech sounds natural
    var clean = text.replace(/\(.*?\)/g, "").trim();
    if (!clean) return;

    var now = Date.now();
    if (!force && clean === lastSpoken && (now - lastSpokenAt) < COOLDOWN_MS) return;

    // Interrupt outdated alignment cue if a new instruction arrives
    if (clean !== lastSpoken) {
      window.speechSynthesis.cancel();
    }

    var locale = getLocale();
    var utter = new SpeechSynthesisUtterance(clean);
    utter.lang = locale;
    var matchedVoice = pickVoice(locale);
    if (matchedVoice) utter.voice = matchedVoice;
    utter.rate = 0.95; // Slightly slower for clear patient comprehension
    utter.pitch = 1.0;

    lastSpoken = clean;
    lastSpokenAt = now;
    window.speechSynthesis.speak(utter);
  }

  function toggleLabel() {
    var lang = document.documentElement.lang || "en";
    if (lang === "hi") return enabled ? "आवाज़ निर्देश: चालू" : "आवाज़ निर्देश: बंद";
    if (lang === "ur") return enabled ? "آواز کی رہنمائی: آن" : "آواز کی رہنمائی: آف";
    return enabled ? "Voice guide: On" : "Voice guide: Off";
  }

  // Add a Voice On/Off toggle button inside the controls grid
  function injectVoiceButton() {
    var styleBtn = document.getElementById("styleBtn");
    if (!styleBtn || !styleBtn.parentNode) return;

    var btn = document.createElement("button");
    btn.id = "voiceBtn";
    btn.className = "full";
    btn.textContent = toggleLabel();

    btn.addEventListener("click", function () {
      enabled = !enabled;
      try { localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off"); } catch (e) {}
      btn.textContent = toggleLabel();

      if (!enabled) {
        window.speechSynthesis.cancel();
      } else {
        var lang = document.documentElement.lang || "en";
        var msg = lang === "hi"
          ? "आवाज़ निर्देश चालू है"
          : (lang === "ur" ? "آواز کی رہنمائی آن ہے" : "Voice guidance enabled");
        speak(msg, true);
      }
    });

    styleBtn.parentNode.insertBefore(btn, styleBtn.nextSibling);

    // Keep button label synced if the user switches language later
    var langObs = new MutationObserver(function () {
      btn.textContent = toggleLabel();
    });
    langObs.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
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

  // Watch #feedbackText, #msg, and #ptAssessPrompt for live alignment changes
  function watchElement(id) {
    var el = document.getElementById(id);
    if (!el) return;
    var obs = new MutationObserver(function () {
      var txt = el.textContent.trim();
      if (shouldSpeak(txt)) speak(txt, false);
    });
    obs.observe(el, { childList: true, subtree: true, characterData: true });
  }

  // Preload browser speech voices
  if (window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = function () { window.speechSynthesis.getVoices(); };
  }

  injectVoiceButton();
  watchElement("feedbackText");
  watchElement("msg");
  setTimeout(function () { watchElement("ptAssessPrompt"); }, 500);

  // Expose manual trigger if needed by other modules
  window.PT_voice = { speak: speak };
})();
