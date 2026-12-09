// fullscreen-workout.js - Automatic Hands-Free Full-Screen Workout HUD when Camera Starts
(function () {
  var css = document.createElement("style");
  css.textContent =
    "body.pt-fs-active{overflow:hidden!important}" +
    "body.pt-fs-active .pt-nav{display:none!important}" +
    ".pt-fs-card{position:fixed!important;inset:0!important;z-index:9000!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:#050b14!important;display:flex!important;flex-direction:column!important;justify-content:space-between!important}" +
    ".pt-fs-card .cam{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;max-height:none!important;aspect-ratio:auto!important;border:0!important;border-radius:0!important;z-index:1}" +
    ".pt-fs-card .cam video,.pt-fs-card .cam canvas{object-fit:contain!important;background:#050b14}" +
    ".pt-fs-card .hud{top:calc(12px + env(safe-area-inset-top))!important;left:12px!important;right:12px!important;z-index:5!important;align-items:center!important}" +
    ".pt-fs-card .repbox b{font-size:2.8rem!important}" +
    ".pt-fs-top-actions{position:fixed;top:calc(14px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:9010;display:none;gap:8px}" +
    "body.pt-fs-active .pt-fs-top-actions{display:flex}" +
    ".pt-fs-pill-btn{width:auto!important;min-height:38px!important;padding:0 14px!important;border-radius:99px!important;background:rgba(10,22,40,.86)!important;border:1px solid rgba(45,212,191,.5)!important;color:#e8f0fa!important;font-size:.82rem!important;backdrop-filter:blur(6px)}" +
    ".pt-fs-bottom-dock{position:relative;z-index:6;margin-top:auto;padding:12px 14px calc(14px + env(safe-area-inset-bottom));background:linear-gradient(180deg,rgba(5,11,20,0) 0%,rgba(5,11,20,.88) 28%,rgba(5,11,20,.96) 100%)}" +
    ".pt-fs-card .fb{margin-top:0!important;background:rgba(18,35,61,.92)!important;backdrop-filter:blur(6px);font-size:1.12rem!important}" +
    ".pt-fs-card .fb #angVal{font-size:1.55rem;color:var(--teal);font-weight:800}" +
    ".pt-fs-card .prog{height:12px!important;margin-top:8px!important;background:rgba(18,35,61,.9)!important}" +
    ".pt-fs-card .pt-acc-hud{margin-top:8px!important;background:rgba(18,35,61,.88)!important}" +
    ".pt-fs-card .pt-breath-pill{margin-top:8px!important;background:rgba(10,22,40,.9)!important}" +
    ".pt-fs-card details{display:none!important}" +
    ".pt-fs-stop-row{display:none;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}" +
    "body.pt-fs-active .pt-fs-stop-row{display:grid}" +
    ".pt-fs-ex-banner{display:none;font-size:.82rem;color:var(--teal);font-weight:700;margin-bottom:6px;text-align:center;text-shadow:0 1px 4px #000}" +
    "body.pt-fs-active .pt-fs-ex-banner{display:block}";
  document.head.appendChild(css);

  var cam = document.getElementById("cam");
  var camCard = cam ? cam.closest(".card") : null;
  var video = document.getElementById("video");
  var startBtn = document.getElementById("startBtn");
  var exSel = document.getElementById("exercise");
  if (!cam || !camCard || !video) return;

  // Wrap bottom live readouts inside a dock container so they float cleanly over the bottom of the full-screen video
  var dock = document.createElement("div");
  dock.className = "pt-fs-bottom-dock";

  var exBanner = document.createElement("div");
  exBanner.className = "pt-fs-ex-banner";
  dock.appendChild(exBanner);

  // Move live feedback, progress bar, breathing pill, and tilt/distance HUD into the bottom dock
  var movableSelectors = ["#feedback", ".prog", ".pt-breath-pill", ".pt-acc-hud"];
  movableSelectors.forEach(function (sel) {
    var el = camCard.querySelector(sel);
    if (el) dock.appendChild(el);
  });

  // Add Stop Camera & Flip Camera buttons inside the full-screen bottom dock
  var stopRow = document.createElement("div");
  stopRow.className = "pt-fs-stop-row";
  stopRow.innerHTML =
    '<button type="button" id="ptFsFlipBtn" style="min-height:42px;background:rgba(18,35,61,.92)">🔄 Flip Camera</button>' +
    '<button type="button" id="ptFsStopBtn" class="danger" style="min-height:42px;background:rgba(18,35,61,.92)">Stop Camera</button>';
  dock.appendChild(stopRow);
  camCard.appendChild(dock);

  // Floating top pill button to exit full-screen without stopping camera
  var topActions = document.createElement("div");
  topActions.className = "pt-fs-top-actions";
  topActions.innerHTML = '<button type="button" id="ptFsExitBtn" class="pt-fs-pill-btn">⤢ Exit Full Screen</button>';
  document.body.appendChild(topActions);

  // Also add an "Enter Full Screen" button inside normal camCard when camera is running
  var enterBtn = document.createElement("button");
  enterBtn.type = "button";
  enterBtn.id = "ptFsEnterBtn";
  enterBtn.textContent = "⛶ Full-Screen Workout View";
  enterBtn.style.cssText = "margin-top:10px;display:none;min-height:42px;border-color:var(--teal);color:var(--teal)";
  dock.insertBefore(enterBtn, stopRow);

  var userExitedManually = false;

  function updateExerciseTitle() {
    if (exSel && exSel.selectedOptions && exSel.selectedOptions[0]) {
      exBanner.textContent = exSel.selectedOptions[0].textContent;
    }
  }

  function enterFullScreen() {
    updateExerciseTitle();
    document.body.classList.add("pt-fs-active");
    camCard.classList.add("pt-fs-card");
    enterBtn.style.display = "none";

    // Request native browser fullscreen if supported (hides Android status/navigation bars)
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(function () {});
    }
  }

  function exitFullScreen(manual) {
    if (manual) userExitedManually = true;
    document.body.classList.remove("pt-fs-active");
    camCard.classList.remove("pt-fs-card");
    if (video.classList.contains("on")) {
      enterBtn.style.display = "block";
    } else {
      enterBtn.style.display = "none";
    }

    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    }
  }

  // Event listeners
  document.getElementById("ptFsExitBtn").addEventListener("click", function () {
    exitFullScreen(true);
  });

  enterBtn.addEventListener("click", function () {
    userExitedManually = false;
    enterFullScreen();
  });

  document.getElementById("ptFsStopBtn").addEventListener("click", function () {
    exitFullScreen(false);
    if (startBtn) startBtn.click();
  });

  document.getElementById("ptFsFlipBtn").addEventListener("click", function () {
    var flipBtn = document.querySelector(".pt-flip-cam-btn");
    if (flipBtn) flipBtn.click();
  });

  // Automatically enter full-screen when camera turns ON, and exit when camera turns OFF
  var vidObs = new MutationObserver(function () {
    var isOn = video.classList.contains("on");
    if (isOn) {
      // Only auto-enter full screen on Exercise tab (not during Posture scan panel interaction)
      var assessCard = document.querySelector(".pt-assess-card");
      var onPostureTab = assessCard && !assessCard.classList.contains("pt-tab-hide");
      if (!onPostureTab && !userExitedManually) {
        enterFullScreen();
      } else {
        enterBtn.style.display = "block";
      }
    } else {
      userExitedManually = false;
      exitFullScreen(false);
    }
  });
  vidObs.observe(video, { attributes: true, attributeFilter: ["class"] });

  // Handle Android hardware Back button / Escape key gracefully
  document.addEventListener("fullscreenchange", function () {
    if (!document.fullscreenElement && document.body.classList.contains("pt-fs-active")) {
      exitFullScreen(true);
    }
  });

  // Re-dock any late-mounted HUD elements (like breathing pill or accuracy HUD) into the bottom dock
  setTimeout(function () {
    movableSelectors.forEach(function (sel) {
      var el = camCard.querySelector(sel);
      if (el && el.parentNode !== dock) {
        dock.insertBefore(el, enterBtn);
      }
    });
  }, 500);
})();
