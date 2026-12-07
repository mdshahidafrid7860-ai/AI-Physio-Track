// i18n.js - Multi-language support for AI PhysioTrack
(function () {
  var STORAGE_KEY = "physiotrack:lang";

  var DICT = {
    en: {
      // Header & Controls
      "Your movement coach": "Your movement coach",
      "Category": "Category",
      "Exercise": "Exercise",
      "Side": "Side",
      "Auto (best seen)": "Auto (best seen)",
      "Right": "Right",
      "Left": "Left",
      "Goal (reps)": "Goal (reps)",
      "Watch demo": "Watch demo",
      "Hide demo": "Hide demo",
      "Set video link": "Set video link",
      "Start Camera": "Start Camera",
      "Switch Camera": "Switch Camera",
      "Stop Camera": "Stop Camera",
      "Calibrate to my movement": "Calibrate to my movement",
      "Use standard ranges": "Use standard ranges",

      // Camera & Posture Feedback
      "Camera is off. Tap Start Camera.": "Camera is off. Tap Start Camera.",
      "Posture feedback appears here": "Posture feedback appears here",
      "Loading AI model...": "Loading AI model...",
      "AI model ready. Tap Start Camera.": "AI model ready. Tap Start Camera.",
      "Step into the camera view": "Step into the camera view",
      "Step back so your whole body is in view": "Step back so your whole body is in view",
      "Turn side-on to the camera": "Turn side-on to the camera",
      "Face the camera": "Face the camera",
      "Position good. Hold still...": "Position good. Hold still...",
      "Setup complete. Get into the start position.": "Setup complete. Get into the start position.",
      "Correct posture": "Correct posture",
      "Keep your back straight": "Keep your back straight",
      "Move in the right direction": "Move in the right direction",
      "Avoid excessive movement": "Avoid excessive movement",
      "Move slowly": "Move slowly",
      "Adjust your position": "Adjust your position",
      "Move it forward, in front of you": "Move it forward, in front of you",
      "Move it backward, behind you": "Move it backward, behind you",
      "Move it out to the side": "Move it out to the side",

      // Dashboard & History
      "Duration": "Duration",
      "Form score": "Form score",
      "Posture": "Posture",
      "Save session": "Save session",
      "Reset": "Reset",
      "Session history": "Session history",
      "Clear history": "Clear history",
      "Technical details": "Technical details",

      // Categories
      "Shoulder": "Shoulder",
      "Elbow & arm": "Elbow & arm",
      "Trunk & spine": "Trunk & spine",
      "Hip": "Hip",
      "Knee": "Knee",
      "Squats & lunges": "Squats & lunges",
      "Ankle & foot": "Ankle & foot"
    },

    hi: {
      // Header & Controls
      "Your movement coach": "आपका मूवमेंट कोच",
      "Category": "श्रेणी (Category)",
      "Exercise": "व्यायाम (Exercise)",
      "Side": "तरफ (Side)",
      "Auto (best seen)": "ऑटो (जो साफ दिखे)",
      "Right": "दायां (Right)",
      "Left": "बायां (Left)",
      "Goal (reps)": "लक्ष्य (Reps)",
      "Watch demo": "डेमो देखें",
      "Hide demo": "डेमो छुपाएं",
      "Set video link": "वीडियो लिंक लगाएं",
      "Start Camera": "कैमरा चालू करें",
      "Switch Camera": "कैमरा बदलें",
      "Stop Camera": "कैमरा बंद करें",
      "Calibrate to my movement": "मेरी गति के अनुसार सेट करें",
      "Use standard ranges": "सामान्य रेंज उपयोग करें",

      // Camera & Posture Feedback
      "Camera is off. Tap Start Camera.": "कैमरा बंद है। कैमरा चालू करें पर टैप करें।",
      "Posture feedback appears here": "पॉश्चर की जानकारी यहाँ दिखेगी",
      "Loading AI model...": "AI मॉडल लोड हो रहा है...",
      "AI model ready. Tap Start Camera.": "AI मॉडल तैयार है। कैमरा चालू करें।",
      "Step into the camera view": "कैमरे के सामने आएं",
      "Step back so your whole body is in view": "थोड़ा पीछे हटें ताकि पूरा शरीर दिखे",
      "Turn side-on to the camera": "कैमरे की तरफ करवट (साइड) होकर खड़े हों",
      "Face the camera": "कैमरे की तरफ मुंह करके खड़े हों",
      "Position good. Hold still...": "पोज़िशन सही है। स्थिर रहें...",
      "Setup complete. Get into the start position.": "सेटअप पूरा हुआ। शुरुआती पोज़िशन में आएं।",
      "Correct posture": "सही पॉश्चर",
      "Keep your back straight": "अपनी पीठ सीधी रखें",
      "Move in the right direction": "सही दिशा में मूवमेंट करें",
      "Avoid excessive movement": "शरीर को ज़्यादा न हिलाएं",
      "Move slowly": "धीरे-धीरे करें",
      "Adjust your position": "अपनी पोज़िशन ठीक करें",
      "Move it forward, in front of you": "इसे अपने सामने आगे की ओर ले जाएं",
      "Move it backward, behind you": "इसे पीछे की ओर ले जाएं",
      "Move it out to the side": "इसे बगल (साइड) की ओर ले जाएं",

      // Dashboard & History
      "Duration": "समय",
      "Form score": "फॉर्म स्कोर",
      "Posture": "पॉश्चर",
      "Save session": "सेशन सेव करें",
      "Reset": "रीसेट",
      "Session history": "पिछले सेशन",
      "Clear history": "हिस्ट्री मिटाएं",
      "Technical details": "तकनीकी जानकारी",

      // Categories
      "Shoulder": "कंधा (Shoulder)",
      "Elbow & arm": "कोहनी और बांह (Elbow & arm)",
      "Trunk & spine": "कमर और रीढ़ (Trunk & spine)",
      "Hip": "कूल्हा (Hip)",
      "Knee": "घुटना (Knee)",
      "Squats & lunges": "स्क्वैट्स और लंजेस",
      "Ankle & foot": "टखना और पैर (Ankle & foot)"
    }
  };

  var currentLang = "en";
  try {
    var saved = localStorage.getItem(STORAGE_KEY);
    if (saved && DICT[saved]) currentLang = saved;
  } catch (e) {}

  // Store original English strings on DOM nodes so switching back to English works cleanly
  function translateNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      var raw = node.nodeValue;
      var trimmed = raw.trim();
      if (!trimmed) return;
      if (!node._origText) node._origText = trimmed;

      var map = DICT[currentLang] || DICT.en;
      var translated = map[node._origText];
      if (translated && trimmed !== translated) {
        node.nodeValue = raw.replace(trimmed, translated);
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.tagName === "SCRIPT" || node.tagName === "STYLE") return;
      for (var i = 0; i < node.childNodes.length; i++) {
        translateNode(node.childNodes[i]);
      }
    }
  }

  function applyLanguage(lang) {
    if (!DICT[lang]) return;
    currentLang = lang;
    try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) {}
    document.documentElement.lang = lang;
    translateNode(document.body);
  }

  // Inject Language Picker Bar at top of .wrap
  function injectLanguageBar() {
    var wrap = document.querySelector(".wrap");
    if (!wrap) return;

    var bar = document.createElement("div");
    bar.style.cssText = "display:flex;justify-content:flex-end;align-items:center;gap:8px;margin-bottom:8px";

    var lbl = document.createElement("span");
    lbl.textContent = "Language:";
    lbl.style.cssText = "color:var(--muted);font-size:.85rem";

    var sel = document.createElement("select");
    sel.style.cssText = "width:auto;padding:6px 10px;font-size:.85rem;min-height:34px";
    sel.innerHTML =
      '<option value="en">English</option>' +
      '<option value="hi">हिन्दी (Hindi)</option>';
    sel.value = currentLang;

    sel.addEventListener("change", function () {
      applyLanguage(sel.value);
    });

    bar.appendChild(lbl);
    bar.appendChild(sel);
    wrap.insertBefore(bar, wrap.firstChild);
  }

  // Watch for dynamic feedback/status updates from your main script, assess.js, and auth.js
  var observer = new MutationObserver(function (mutations) {
    if (currentLang === "en") return;
    mutations.forEach(function (m) {
      if (m.type === "characterData") {
        // Reset cached English key if JS updated the text dynamically
        m.target._origText = m.target.nodeValue.trim();
        translateNode(m.target);
      } else if (m.addedNodes && m.addedNodes.length) {
        m.addedNodes.forEach(function (n) { translateNode(n); });
      }
    });
  });

  injectLanguageBar();
  applyLanguage(currentLang);
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });

  // Optional helper for dynamic strings with numbers (e.g., "of 10 reps")
  window.PT_i18n = {
    setLang: applyLanguage,
    getLang: function () { return currentLang; },
    addTranslations: function (langCode, entries) {
      DICT[langCode] = Object.assign(DICT[langCode] || {}, entries);
    }
  };
})();
