// theme-polish.js - Unified Visual Polish + 3 Selectable App Themes (Clinical Glass, Daylight Clinic, Athletic Studio)
(function () {
  var THEME_KEY = "physiotrack:visual_theme";

  var css = document.createElement("style");
  css.textContent =
    /* =====================================================================
       1. BASE CSS VARIABLES & 3 SELECTABLE VISUAL THEMES
       ===================================================================== */
    ":root, [data-pt-theme='glass'] {" +
      "--navy: #071122;" +
      "--panel: rgba(13, 25, 48, 0.86);" +
      "--text: #f1f5f9;" +
      "--muted: #94a3b8;" +
      "--line: rgba(148, 163, 184, 0.18);" +
      "--teal: #2dd4bf;" +
      "--amber: #fbbf24;" +
      "--red: #f87171;" +
      "--bg-grad: radial-gradient(circle at 15% 0%, #0f2744 0%, #060d1a 55%, #040812 100%);" +
      "--card-shadow: 0 12px 32px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.08);" +
      "--card-blur: blur(14px);" +
      "--btn-glow: 0 4px 18px rgba(45, 212, 191, 0.28);" +
    "}" +
    "[data-pt-theme='daylight'] {" +
      "--navy: #f1f5f9;" +
      "--panel: #ffffff;" +
      "--text: #0f172a;" +
      "--muted: #475569;" +
      "--line: rgba(15, 23, 42, 0.12);" +
      "--teal: #0d9488;" +
      "--amber: #d97706;" +
      "--red: #dc2626;" +
      "--bg-grad: linear-gradient(180deg, #f8fafc 0%, #eef2f6 100%);" +
      "--card-shadow: 0 8px 24px rgba(15, 23, 42, 0.07), 0 1px 2px rgba(15, 23, 42, 0.05);" +
      "--card-blur: none;" +
      "--btn-glow: 0 4px 14px rgba(13, 148, 136, 0.24);" +
    "}" +
    "[data-pt-theme='studio'] {" +
      "--navy: #05070b;" +
      "--panel: #0d1117;" +
      "--text: #ffffff;" +
      "--muted: #8b949e;" +
      "--line: rgba(255, 255, 255, 0.12);" +
      "--teal: #00f5d4;" +
      "--amber: #ffb703;" +
      "--red: #ff595e;" +
      "--bg-grad: #000000;" +
      "--card-shadow: 0 10px 30px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.06);" +
      "--card-blur: none;" +
      "--btn-glow: 0 0 22px rgba(0, 245, 212, 0.32);" +
    "}" +

    /* =====================================================================
       2. GLOBAL LAYOUT, TYPOGRAPHY & ELEVATED GLASS CARDS
       ===================================================================== */
    "body {" +
      "background: var(--bg-grad) !important;" +
      "background-attachment: fixed !important;" +
      "color: var(--text) !important;" +
      "font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;" +
      "-webkit-font-smoothing: antialiased;" +
      "padding-bottom: 94px !important;" +
    "}" +
    ".wrap { max-width: 640px !important; padding: 12px 14px !important; }" +
    ".card {" +
      "background: var(--panel) !important;" +
      "backdrop-filter: var(--card-blur) !important;" +
      "-webkit-backdrop-filter: var(--card-blur) !important;" +
      "border: 1px solid var(--line) !important;" +
      "border-radius: 18px !important;" +
      "box-shadow: var(--card-shadow) !important;" +
      "padding: 16px !important;" +
      "transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;" +
    "}" +

    /* =====================================================================
       3. UNIFIED INPUTS, SELECTS & TACTILE BUTTONS
       ===================================================================== */
    "select, input:not([type='range']):not([type='checkbox']):not([type='radio']) {" +
      "background-color: var(--navy) !important;" +
      "color: var(--text) !important;" +
      "border: 1px solid var(--line) !important;" +
      "border-radius: 12px !important;" +
      "min-height: 44px;" +
      "font-size: 0.95rem;" +
      "transition: border-color 0.18s ease, box-shadow 0.18s ease;" +
    "}" +
    "select:focus, input:focus, textarea:focus {" +
      "outline: none !important;" +
      "border-color: var(--teal) !important;" +
      "box-shadow: 0 0 0 3px rgba(45, 212, 191, 0.22) !important;" +
    "}" +
    "button {" +
      "border-radius: 12px !important;" +
      "font-weight: 700 !important;" +
      "letter-spacing: 0.01em;" +
      "transition: transform 0.12s ease, box-shadow 0.2s ease, background-color 0.2s ease, opacity 0.2s ease !important;" +
      "cursor: pointer;" +
    "}" +
    "button:active { transform: scale(0.975) !important; }" +
    "button.main {" +
      "background: var(--teal) !important;" +
      "color: #03201c !important;" +
      "border: none !important;" +
      "box-shadow: var(--btn-glow) !important;" +
    "}" +
    "[data-pt-theme='daylight'] button.main { color: #ffffff !important; }" +
    "button.danger {" +
      "background: rgba(248, 113, 113, 0.14) !important;" +
      "border: 1px solid rgba(248, 113, 113, 0.45) !important;" +
      "color: var(--red) !important;" +
    "}" +

    /* =====================================================================
       4. CAMERA VIEWFINDER HUD & TABULAR TELEMETRY COUNTERS
       ===================================================================== */
    ".cam-box, #camBox, .video-wrap {" +
      "position: relative;" +
      "border-radius: 16px !important;" +
      "overflow: hidden;" +
      "border: 1.5px solid rgba(45, 212, 191, 0.35) !important;" +
      "box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);" +
    "}" +
    ".cam-box::after, #camBox::after {" +
      "content: '';" +
      "position: absolute;" +
      "inset: 10px;" +
      "border-radius: 10px;" +
      "pointer-events: none;" +
      "background:" +
        "linear-gradient(to right, var(--teal) 2px, transparent 2px) 0 0," +
        "linear-gradient(to bottom, var(--teal) 2px, transparent 2px) 0 0," +
        "linear-gradient(to left, var(--teal) 2px, transparent 2px) 100% 0," +
        "linear-gradient(to bottom, var(--teal) 2px, transparent 2px) 100% 0," +
        "linear-gradient(to right, var(--teal) 2px, transparent 2px) 0 100%," +
        "linear-gradient(to top, var(--teal) 2px, transparent 2px) 0 100%," +
        "linear-gradient(to left, var(--teal) 2px, transparent 2px) 100% 100%," +
        "linear-gradient(to top, var(--teal) 2px, transparent 2px) 100% 100%;" +
      "background-repeat: no-repeat;" +
      "background-size: 18px 18px;" +
      "opacity: 0.7;" +
    "}" +
    ".stat, .kpi, .metric, #reps, #angle {" +
      "font-variant-numeric: tabular-nums !important;" +
    "}" +

    /* =====================================================================
       5. FLOATING PILL BOTTOM NAVIGATION BAR
       ===================================================================== */
    ".pt-nav {" +
      "position: fixed !important;" +
      "bottom: 10px !important;" +
      "left: 50% !important;" +
      "transform: translateX(-50%) !important;" +
      "width: calc(100% - 20px) !important;" +
      "max-width: 560px !important;" +
      "background: var(--panel) !important;" +
      "backdrop-filter: blur(18px) !important;" +
      "-webkit-backdrop-filter: blur(18px) !important;" +
      "border: 1px solid var(--line) !important;" +
      "border-radius: 20px !important;" +
      "padding: 6px !important;" +
      "box-shadow: 0 14px 36px rgba(0, 0, 0, 0.5) !important;" +
      "z-index: 900 !important;" +
    "}" +
    ".pt-nav button {" +
      "border-radius: 14px !important;" +
      "padding: 6px 2px !important;" +
      "color: var(--muted) !important;" +
      "background: transparent !important;" +
      "box-shadow: none !important;" +
    "}" +
    ".pt-nav button.active {" +
      "background: rgba(45, 212, 191, 0.16) !important;" +
      "color: var(--teal) !important;" +
    "}" +
    "[data-pt-theme='daylight'] .pt-nav button.active {" +
      "background: rgba(13, 148, 136, 0.14) !important;" +
    "}" +

    /* =====================================================================
       6. 3-WAY THEME SELECTOR WIDGET IN PROFILE TAB
       ===================================================================== */
    ".pt-theme-picker { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--line); }" +
    ".pt-theme-picker-title { font-size: 0.96rem; font-weight: 800; color: var(--teal); margin: 0 0 8px; }" +
    ".pt-theme-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }" +
    ".pt-theme-opt {" +
      "background: var(--navy) !important;" +
      "border: 1.5px solid var(--line) !important;" +
      "border-radius: 14px !important;" +
      "padding: 10px 6px !important;" +
      "text-align: center;" +
      "color: var(--text) !important;" +
      "display: flex;" +
      "flex-direction: column;" +
      "align-items: center;" +
      "gap: 5px;" +
    "}" +
    ".pt-theme-opt.active {" +
      "border-color: var(--teal) !important;" +
      "background: rgba(45, 212, 191, 0.14) !important;" +
    "}" +
    ".pt-theme-swatch { width: 28px; height: 28px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.25); }" +
    ".pt-theme-opt strong { font-size: 0.78rem; line-height: 1.2; }" +
    ".pt-theme-opt span { font-size: 0.66rem; color: var(--muted); }";
  document.head.appendChild(css);

  function applyTheme(themeId) {
    var valid = ["glass", "daylight", "studio"];
    var chosen = valid.indexOf(themeId) !== -1 ? themeId : "glass";
    document.documentElement.setAttribute("data-pt-theme", chosen);
    try { localStorage.setItem(THEME_KEY, chosen); } catch (e) {}

    document.querySelectorAll(".pt-theme-opt").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-theme-choice") === chosen);
    });
  }

  // Apply saved theme immediately on load
  var savedTheme = "glass";
  try { savedTheme = localStorage.getItem(THEME_KEY) || "glass"; } catch (e) {}
  applyTheme(savedTheme);

  // Inject 3-way theme selector inside the Profile tab card
  var pickerBox = document.createElement("div");
  pickerBox.className = "pt-theme-picker";
  pickerBox.innerHTML =
    '<div class="pt-theme-picker-title">App Visual Theme</div>' +
    '<div class="pt-theme-grid">' +
      '<button type="button" class="pt-theme-opt" data-theme-choice="glass">' +
        '<div class="pt-theme-swatch" style="background:linear-gradient(135deg,#0f2744,#2dd4bf)"></div>' +
        '<strong>Clinical Glass</strong>' +
        '<span>Frosted Dark</span>' +
      '</button>' +
      '<button type="button" class="pt-theme-opt" data-theme-choice="daylight">' +
        '<div class="pt-theme-swatch" style="background:linear-gradient(135deg,#ffffff,#0d9488);border-color:#cbd5e1"></div>' +
        '<strong>Daylight Clinic</strong>' +
        '<span>Crisp Light</span>' +
      '</button>' +
      '<button type="button" class="pt-theme-opt" data-theme-choice="studio">' +
        '<div class="pt-theme-swatch" style="background:linear-gradient(135deg,#000000,#00f5d4)"></div>' +
        '<strong>Athletic Studio</strong>' +
        '<span>OLED Black</span>' +
      '</button>' +
    '</div>';

  pickerBox.querySelectorAll(".pt-theme-opt").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyTheme(btn.getAttribute("data-theme-choice"));
    });
  });

  function mountThemePicker() {
    var profCard = document.querySelector(".pt-prof-card");
    if (profCard && !profCard.contains(pickerBox)) {
      profCard.appendChild(pickerBox);
      applyTheme(localStorage.getItem(THEME_KEY) || "glass");
      return true;
    }
    return false;
  }

  if (!mountThemePicker()) {
    var obs = new MutationObserver(function () {
      if (mountThemePicker()) obs.disconnect();
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }
})();
