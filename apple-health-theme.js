// apple-health-theme.js - Apple Health Grouped-Card Aesthetic + Light/Dark Toggle
(function () {
  var MODE_KEY = "physiotrack:health_mode"; // "light" | "dark"

  var css = document.createElement("style");
  css.textContent =
    /* =====================================================================
       1. APPLE HEALTH COLOR TOKENS (LIGHT & DARK)
       ===================================================================== */
    ":root, [data-ah-mode='light'] {" +
      "--ah-bg: #f2f2f7;" +
      "--ah-card: #ffffff;" +
      "--ah-card-alt: #f9f9fb;" +
      "--ah-text: #000000;" +
      "--ah-sub: #3c3c43;" +
      "--ah-muted: #6e6e73;" +
      "--ah-sep: rgba(60, 60, 67, 0.14);" +
      "--ah-teal: #00a896;" +
      "--ah-teal-soft: rgba(0, 168, 150, 0.12);" +
      "--ah-coral: #ff2d55;" +
      "--ah-sky: #007aff;" +
      "--ah-amber: #ff9500;" +
      "--ah-green: #34c759;" +
      "--ah-shadow: 0 2px 12px rgba(0, 0, 0, 0.045), 0 0.5px 1px rgba(0, 0, 0, 0.04);" +
      "--ah-bar-bg: rgba(249, 249, 249, 0.86);" +
      "--ah-input-bg: #f2f2f7;" +
      "--ah-badge-bg: #e5e5ea;" +
    "}" +
    "[data-ah-mode='dark'] {" +
      "--ah-bg: #000000;" +
      "--ah-card: #1c1c1e;" +
      "--ah-card-alt: #2c2c2e;" +
      "--ah-text: #ffffff;" +
      "--ah-sub: #ebebf5;" +
      "--ah-muted: #8e8e93;" +
      "--ah-sep: rgba(235, 235, 245, 0.16);" +
      "--ah-teal: #2dd4bf;" +
      "--ah-teal-soft: rgba(45, 212, 191, 0.18);" +
      "--ah-coral: #ff375f;" +
      "--ah-sky: #0a84ff;" +
      "--ah-amber: #ff9f0a;" +
      "--ah-green: #30d158;" +
      "--ah-shadow: 0 4px 18px rgba(0, 0, 0, 0.5);" +
      "--ah-bar-bg: rgba(28, 28, 30, 0.86);" +
      "--ah-input-bg: #2c2c2e;" +
      "--ah-badge-bg: #3a3a3c;" +
    "}" +

    /* Sync existing app CSS custom properties to Apple Health tokens */
    ":root, [data-ah-mode='light'], [data-ah-mode='dark'] {" +
      "--navy: var(--ah-input-bg) !important;" +
      "--panel: var(--ah-card) !important;" +
      "--text: var(--ah-text) !important;" +
      "--muted: var(--ah-muted) !important;" +
      "--line: var(--ah-sep) !important;" +
      "--teal: var(--ah-teal) !important;" +
      "--amber: var(--ah-amber) !important;" +
      "--red: var(--ah-coral) !important;" +
    "}" +

    /* =====================================================================
       2. GROUPED CANVAS, LARGE iOS TITLES & INSET CARDS
       ===================================================================== */
    "body {" +
      "background: var(--ah-bg) !important;" +
      "background-image: none !important;" +
      "color: var(--ah-text) !important;" +
      "font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', system-ui, sans-serif !important;" +
      "-webkit-font-smoothing: antialiased;" +
      "padding-bottom: 92px !important;" +
    "}" +
    ".wrap {" +
      "max-width: 580px !important;" +
      "padding: 12px 16px !important;" +
    "}" +
    "h1 {" +
      "font-size: 1.85rem !important;" +
      "font-weight: 700 !important;" +
      "letter-spacing: -0.025em !important;" +
      "color: var(--ah-text) !important;" +
      "margin: 6px 0 12px !important;" +
    "}" +
    ".card {" +
      "background: var(--ah-card) !important;" +
      "backdrop-filter: none !important;" +
      "-webkit-backdrop-filter: none !important;" +
      "border: 1px solid var(--ah-sep) !important;" +
      "border-radius: 16px !important;" +
      "box-shadow: var(--ah-shadow) !important;" +
      "padding: 16px !important;" +
      "margin-bottom: 14px !important;" +
    "}" +

    /* =====================================================================
       3. APPLE HEALTH FORM CONTROLS & PILL BUTTONS
       ===================================================================== */
    "label {" +
      "font-size: 0.78rem !important;" +
      "font-weight: 600 !important;" +
      "color: var(--ah-muted) !important;" +
      "letter-spacing: -0.01em;" +
    "}" +
    "select, input:not([type='range']):not([type='checkbox']):not([type='radio']) {" +
      "background-color: var(--ah-input-bg) !important;" +
      "color: var(--ah-text) !important;" +
      "border: 1px solid var(--ah-sep) !important;" +
      "border-radius: 12px !important;" +
      "min-height: 44px;" +
      "font-size: 0.95rem;" +
    "}" +
    "button {" +
      "border-radius: 12px !important;" +
      "font-weight: 600 !important;" +
      "background: var(--ah-card-alt) !important;" +
      "color: var(--ah-text) !important;" +
      "border: 1px solid var(--ah-sep) !important;" +
      "transition: transform 0.12s ease, opacity 0.15s ease !important;" +
    "}" +
    "button:active { transform: scale(0.97) !important; opacity: 0.85; }" +
    "button.main {" +
      "background: var(--ah-teal) !important;" +
      "color: #ffffff !important;" +
      "border: none !important;" +
      "box-shadow: 0 4px 12px var(--ah-teal-soft) !important;" +
    "}" +
    "button.danger {" +
      "background: rgba(255, 45, 85, 0.12) !important;" +
      "color: var(--ah-coral) !important;" +
      "border: 1px solid rgba(255, 45, 85, 0.28) !important;" +
    "}" +

    /* =====================================================================
       4. CAMERA FRAME, ACTIVITY RINGS & TIMELINE REFINEMENTS
       ===================================================================== */
    ".cam-box, #camBox, .video-wrap {" +
      "border-radius: 16px !important;" +
      "overflow: hidden;" +
      "border: 1px solid var(--ah-sep) !important;" +
      "box-shadow: var(--ah-shadow) !important;" +
    "}" +
    ".cam-box::after, #camBox::after { display: none !important; }" +
    ".pt-week-strip .pt-day-pill {" +
      "background: var(--ah-card-alt) !important;" +
      "border-color: var(--ah-sep) !important;" +
      "border-radius: 14px !important;" +
    "}" +
    ".pt-week-strip .pt-day-pill.done {" +
      "background: var(--ah-teal-soft) !important;" +
      "border-color: var(--ah-teal) !important;" +
      "color: var(--ah-teal) !important;" +
    "}" +
    ".pt-week-strip .pt-day-pill.done .pt-day-dot {" +
      "background: var(--ah-teal) !important;" +
      "border-color: var(--ah-teal) !important;" +
      "color: #ffffff !important;" +
    "}" +
    ".pt-hero-box, .pt-step-card, .pt-stretch-cue, .pt-stretch-timer-box, .pt-chat-log, .pt-act-item {" +
      "background: var(--ah-card-alt) !important;" +
      "border-color: var(--ah-sep) !important;" +
    "}" +

    /* =====================================================================
       5. FROSTED iOS BOTTOM TAB BAR
       ===================================================================== */
    ".pt-nav {" +
      "position: fixed !important;" +
      "bottom: 0 !important;" +
      "left: 0 !important;" +
      "right: 0 !important;" +
      "width: 100% !important;" +
      "max-width: 100% !important;" +
      "transform: none !important;" +
      "background: var(--ah-bar-bg) !important;" +
      "backdrop-filter: saturate(180%) blur(20px) !important;" +
      "-webkit-backdrop-filter: saturate(180%) blur(20px) !important;" +
      "border-top: 0.5px solid var(--ah-sep) !important;" +
      "border-left: none !important;" +
      "border-right: none !important;" +
      "border-bottom: none !important;" +
      "border-radius: 0 !important;" +
      "padding: 6px 8px calc(6px + env(safe-area-inset-bottom)) !important;" +
      "box-shadow: none !important;" +
      "z-index: 900 !important;" +
    "}" +
    ".pt-nav button {" +
      "background: transparent !important;" +
      "border: none !important;" +
      "box-shadow: none !important;" +
      "color: var(--ah-muted) !important;" +
      "font-size: 0.7rem !important;" +
    "}" +
    ".pt-nav button.active {" +
      "background: transparent !important;" +
      "color: var(--ah-teal) !important;" +
    "}" +

    /* =====================================================================
       6. APPLE HEALTH MODE SWITCH IN PROFILE TAB
       ===================================================================== */
    ".pt-ah-switcher {" +
      "margin-top: 14px;" +
      "padding-top: 14px;" +
      "border-top: 1px solid var(--ah-sep);" +
      "display: flex;" +
      "justify-content: space-between;" +
      "align-items: center;" +
      "gap: 10px;" +
    "}" +
    ".pt-ah-seg {" +
      "display: inline-grid;" +
      "grid-template-columns: 1fr 1fr;" +
      "background: var(--ah-input-bg);" +
      "padding: 3px;" +
      "border-radius: 10px;" +
      "border: 1px solid var(--ah-sep);" +
    "}" +
    ".pt-ah-seg button {" +
      "min-height: 32px;" +
      "padding: 0 12px;" +
      "font-size: 0.8rem;" +
      "border: none !important;" +
      "border-radius: 8px !important;" +
      "background: transparent !important;" +
      "color: var(--ah-muted) !important;" +
    "}" +
    ".pt-ah-seg button.active {" +
      "background: var(--ah-card) !important;" +
      "color: var(--ah-text) !important;" +
      "box-shadow: 0 1px 4px rgba(0,0,0,0.12) !important;" +
    "}";
  document.head.appendChild(css);

  function setMode(mode) {
    var clean = mode === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-ah-mode", clean);
    try { localStorage.setItem(MODE_KEY, clean); } catch (e) {}
    switcher.querySelectorAll("button").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-ah-val") === clean);
    });
  }

  var saved = "light";
  try { saved = localStorage.getItem(MODE_KEY) || "light"; } catch (e) {}
  setMode(saved);

  var switcher = document.createElement("div");
  switcher.className = "pt-ah-switcher";
  switcher.innerHTML =
    '<div>' +
      '<div style="font-weight:700;font-size:.9rem;color:var(--ah-text)">Health Appearance</div>' +
      '<div class="small" style="margin:2px 0 0">Switch between Light &amp; Dark grouped cards</div>' +
    '</div>' +
    '<div class="pt-ah-seg">' +
      '<button type="button" data-ah-val="light">Light</button>' +
      '<button type="button" data-ah-val="dark">Dark</button>' +
    '</div>';

  switcher.querySelectorAll("button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setMode(btn.getAttribute("data-ah-val"));
    });
  });

  function mountSwitcher() {
    var profCard = document.querySelector(".pt-prof-card");
    if (profCard && !profCard.contains(switcher)) {
      profCard.appendChild(switcher);
      setMode(localStorage.getItem(MODE_KEY) || "light");
      return true;
    }
    return false;
  }

  if (!mountSwitcher()) {
    var obs = new MutationObserver(function () {
      if (mountSwitcher()) obs.disconnect();
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }
})();// apple-health-theme.js - Apple Health Grouped-Card Aesthetic + Light/Dark Toggle
(function () {
  var MODE_KEY = "physiotrack:health_mode"; // "light" | "dark"

  var css = document.createElement("style");
  css.textContent =
    /* =====================================================================
       1. APPLE HEALTH COLOR TOKENS (LIGHT & DARK)
       ===================================================================== */
    ":root, [data-ah-mode='light'] {" +
      "--ah-bg: #f2f2f7;" +
      "--ah-card: #ffffff;" +
      "--ah-card-alt: #f9f9fb;" +
      "--ah-text: #000000;" +
      "--ah-sub: #3c3c43;" +
      "--ah-muted: #6e6e73;" +
      "--ah-sep: rgba(60, 60, 67, 0.14);" +
      "--ah-teal: #00a896;" +
      "--ah-teal-soft: rgba(0, 168, 150, 0.12);" +
      "--ah-coral: #ff2d55;" +
      "--ah-sky: #007aff;" +
      "--ah-amber: #ff9500;" +
      "--ah-green: #34c759;" +
      "--ah-shadow: 0 2px 12px rgba(0, 0, 0, 0.045), 0 0.5px 1px rgba(0, 0, 0, 0.04);" +
      "--ah-bar-bg: rgba(249, 249, 249, 0.86);" +
      "--ah-input-bg: #f2f2f7;" +
      "--ah-badge-bg: #e5e5ea;" +
    "}" +
    "[data-ah-mode='dark'] {" +
      "--ah-bg: #000000;" +
      "--ah-card: #1c1c1e;" +
      "--ah-card-alt: #2c2c2e;" +
      "--ah-text: #ffffff;" +
      "--ah-sub: #ebebf5;" +
      "--ah-muted: #8e8e93;" +
      "--ah-sep: rgba(235, 235, 245, 0.16);" +
      "--ah-teal: #2dd4bf;" +
      "--ah-teal-soft: rgba(45, 212, 191, 0.18);" +
      "--ah-coral: #ff375f;" +
      "--ah-sky: #0a84ff;" +
      "--ah-amber: #ff9f0a;" +
      "--ah-green: #30d158;" +
      "--ah-shadow: 0 4px 18px rgba(0, 0, 0, 0.5);" +
      "--ah-bar-bg: rgba(28, 28, 30, 0.86);" +
      "--ah-input-bg: #2c2c2e;" +
      "--ah-badge-bg: #3a3a3c;" +
    "}" +

    /* Sync existing app CSS custom properties to Apple Health tokens */
    ":root, [data-ah-mode='light'], [data-ah-mode='dark'] {" +
      "--navy: var(--ah-input-bg) !important;" +
      "--panel: var(--ah-card) !important;" +
      "--text: var(--ah-text) !important;" +
      "--muted: var(--ah-muted) !important;" +
      "--line: var(--ah-sep) !important;" +
      "--teal: var(--ah-teal) !important;" +
      "--amber: var(--ah-amber) !important;" +
      "--red: var(--ah-coral) !important;" +
    "}" +

    /* =====================================================================
       2. GROUPED CANVAS, LARGE iOS TITLES & INSET CARDS
       ===================================================================== */
    "body {" +
      "background: var(--ah-bg) !important;" +
      "background-image: none !important;" +
      "color: var(--ah-text) !important;" +
      "font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', system-ui, sans-serif !important;" +
      "-webkit-font-smoothing: antialiased;" +
      "padding-bottom: 92px !important;" +
    "}" +
    ".wrap {" +
      "max-width: 580px !important;" +
      "padding: 12px 16px !important;" +
    "}" +
    "h1 {" +
      "font-size: 1.85rem !important;" +
      "font-weight: 700 !important;" +
      "letter-spacing: -0.025em !important;" +
      "color: var(--ah-text) !important;" +
      "margin: 6px 0 12px !important;" +
    "}" +
    ".card {" +
      "background: var(--ah-card) !important;" +
      "backdrop-filter: none !important;" +
      "-webkit-backdrop-filter: none !important;" +
      "border: 1px solid var(--ah-sep) !important;" +
      "border-radius: 16px !important;" +
      "box-shadow: var(--ah-shadow) !important;" +
      "padding: 16px !important;" +
      "margin-bottom: 14px !important;" +
    "}" +

    /* =====================================================================
       3. APPLE HEALTH FORM CONTROLS & PILL BUTTONS
       ===================================================================== */
    "label {" +
      "font-size: 0.78rem !important;" +
      "font-weight: 600 !important;" +
      "color: var(--ah-muted) !important;" +
      "letter-spacing: -0.01em;" +
    "}" +
    "select, input:not([type='range']):not([type='checkbox']):not([type='radio']) {" +
      "background-color: var(--ah-input-bg) !important;" +
      "color: var(--ah-text) !important;" +
      "border: 1px solid var(--ah-sep) !important;" +
      "border-radius: 12px !important;" +
      "min-height: 44px;" +
      "font-size: 0.95rem;" +
    "}" +
    "button {" +
      "border-radius: 12px !important;" +
      "font-weight: 600 !important;" +
      "background: var(--ah-card-alt) !important;" +
      "color: var(--ah-text) !important;" +
      "border: 1px solid var(--ah-sep) !important;" +
      "transition: transform 0.12s ease, opacity 0.15s ease !important;" +
    "}" +
    "button:active { transform: scale(0.97) !important; opacity: 0.85; }" +
    "button.main {" +
      "background: var(--ah-teal) !important;" +
      "color: #ffffff !important;" +
      "border: none !important;" +
      "box-shadow: 0 4px 12px var(--ah-teal-soft) !important;" +
    "}" +
    "button.danger {" +
      "background: rgba(255, 45, 85, 0.12) !important;" +
      "color: var(--ah-coral) !important;" +
      "border: 1px solid rgba(255, 45, 85, 0.28) !important;" +
    "}" +

    /* =====================================================================
       4. CAMERA FRAME, ACTIVITY RINGS & TIMELINE REFINEMENTS
       ===================================================================== */
    ".cam-box, #camBox, .video-wrap {" +
      "border-radius: 16px !important;" +
      "overflow: hidden;" +
      "border: 1px solid var(--ah-sep) !important;" +
      "box-shadow: var(--ah-shadow) !important;" +
    "}" +
    ".cam-box::after, #camBox::after { display: none !important; }" +
    ".pt-week-strip .pt-day-pill {" +
      "background: var(--ah-card-alt) !important;" +
      "border-color: var(--ah-sep) !important;" +
      "border-radius: 14px !important;" +
    "}" +
    ".pt-week-strip .pt-day-pill.done {" +
      "background: var(--ah-teal-soft) !important;" +
      "border-color: var(--ah-teal) !important;" +
      "color: var(--ah-teal) !important;" +
    "}" +
    ".pt-week-strip .pt-day-pill.done .pt-day-dot {" +
      "background: var(--ah-teal) !important;" +
      "border-color: var(--ah-teal) !important;" +
      "color: #ffffff !important;" +
    "}" +
    ".pt-hero-box, .pt-step-card, .pt-stretch-cue, .pt-stretch-timer-box, .pt-chat-log, .pt-act-item {" +
      "background: var(--ah-card-alt) !important;" +
      "border-color: var(--ah-sep) !important;" +
    "}" +

    /* =====================================================================
       5. FROSTED iOS BOTTOM TAB BAR
       ===================================================================== */
    ".pt-nav {" +
      "position: fixed !important;" +
      "bottom: 0 !important;" +
      "left: 0 !important;" +
      "right: 0 !important;" +
      "width: 100% !important;" +
      "max-width: 100% !important;" +
      "transform: none !important;" +
      "background: var(--ah-bar-bg) !important;" +
      "backdrop-filter: saturate(180%) blur(20px) !important;" +
      "-webkit-backdrop-filter: saturate(180%) blur(20px) !important;" +
      "border-top: 0.5px solid var(--ah-sep) !important;" +
      "border-left: none !important;" +
      "border-right: none !important;" +
      "border-bottom: none !important;" +
      "border-radius: 0 !important;" +
      "padding: 6px 8px calc(6px + env(safe-area-inset-bottom)) !important;" +
      "box-shadow: none !important;" +
      "z-index: 900 !important;" +
    "}" +
    ".pt-nav button {" +
      "background: transparent !important;" +
      "border: none !important;" +
      "box-shadow: none !important;" +
      "color: var(--ah-muted) !important;" +
      "font-size: 0.7rem !important;" +
    "}" +
    ".pt-nav button.active {" +
      "background: transparent !important;" +
      "color: var(--ah-teal) !important;" +
    "}" +

    /* =====================================================================
       6. APPLE HEALTH MODE SWITCH IN PROFILE TAB
       ===================================================================== */
    ".pt-ah-switcher {" +
      "margin-top: 14px;" +
      "padding-top: 14px;" +
      "border-top: 1px solid var(--ah-sep);" +
      "display: flex;" +
      "justify-content: space-between;" +
      "align-items: center;" +
      "gap: 10px;" +
    "}" +
    ".pt-ah-seg {" +
      "display: inline-grid;" +
      "grid-template-columns: 1fr 1fr;" +
      "background: var(--ah-input-bg);" +
      "padding: 3px;" +
      "border-radius: 10px;" +
      "border: 1px solid var(--ah-sep);" +
    "}" +
    ".pt-ah-seg button {" +
      "min-height: 32px;" +
      "padding: 0 12px;" +
      "font-size: 0.8rem;" +
      "border: none !important;" +
      "border-radius: 8px !important;" +
      "background: transparent !important;" +
      "color: var(--ah-muted) !important;" +
    "}" +
    ".pt-ah-seg button.active {" +
      "background: var(--ah-card) !important;" +
      "color: var(--ah-text) !important;" +
      "box-shadow: 0 1px 4px rgba(0,0,0,0.12) !important;" +
    "}";
  document.head.appendChild(css);

  function setMode(mode) {
    var clean = mode === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-ah-mode", clean);
    try { localStorage.setItem(MODE_KEY, clean); } catch (e) {}
    switcher.querySelectorAll("button").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-ah-val") === clean);
    });
  }

  var saved = "light";
  try { saved = localStorage.getItem(MODE_KEY) || "light"; } catch (e) {}
  setMode(saved);

  var switcher = document.createElement("div");
  switcher.className = "pt-ah-switcher";
  switcher.innerHTML =
    '<div>' +
      '<div style="font-weight:700;font-size:.9rem;color:var(--ah-text)">Health Appearance</div>' +
      '<div class="small" style="margin:2px 0 0">Switch between Light &amp; Dark grouped cards</div>' +
    '</div>' +
    '<div class="pt-ah-seg">' +
      '<button type="button" data-ah-val="light">Light</button>' +
      '<button type="button" data-ah-val="dark">Dark</button>' +
    '</div>';

  switcher.querySelectorAll("button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setMode(btn.getAttribute("data-ah-val"));
    });
  });

  function mountSwitcher() {
    var profCard = document.querySelector(".pt-prof-card");
    if (profCard && !profCard.contains(switcher)) {
      profCard.appendChild(switcher);
      setMode(localStorage.getItem(MODE_KEY) || "light");
      return true;
    }
    return false;
  }

  if (!mountSwitcher()) {
    var obs = new MutationObserver(function () {
      if (mountSwitcher()) obs.disconnect();
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }
})();
