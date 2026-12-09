// ui.js - Clinical UI/UX Polish, 4-Tab Navigation (Exercise, Program, Posture, History) & Auto-Collapse
(function () {
  var wrap = document.querySelector(".wrap");
  if (!wrap) return;

  // 1. Inject Modern Clinical UI Styles
  var style = document.createElement("style");
  style.textContent =
    "body{padding-bottom:78px;background:radial-gradient(circle at top,#112442 0%,#0a1628 65%)}" +
    ".wrap{padding:14px 14px 24px}" +
    ".card{box-shadow:0 8px 24px rgba(0,0,0,.28);backdrop-filter:blur(6px)}" +
    "button{cursor:pointer;transition:transform .12s ease,background .2s ease,border-color .2s ease}" +
    "button:active:not(:disabled){transform:scale(.98)}" +
    "button.main{box-shadow:0 4px 14px rgba(45,212,191,.28)}" +

    // Collapsible Setup Header
    ".pt-setup-bar{display:flex;justify-content:space-between;align-items:center;cursor:pointer}" +
    ".pt-setup-bar b{font-size:.98rem;color:var(--text)}" +
    ".pt-setup-bar span{font-size:.82rem;color:var(--teal);font-weight:600}" +
    ".pt-setup-body.collapsed{display:none}" +

    // Live Rep Pill inside Camera Box (readable from 3m away)
    ".pt-rep-hud{position:absolute;bottom:12px;left:12px;z-index:2;background:rgba(10,22,40,.78);border:1px solid var(--line);border-radius:12px;padding:6px 14px;display:flex;align-items:baseline;gap:6px}" +
    ".pt-rep-hud b{font-size:2rem;line-height:1;color:var(--teal)}" +
    ".pt-rep-hud small{color:var(--muted);font-size:.8rem;font-weight:600}" +

    // High-visibility Feedback Banner
    ".feedback{background:var(--panel);border:1px solid var(--line);padding:12px 14px;border-radius:12px;min-height:52px}" +
    ".feedback.ok{border-color:var(--teal);background:rgba(45,212,191,.1)}" +
    ".feedback.warn{border-color:var(--amber);background:rgba(251,191,36,.1)}" +
    ".feedback.bad{border-color:var(--red);background:rgba(248,113,113,.1)}" +

    // Bottom Navigation Bar (4 Clean Sections: Exercise | Program | Posture | History)
    ".pt-nav{position:fixed;left:0;right:0;bottom:0;z-index:900;background:rgba(10,22,40,.96);border-top:1px solid var(--line);backdrop-filter:blur(10px);display:grid;grid-template-columns:repeat(4,1fr);padding:6px 6px calc(6px + env(safe-area-inset-bottom))}" +
    ".pt-nav button{min-height:50px;background:transparent;border:0;border-radius:10px;color:var(--muted);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:.75rem;font-weight:600;padding:4px 2px}" +
    ".pt-nav button.active{color:var(--teal);background:rgba(45,212,191,.14)}" +
    ".pt-nav svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
    ".pt-tab-hide{display:none!important}";
  document.head.appendChild(style);

  // 2. Identify the Exercise Picker Card (the card containing #category)
  var catSel = document.getElementById("category");
  var pickerCard = catSel ? catSel.closest(".card") : null;
  var exSel = document.getElementById("exercise");
  var setupToggleText = null;
  var setupBody = null;

  if (pickerCard && exSel) {
    var inner = document.createElement("div");
    inner.className = "pt-setup-body";
    while (pickerCard.firstChild) {
      inner.appendChild(pickerCard.firstChild);
    }

    var header = document.createElement("div");
    header.className = "pt-setup-bar";
    var titleEl = document.createElement("b");
    titleEl.textContent = "Select Exercise";
    setupToggleText = document.createElement("span");
    setupToggleText.textContent = "Hide ▲";

    header.appendChild(titleEl);
    header.appendChild(setupToggleText);
    pickerCard.appendChild(header);
    pickerCard.appendChild(inner);
    setupBody = inner;

    function syncHeaderTitle() {
      var opt = exSel.options[exSel.selectedIndex];
      if (opt) titleEl.textContent = opt.textContent;
    }
    exSel.addEventListener("change", syncHeaderTitle);
    setTimeout(syncHeaderTitle, 150);

    header.addEventListener("click", function () {
      var isCollapsed = setupBody.classList.toggle("collapsed");
      setupToggleText.textContent = isCollapsed ? "Change ▼" : "Hide ▲";
    });
  }

  // 3. Add Distance-Readable Rep Counter HUD on the Camera Feed
  var cam = document.getElementById("cam");
  var repsEl = document.getElementById("reps");
  var targetSel = document.getElementById("target");
  if (cam && repsEl) {
    var hud = document.createElement("div");
    hud.className = "pt-rep-hud";
    hud.innerHTML = '<b id="ptHudReps">0</b><small id="ptHudGoal">/ 10 REPS</small>';
    cam.appendChild(hud);

    var hudReps = document.getElementById("ptHudReps");
    var hudGoal = document.getElementById("ptHudGoal");

    var repObs = new MutationObserver(function () {
      hudReps.textContent = repsEl.textContent;
      if (targetSel) hudGoal.textContent = "/ " + targetSel.value + " REPS";
    });
    repObs.observe(repsEl, { childList: true, characterData: true, subtree: true });
    if (targetSel) {
      targetSel.addEventListener("change", function () {
        hudGoal.textContent = "/ " + targetSel.value + " REPS";
      });
    }
  }

  // 4. Group Advanced / Clinical Tools into a Clean Collapsible Section
  var styleBtn = document.getElementById("styleBtn");
  var methodBtn = document.getElementById("methodBtn");
  var calBtn = document.getElementById("calBtn");
  var calClearBtn = document.getElementById("calClearBtn");

  if (styleBtn && methodBtn && calBtn && calClearBtn) {
    var btnGrid = styleBtn.parentNode;
    var advDetails = document.createElement("details");
    advDetails.className = "card full";
    advDetails.style.marginTop = "4px";
    advDetails.innerHTML = '<summary style="color:var(--muted);font-size:.9rem">Calibration & Camera Settings</summary><div class="btns" style="margin-top:10px"></div>';
    var advGrid = advDetails.querySelector(".btns");

    [calBtn, calClearBtn, styleBtn, methodBtn].forEach(function (b) {
      advGrid.appendChild(b);
    });
    btnGrid.appendChild(advDetails);
  }

  // Auto-collapse setup drawer when Start Camera is clicked; expand when Stop Camera is clicked
  var startBtn = document.getElementById("startBtn");
  var stopBtn = document.getElementById("stopBtn");
  if (startBtn && setupBody) {
    startBtn.addEventListener("click", function () {
      setupBody.classList.add("collapsed");
      if (setupToggleText) setupToggleText.textContent = "Change ▼";
    });
  }
  if (stopBtn && setupBody) {
    stopBtn.addEventListener("click", function () {
      setupBody.classList.remove("collapsed");
      if (setupToggleText) setupToggleText.textContent = "Hide ▲";
    });
  }

  // 5. Build 4-Section Bottom Navigation Bar (Exercise | Program | Posture | History)
  var nav = document.createElement("nav");
  nav.className = "pt-nav";
  nav.innerHTML =
    '<button data-tab="workout" class="active">' +
      '<svg viewBox="0 0 24 24"><path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M6 8H5a4 4 0 0 0 0 8h1"/><line x1="6" y1="12" x2="18" y2="12"/></svg>' +
      '<span>Exercise</span>' +
    '</button>' +
    '<button data-tab="program">' +
      '<svg viewBox="0 0 24 24"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>' +
      '<span>Program</span>' +
    '</button>' +
    '<button data-tab="posture">' +
      '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2"/><path d="M12 9v6"/><path d="M8 11h8"/><path d="M10 21l2-6 2 6"/></svg>' +
      '<span>Posture</span>' +
    '</button>' +
    '<button data-tab="history">' +
      '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>' +
      '<span>History</span>' +
    '</button>';
  document.body.appendChild(nav);

  var currentTab = "workout";

  function switchTab(tab) {
    currentTab = tab;
    nav.querySelectorAll("button").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });

    var progCard = document.querySelector(".pt-prog-card");
    var dashCard = document.querySelector(".dash");
    var assessCard = document.querySelector(".pt-assess-card");
    var histUl = document.getElementById("hist");
    var histCard = histUl ? histUl.closest(".card") : null;
    var recBtn = document.getElementById("recBtn");
    var recCard = recBtn ? recBtn.closest(".card") : null;
    var techSum = document.querySelector("details summary");
    var techCard = techSum ? techSum.closest(".card") : null;
    var cloudPanel = document.querySelector(".pt-panel");
    var repBox = document.querySelector(".pt-rep-box");
    var commsCard = document.querySelector(".pt-comms-card");

    // Camera stays visible on Exercise and Posture tabs
    var showCam = (tab === "workout" || tab === "posture");
    if (cam) cam.classList.toggle("pt-tab-hide", !showCam);
    var fb = document.getElementById("feedback");
    if (fb) fb.classList.toggle("pt-tab-hide", !showCam);
    var msg = document.getElementById("msg");
    if (msg) msg.classList.toggle("pt-tab-hide", !showCam);
    if (startBtn && startBtn.parentNode) startBtn.parentNode.classList.toggle("pt-tab-hide", !showCam);

    // Tab-specific cards
    if (pickerCard) pickerCard.classList.toggle("pt-tab-hide", tab !== "workout");
    if (dashCard) dashCard.classList.toggle("pt-tab-hide", tab !== "workout");
    if (progCard) progCard.classList.toggle("pt-tab-hide", tab !== "program");
    if (assessCard) assessCard.classList.toggle("pt-tab-hide", tab !== "posture");

    // History & Reports tab
    if (histCard) histCard.classList.toggle("pt-tab-hide", tab !== "history");
    if (recCard) recCard.classList.toggle("pt-tab-hide", tab !== "history");
    if (techCard) techCard.classList.toggle("pt-tab-hide", tab !== "history");
    if (cloudPanel) cloudPanel.classList.toggle("pt-tab-hide", tab !== "history");
    if (repBox) repBox.classList.toggle("pt-tab-hide", tab !== "history");
    if (commsCard) commsCard.classList.toggle("pt-tab-hide", tab !== "history");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  nav.addEventListener("click", function (e) {
    var btn = e.target.closest("button");
    if (btn) switchTab(btn.getAttribute("data-tab"));
  });

  // When a patient clicks "Load Exercise" inside the Program tab, auto-jump to the Exercise camera tab
  document.addEventListener("click", function (e) {
    if (e.target && e.target.matches(".pt-prog-card button[data-step]")) {
      switchTab("workout");
    }
  });

  // Watch for dynamically injected Firebase cards (Program, Report, Comms) so they stay in their assigned tab
  var domObs = new MutationObserver(function () {
    switchTab(currentTab);
  });
  domObs.observe(wrap, { childList: true });

  // Initialize on Exercise tab
  setTimeout(function () { switchTab("workout"); }, 250);
})();
var streakCard = document.querySelector(".pt-streak-card");
if (streakCard) streakCard.classList.toggle("pt-tab-hide", tab !== "program");
var clinicCard = document.querySelector(".pt-clinic-card");
if (clinicCard) clinicCard.classList.toggle("pt-tab-hide", tab !== "history");
var chartCard = document.querySelector(".pt-chart-card");
if (chartCard) chartCard.classList.toggle("pt-tab-hide", tab !== "history");
<button type="button" data-tab="profile"><span>👤</span>Profile</button>
