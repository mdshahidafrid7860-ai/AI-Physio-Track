// fullscreen-workout.js - In-Flow Full-Screen Workout HUD (Prevents Android Video Layer Blank)
(function () {
  var css = document.createElement("style");
  css.textContent =
    "body.pt-fs-active .wrap{max-width:100%!important;padding:0!important;margin:0!important}" +
    "body.pt-fs-active .wrap > h1,body.pt-fs-active .wrap > .sub,body.pt-fs-active .pt-nav,body.pt-fs-active .disclaimer-bar{display:none!important}" +
    "body.pt-fs-active .wrap > .card:not(.pt-fs-card){display:none!important}" +
    ".pt-fs-card{margin:0!important;padding:0!important;border:0!important;border-radius:0!important;min-height:100vh!important;min-height:100dvh!important;background:#050b14!important;position:relative!important}" +
    ".pt-fs-card .cam{width:100%!important;height:100vh!important;height:100dvh!important;max-height:none!important;aspect-ratio:auto!important;border:0!important;border-radius:0!important;background:#050b14!important}" +
    ".pt-fs-card .cam video,.pt-fs-card .cam canvas{width:100%!important;height:100%!important;object-fit:cover!important}" +
    ".pt-fs-card .cam video.on{opacity:1!important}" +
    ".pt-fs-card .hud{top:calc(12px + env(safe-area-inset-top))!important;left:12px!important;right:12px!important;z-index:10!important;align-items:center!important}" +
    ".pt-fs-card .repbox b{font-size:2.6rem!important}" +
    ".pt-fs-top-actions{position:fixed;top:calc(14px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:9020;display:none;gap:8px}" +
    "body.pt-fs-active .pt-fs-top-actions{display:flex}" +
    ".pt-fs-pill-btn{width:auto!important;min-height:38px!important;padding:0 14px!important;border-radius:99px!important;background:rgba(10,22,40,.88)!important;border:1px solid rgba(45,212,191,.55)!important;color:#e8f0fa!important;font-size:.82rem!important}" +
    ".pt-fs-bottom-dock{position:relative;z-index:6}" +
    "body.pt-fs-active .pt-fs-bottom-dock{position:fixed!important;left:0!important;right:0!important;bottom:0!important;z-index:9015!important;padding:14px 14px calc(14px + env(safe-area-inset-bottom))!important;background:linear-gradient(180deg,rgba(5,11,20,0) 0%,rgba(5,11,20,.86) 25%,rgba(5,11,20,.96) 100%)!important}" +
    ".pt-fs-card .fb{margin-top:0!important;background:rgba(18,35,61,.92)!important;font-size:1.08rem!important}" +
    ".pt-fs-card .fb #angVal{font-size:1.55rem;color:var(--teal);font-weight:800}" +
    ".pt-fs-card .prog{height:12px!important;margin-top:8px!important;background:rgba(18,35,61,.9)!important}" +
    ".pt-fs-card .pt-acc-hud{margin-top:8px!important;background:rgba(18,35,61,.88)!important}" +
    ".pt-fs-card .pt-breath-pill{margin-top:8px!important;background:rgba(10,22,40,.92)!important}" +
    ".pt-fs-card details{display:none!important}" +
    ".pt-fs-stop-row{display:none;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}" +
    "body.pt-fs-active .pt-fs-stop-row{display:grid}" +
    ".pt-fs-ex-banner{display:none;font-size:.84rem;color:var(--teal);font-weight:700;margin-bottom:6px;text-align:center;text-shadow:0 1px 4px #000}" +
    "body.pt-fs-active .pt-fs-ex-banner{display:block}";
  document.head.appendChild(css);

  var cam = document.getElementById("cam");
  var camCard = cam ? cam.closest(".card") : null;
  var video = document.getElementById("video");
  var startBtn = document.getElementById("startBtn");
  var exSel = document.getElementById("exercise");
  if (!cam || !camCard || !video) return;

  var dock = document.createElement("div");
  dock.className = "pt-fs-bottom-dock";

  var exBanner = document.createElement("div");
  exBanner.className = "pt-fs-ex-banner";
  dock.appendChild(exBanner);

  var movableSelectors = ["#feedback", ".prog", ".pt-breath-pill", ".pt-acc-hud"];
  movableSelectors.forEach(function (sel) {
    var el = camCard.querySelector(sel);
    if (el) dock.appendChild(el);
  });

  var stopRow = document.createElement("div");
  stopRow.className = "pt-fs-stop-row";
  stopRow.innerHTML =
    '<button type="button" id="ptFsFlipBtn" style="min-height:42px;background:rgba(18,35,61,.92)">🔄 Flip Camera</button>' +
    '<button type="button" id="ptFsStopBtn" class="danger" style="min-height:42px;background:rgba(18,35,61,.92)">Stop Camera</button>';
  dock.appendChild(stopRow);
  camCard.appendChild(dock);

  var topActions = document.createElement("div");
  topActions.className = "pt-fs-top-actions";
  topActions.innerHTML = '<button type="button" id="ptFsExitBtn" class="pt-fs-pill-btn">⤢ Exit Full Screen</button>';
  document.body.appendChild(topActions);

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
    window.scrollTo(0, 0);
  }

  function exitFullScreen(manual) {
    if (manual) userExitedManually = true;
    document.body.classList.remove("pt-fs-active");
    camCard.classList.remove("pt-fs-card");
    enterBtn.style.display = video.classList.contains("on") ? "block" : "none";
  }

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

  var vidObs = new MutationObserver(function () {
    var isOn = video.classList.contains("on");
    if (isOn) {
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

  setTimeout(function () {
    movableSelectors.forEach(function (sel) {
      var el = camCard.querySelector(sel);
      if (el && el.parentNode !== dock) {
        dock.insertBefore(el, enterBtn);
      }
    });
  }, 500);
})();
