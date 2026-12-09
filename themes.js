// themes.js - Live Clinical Theme Switcher for AI PhysioTrack
(function () {
  var THEMES = {
    midnight: {
      label: "Midnight Teal",
      swatch: "#2dd4bf",
      bgGrad: "radial-gradient(circle at top,#112442 0%,#0a1628 65%)",
      vars: {
        "--navy": "#0a1628",
        "--panel": "#12233d",
        "--line": "#1f3657",
        "--teal": "#2dd4bf",
        "--amber": "#fbbf24",
        "--text": "#e8f0fa",
        "--muted": "#93a7c1",
        "--red": "#f87171"
      }
    },
    daylight: {
      label: "Clinical Daylight",
      swatch: "#0d9488",
      bgGrad: "linear-gradient(180deg,#eef4fa 0%,#f8fafc 100%)",
      vars: {
        "--navy": "#f1f5f9",
        "--panel": "#ffffff",
        "--line": "#cbd5e1",
        "--teal": "#0d9488",
        "--amber": "#d97706",
        "--text": "#0f172a",
        "--muted": "#475569",
        "--red": "#dc2626"
      }
    },
    sage: {
      label: "Calm Sage",
      swatch: "#34d399",
      bgGrad: "radial-gradient(circle at top,#1b312c 0%,#0f1a18 65%)",
      vars: {
        "--navy": "#0f1a18",
        "--panel": "#182926",
        "--line": "#27403b",
        "--teal": "#34d399",
        "--amber": "#fbbf24",
        "--text": "#ecfdf5",
        "--muted": "#94b8ad",
        "--red": "#f87171"
      }
    },
    cobalt: {
      label: "Cobalt Pro",
      swatch: "#38bdf8",
      bgGrad: "radial-gradient(circle at top,#162447 0%,#090d16 65%)",
      vars: {
        "--navy": "#090d16",
        "--panel": "#131b2e",
        "--line": "#233152",
        "--teal": "#38bdf8",
        "--amber": "#f59e0b",
        "--text": "#f1f5f9",
        "--muted": "#94a3b8",
        "--red": "#fb7185"
      }
    }
  };

  var STORAGE_KEY = "physiotrack:theme";

  var css = document.createElement("style");
  css.textContent =
    ".pt-theme-bar{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}" +
    ".pt-theme-chip{min-height:32px;padding:4px 10px;border-radius:99px;font-size:.78rem;display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:var(--panel);color:var(--text)}" +
    ".pt-theme-chip.active{border-color:var(--teal);box-shadow:0 0 0 1px var(--teal);font-weight:700}" +
    ".pt-theme-dot{width:10px;height:10px;border-radius:50%;display:inline-block}";
  document.head.appendChild(css);

  function applyTheme(key) {
    var t = THEMES[key] || THEMES.midnight;
    var root = document.documentElement;
    Object.keys(t.vars).forEach(function (prop) {
      root.style.setProperty(prop, t.vars[prop]);
    });
    document.body.style.background = t.bgGrad;

    // Update browser status bar / PWA theme-color
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", t.vars["--navy"]);

    // Update bottom nav glass background if ui.js is loaded
    var nav = document.querySelector(".pt-nav");
    if (nav) {
      nav.style.background = key === "daylight" ? "rgba(255,255,255,0.96)" : "rgba(10,22,40,0.96)";
    }

    try { localStorage.setItem(STORAGE_KEY, key); } catch (e) {}

    document.querySelectorAll(".pt-theme-chip").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-theme") === key);
    });
  }

  // Render live demo theme selector pills under the subtitle
  var sub = document.querySelector(".sub");
  if (sub && sub.parentNode) {
    var bar = document.createElement("div");
    bar.className = "pt-theme-bar";
    Object.keys(THEMES).forEach(function (k) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pt-theme-chip";
      btn.setAttribute("data-theme", k);
      btn.innerHTML = '<span class="pt-theme-dot" style="background:' + THEMES[k].swatch + '"></span>' + THEMES[k].label;
      btn.addEventListener("click", function () { applyTheme(k); });
      bar.appendChild(btn);
    });
    sub.parentNode.insertBefore(bar, sub.nextSibling);
  }

  var saved = "midnight";
  try { saved = localStorage.getItem(STORAGE_KEY) || "midnight"; } catch (e) {}
  applyTheme(saved);
})();
