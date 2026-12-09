// ui.js - 5-Tab Mobile Navigation & Clean Clinical Layout for AI PhysioTrack
(function () {
  var css = document.createElement("style");
  css.textContent =
    ".pt-tab-hide{display:none!important}" +
    ".pt-nav{position:fixed;bottom:0;left:0;right:0;z-index:50;background:rgba(10,22,40,.96);backdrop-filter:blur(8px);border-top:1px solid var(--line);display:grid;grid-template-columns:repeat(5,1fr);padding:6px 4px calc(6px + env(safe-area-inset-bottom))}" +
    ".pt-nav button{min-height:48px;border:0;background:transparent;color:var(--muted);font-size:.74rem;font-weight:600;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:2px}" +
    ".pt-nav button.active{color:var(--teal)}" +
    ".pt-nav button span{font-size:1.15rem;line-height:1}";
  document.head.appendChild(css);

  var wrap = document.querySelector(".wrap");
  if (!wrap) return;

  var topCards = Array.from(wrap.querySelectorAll(":scope > .card"));
  var setupCard = topCards[0] || null;
  var camCard = topCards[1] || null;
  var histCard = topCards[2] || null;

  var nav = document.createElement("nav");
  nav.className = "pt-nav";
  nav.innerHTML =
    '<button type="button" data-tab="exercise" class="active"><span>🏋️</span>Exercise</button>' +
    '<button type="button" data-tab="program"><span>📋</span>Program</button>' +
    '<button type="button" data-tab="posture"><span>🧍</span>Posture</button>' +
    '<button type="button" data-tab="history"><span>📊</span>History</button>' +
    '<button type="button" data-tab="profile"><span>👤</span>Profile</button>';
  document.body.appendChild(nav);

  var currentTab = "exercise";

  function switchTab(tab) {
    currentTab = tab;
    nav.querySelectorAll("button").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });

    // Exercise tab
    if (setupCard) setupCard.classList.toggle("pt-tab-hide", tab !== "exercise");
    if (camCard) camCard.classList.toggle("pt-tab-hide", tab !== "exercise" && tab !== "posture");

    // Program tab
    var progCard = document.querySelector(".pt-prog-card");
    var streakCard = document.querySelector(".pt-streak-card");
    if (progCard) progCard.classList.toggle("pt-tab-hide", tab !== "program");
    if (streakCard) streakCard.classList.toggle("pt-tab-hide", tab !== "program");

    // Posture tab
    var assessCard = document.querySelector(".pt-assess-card");
    if (assessCard) assessCard.classList.toggle("pt-tab-hide", tab !== "posture");

    // History tab
    if (histCard) histCard.classList.toggle("pt-tab-hide", tab !== "history");
    var repCard = document.querySelector(".pt-rep-card");
    var chartCard = document.querySelector(".pt-chart-card");
    var clinicCard = document.querySelector(".pt-clinic-card");
    if (repCard) repCard.classList.toggle("pt-tab-hide", tab !== "history");
    if (chartCard) chartCard.classList.toggle("pt-tab-hide", tab !== "history");
    if (clinicCard) clinicCard.classList.toggle("pt-tab-hide", tab !== "history");

    // Profile tab (Profile card + Theme Switcher + Sign In / Sign Out box)
    var profCard = document.querySelector(".pt-prof-card");
    var themeBar = document.querySelector(".pt-theme-bar");
    var authCard = document.querySelector(".pt-auth-card, #authCard, .auth-card");
    if (profCard) profCard.classList.toggle("pt-tab-hide", tab !== "profile");
    if (themeBar) themeBar.classList.toggle("pt-tab-hide", tab !== "profile");
    if (authCard) authCard.classList.toggle("pt-tab-hide", tab !== "profile");

    // Also hide any standalone sign-out bar injected by auth.js unless inside Profile tab
    wrap.querySelectorAll(":scope > .card").forEach(function (c) {
      if (c === setupCard || c === camCard || c === histCard) return;
      if (c.classList.contains("pt-prog-card") || c.classList.contains("pt-streak-card") ||
          c.classList.contains("pt-assess-card") || c.classList.contains("pt-rep-card") ||
          c.classList.contains("pt-chart-card") || c.classList.contains("pt-clinic-card") ||
          c.classList.contains("pt-prof-card")) return;
      // Any remaining top-level card (such as auth.js sign-in / sign-out bar) goes to Profile
      c.classList.toggle("pt-tab-hide", tab !== "profile");
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  nav.addEventListener("click", function (e) {
    var btn = e.target.closest("button");
    if (btn) switchTab(btn.getAttribute("data-tab"));
  });

  window.PT_ui = { switchTab: switchTab };

  var obs = new MutationObserver(function () { switchTab(currentTab); });
  obs.observe(wrap, { childList: true });
  setTimeout(function () { switchTab("exercise"); }, 150);
})();
