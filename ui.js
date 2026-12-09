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
    // Camera card stays visible on Exercise AND Posture tabs (since Posture scan uses the camera)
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

    // Profile tab (Profile details + Sign In / Sign Out card)
    var profCard = document.querySelector(".pt-prof-card");
    var authCard = document.querySelector(".pt-auth-card");
    if (profCard) profCard.classList.toggle("pt-tab-hide", tab !== "profile");
    if (authCard) authCard.classList.toggle("pt-tab-hide", tab !== "profile");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  nav.addEventListener("click", function (e) {
    var btn = e.target.closest("button");
    if (btn) switchTab(btn.getAttribute("data-tab"));
  });

  // Expose helper so other modules (like "Load Exercise" in Program tab) can jump to Exercise tab
  window.PT_ui = { switchTab: switchTab };

  // Re-apply active tab visibility as async Firebase modules inject cards
  var obs = new MutationObserver(function () { switchTab(currentTab); });
  obs.observe(wrap, { childList: true });
  setTimeout(function () { switchTab("exercise"); }, 150);
})();
