// ui.js - 5-Tab Navigation & Strict Profile Docking for Theme + Auth/Sign-Out
(function () {
  var css = document.createElement("style");
  css.textContent =
    ".pt-tab-hide{display:none!important}" +
    ".pt-nav{position:fixed;bottom:0;left:0;right:0;z-index:50;background:rgba(10,22,40,.96);backdrop-filter:blur(8px);border-top:1px solid var(--line);display:grid;grid-template-columns:repeat(5,1fr);padding:6px 4px calc(6px + env(safe-area-inset-bottom))}" +
    ".pt-nav button{min-height:48px;border:0;background:transparent;color:var(--muted);font-size:.74rem;font-weight:600;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:2px}" +
    ".pt-nav button.active{color:var(--teal)}" +
    ".pt-nav button span{font-size:1.15rem;line-height:1}" +
    ".pt-prof-card .pt-docked-auth{margin-top:14px;padding-top:12px;border-top:1px solid var(--line);background:transparent!important;border-left:0!important;border-right:0!important;border-bottom:0!important;border-radius:0!important;padding-left:0!important;padding-right:0!important}";
  document.head.appendChild(css);

  var wrap = document.querySelector(".wrap");
  if (!wrap) return;

  // Capture the 3 core cards from index.html BEFORE dynamic modules inject anything
  var setupCard = document.getElementById("category") ? document.getElementById("category").closest(".card") : null;
  var camCard = document.getElementById("cam") ? document.getElementById("cam").closest(".card") : null;
  var histCard = document.getElementById("hist") ? document.getElementById("hist").closest(".card") : null;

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

  // Physically move any auth/sign-out box and theme bar inside .pt-prof-card so they NEVER appear at top of other tabs
  function adoptProfileControls() {
    var profCard = document.querySelector(".pt-prof-card");
    if (!profCard) return;

    // 1. Move theme bar inside profCard if it exists anywhere outside
    var themeBar = document.querySelector(".pt-theme-bar");
    if (themeBar && !profCard.contains(themeBar)) {
      var menuList = profCard.querySelector(".pt-menu-list");
      if (menuList) profCard.insertBefore(themeBar, menuList);
      else profCard.appendChild(themeBar);
    }

    // 2. Find any auth/sign-in/sign-out card injected by auth.js at top of .wrap and dock it inside profCard
    Array.from(wrap.children).forEach(function (el) {
      if (el === setupCard || el === camCard || el === histCard || el === profCard) return;
      if (el.tagName === "H1" || el.classList.contains("sub")) return;
      if (el.classList.contains("pt-prog-card") || el.classList.contains("pt-streak-card") ||
          el.classList.contains("pt-assess-card") || el.classList.contains("pt-rep-card") ||
          el.classList.contains("pt-chart-card") || el.classList.contains("pt-clinic-card")) return;

      // Any other injected card/bar (like auth.js login/logout box) belongs strictly in Profile
      if (el.classList.contains("card") || el.id.toLowerCase().indexOf("auth") !== -1 || el.className.toLowerCase().indexOf("auth") !== -1) {
        el.classList.add("pt-docked-auth");
        profCard.appendChild(el);
      }
    });
  }

  function switchTab(tab) {
    currentTab = tab;
    adoptProfileControls();

    nav.querySelectorAll("button").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });

    // 1. Exercise tab
    if (setupCard) setupCard.classList.toggle("pt-tab-hide", tab !== "exercise");
    if (camCard) camCard.classList.toggle("pt-tab-hide", tab !== "exercise" && tab !== "posture");

    // 2. Program tab
    var progCard = document.querySelector(".pt-prog-card");
    var streakCard = document.querySelector(".pt-streak-card");
    if (progCard) progCard.classList.toggle("pt-tab-hide", tab !== "program");
    if (streakCard) streakCard.classList.toggle("pt-tab-hide", tab !== "program");

    // 3. Posture tab
    var assessCard = document.querySelector(".pt-assess-card");
    if (assessCard) assessCard.classList.toggle("pt-tab-hide", tab !== "posture");

    // 4. History tab
    if (histCard) histCard.classList.toggle("pt-tab-hide", tab !== "history");
    var repCard = document.querySelector(".pt-rep-card");
    var chartCard = document.querySelector(".pt-chart-card");
    var clinicCard = document.querySelector(".pt-clinic-card");
    if (repCard) repCard.classList.toggle("pt-tab-hide", tab !== "history");
    if (chartCard) chartCard.classList.toggle("pt-tab-hide", tab !== "history");
    if (clinicCard) clinicCard.classList.toggle("pt-tab-hide", tab !== "history");

    // 5. Profile tab (contains Profile details, Theme switcher, Sign In / Sign Out, Terms, About, Contact)
    var profCard = document.querySelector(".pt-prof-card");
    if (profCard) profCard.classList.toggle("pt-tab-hide", tab !== "profile");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  nav.addEventListener("click", function (e) {
    var btn = e.target.closest("button");
    if (btn) switchTab(btn.getAttribute("data-tab"));
  });

  window.PT_ui = { switchTab: switchTab };

  var obs = new MutationObserver(function () { switchTab(currentTab); });
  obs.observe(wrap, { childList: true });
  setTimeout(function () { switchTab("exercise"); }, 100);
})();
