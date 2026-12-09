// patient-care.js - Patient Sensations Guide, Gentle Flare-Up Regression, Breathing Cue, Recovery Chart & Guided Routine
(function () {
  var css = document.createElement("style");
  css.textContent =
    ".pt-sense-box{margin-top:10px;padding:10px 12px;border-radius:10px;background:var(--navy);border:1px solid var(--line);font-size:.84rem;line-height:1.45}" +
    ".pt-sense-ok{color:var(--teal);font-weight:600}" +
    ".pt-sense-stop{color:var(--amber);font-weight:600;margin-top:4px}" +
    ".pt-gentle-bar{margin-top:10px;display:flex;gap:8px;align-items:center}" +
    ".pt-gentle-btn{flex:1;min-height:42px;font-size:.88rem;border-color:var(--amber);color:var(--amber);background:rgba(251,191,36,.08)}" +
    ".pt-gentle-btn.active{background:var(--amber);color:var(--navy);font-weight:700}" +
    ".pt-breath-pill{margin-top:8px;padding:8px 12px;border-radius:99px;background:rgba(45,212,191,.1);border:1px solid rgba(45,212,191,.35);text-align:center;font-size:.88rem;color:var(--teal);font-weight:600;display:none}" +
    ".pt-breath-pill.on{display:block}" +
    ".pt-chart-card{margin-top:16px}" +
    ".pt-chart-legend{display:flex;gap:14px;font-size:.8rem;color:var(--muted);margin:6px 0 8px}" +
    ".pt-chart-legend span b{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px}" +
    ".pt-routine-banner{background:linear-gradient(135deg,rgba(45,212,191,.16),rgba(18,35,61,.95));border:1px solid var(--teal);border-radius:12px;padding:12px;margin-bottom:12px}";
  document.head.appendChild(css);

  // =========================================================================
  // 1. "WHAT IT SHOULD FEEL LIKE vs. WARNING SIGNS" + GENTLE REGRESSION MODE
  // =========================================================================
  var tipEl = document.getElementById("tip");
  var catSel = document.getElementById("category");
  var exSel = document.getElementById("exercise");
  var targetSel = document.getElementById("target");
  var sideSel = document.getElementById("side");

  var senseBox = document.createElement("div");
  senseBox.className = "pt-sense-box";

  var gentleBar = document.createElement("div");
  gentleBar.className = "pt-gentle-bar";
  gentleBar.innerHTML =
    '<button type="button" id="ptGentleBtn" class="pt-gentle-btn">Too Painful Today? (Switch to Gentle Mode)</button>';

  if (tipEl && tipEl.parentNode) {
    tipEl.parentNode.insertBefore(senseBox, tipEl.nextSibling);
    senseBox.parentNode.insertBefore(gentleBar, senseBox.nextSibling);
  }

  var gentleActive = false;

  function updateSensationsGuide() {
    var cat = catSel ? catSel.value : "";
    var normalText = "Mild muscle warmth or gentle stretch in the working area.";
    var stopText = "Sharp joint pinching, sudden catching, numbness, or tingling.";

    if (cat.indexOf("Shoulder") !== -1) {
      normalText = "Smooth muscle effort in the front/side of the shoulder without shrugging your ear.";
      stopText = "Sharp pinching at the top/front of the shoulder joint or radiating arm pain.";
    } else if (cat.indexOf("Knee") !== -1 || cat.indexOf("Squats") !== -1) {
      normalText = "Steady thigh (quadriceps) and glute engagement with kneecap tracking over toes.";
      stopText = "Sharp pain directly under/behind the kneecap or knee joint buckling.";
    } else if (cat.indexOf("Trunk") !== -1 || cat.indexOf("Hip") !== -1) {
      normalText = "Controlled core and hip activation while keeping breathing steady.";
      stopText = "Sharp lower-back spasm or pain shooting down the leg.";
    }

    senseBox.innerHTML =
      '<div class="pt-sense-ok">&#10003; Normal sensation: ' + normalText + '</div>' +
      '<div class="pt-sense-stop">&#9888; Stop if you feel: ' + stopText + '</div>';
  }

  function toggleGentleMode() {
    var btn = document.getElementById("ptGentleBtn");
    var exOpt = exSel && exSel.options[exSel.selectedIndex];
    var exName = exOpt ? exOpt.textContent : "";
    var side = (sideSel && sideSel.value === "0") ? 0 : 1;
    var method = (localStorage.getItem("physiotrack:method") === "2d") ? "2d" : "3d";
    var calKey = "physiotrack:cal:" + exName + ":" + side + ":" + method;

    gentleActive = !gentleActive;
    if (gentleActive) {
      if (btn) {
        btn.classList.add("active");
        btn.textContent = "Gentle Mode ON (50% Reps & Easier Range) — Tap to Restore";
      }
      if (targetSel) {
        targetSel.value = "5";
        targetSel.dispatchEvent(new Event("change"));
      }
      // Reduce required movement excursion by ~25% using temporary calibration override
      var rangeTxt = document.getElementById("rangeNow") ? document.getElementById("rangeNow").textContent : "";
      var nums = rangeTxt.match(/\d+/g);
      if (nums && nums.length >= 2) {
        var sDeg = parseInt(nums[0], 10);
        var eDeg = parseInt(nums[1], 10);
        var easierEnd = Math.round(sDeg + (eDeg - sDeg) * 0.72);
        try {
          localStorage.setItem(calKey, JSON.stringify({ start: sDeg, end: easierEnd, gentle: true }));
        } catch (e) {}
      }
      var msg = document.getElementById("msg");
      if (msg) {
        msg.textContent = "Gentle flare-up mode active: target lowered to 5 easy reps and a smaller pain-free range.";
        msg.className = "ok";
      }
      if (window.PT_voice && window.PT_voice.speak) {
        window.PT_voice.speak("Gentle mode activated. Move only within a comfortable, pain-free range.", true);
      }
    } else {
      if (btn) {
        btn.classList.remove("active");
        btn.textContent = "Too Painful Today? (Switch to Gentle Mode)";
      }
      try {
        var raw = localStorage.getItem(calKey);
        if (raw && JSON.parse(raw).gentle) localStorage.removeItem(calKey);
      } catch (e) {}
      if (targetSel) {
        targetSel.value = "10";
        targetSel.dispatchEvent(new Event("change"));
      }
    }
  }

  var gentleBtn = document.getElementById("ptGentleBtn");
  if (gentleBtn) gentleBtn.addEventListener("click", toggleGentleMode);
  if (catSel) catSel.addEventListener("change", updateSensationsGuide);
  if (exSel) exSel.addEventListener("change", function () {
    gentleActive = false;
    if (gentleBtn) {
      gentleBtn.classList.remove("active");
      gentleBtn.textContent = "Too Painful Today? (Switch to Gentle Mode)";
    }
    updateSensationsGuide();
  });
  updateSensationsGuide();

  // =========================================================================
  // 2. CALM BREATHING PACER DURING ACTIVE EXERCISE
  // =========================================================================
  var fbEl = document.getElementById("feedback");
  var breathPill = document.createElement("div");
  breathPill.className = "pt-breath-pill";
  breathPill.textContent = "Breathing Guide: Exhale slowly as you move...";
  if (fbEl && fbEl.parentNode) {
    fbEl.parentNode.insertBefore(breathPill, fbEl.nextSibling);
  }

  var breathPhase = 0;
  setInterval(function () {
    var phaseEl = document.getElementById("phase");
    var pTxt = phaseEl ? phaseEl.textContent : "";
    var isWorking = pTxt.indexOf("Ready:") !== -1 || pTxt.indexOf("Good:") !== -1;
    breathPill.classList.toggle("on", isWorking);
    if (!isWorking) return;

    breathPhase = (breathPhase + 1) % 2;
    breathPill.textContent = breathPhase === 0
      ? "Breathing Pace: Exhale steadily during effort (4s)"
      : "Breathing Pace: Inhale smoothly as you return (4s)";
  }, 4000);

  // =========================================================================
  // 3. VISUAL RECOVERY JOURNEY CHART (ROM UP & PAIN DOWN) IN HISTORY TAB
  // =========================================================================
  var chartCard = null;

  function renderRecoveryChart() {
    var list = [];
    try { list = JSON.parse(localStorage.getItem("physiotrack:sessions") || "[]"); } catch (e) {}
    var valid = list.filter(function (s) { return typeof s.peakAngle === "number" || typeof s.avgAngle === "number"; }).slice(-8);

    if (!chartCard) {
      chartCard = document.createElement("div");
      chartCard.className = "card pt-chart-card";
      var histUl = document.getElementById("hist");
      var histCard = histUl ? histUl.closest(".card") : null;
      if (histCard && histCard.parentNode) histCard.parentNode.insertBefore(chartCard, histCard);
    }

    if (valid.length < 2) {
      chartCard.innerHTML =
        '<h2>Your Recovery Progress Curve</h2>' +
        '<p class="small">Complete at least 2 saved sessions to see your Range of Motion and Pain trend chart.</p>';
      return;
    }

    var w = 320, h = 130, pad = 20;
    var angles = valid.map(function (s) { return s.peakAngle || s.avgAngle || 0; });
    var pains = valid.map(function (s) { return typeof s.postPain === "number" ? s.postPain : 0; });

    var maxAng = Math.max(180, Math.max.apply(null, angles));
    var minAng = Math.min(0, Math.min.apply(null, angles));

    function xPos(idx) {
      return pad + (idx / (valid.length - 1)) * (w - pad * 2);
    }
    function yAng(deg) {
      var norm = (deg - minAng) / Math.max(1, maxAng - minAng);
      return (h - pad) - norm * (h - pad * 2);
    }
    function yPain(p) {
      return (h - pad) - (p / 10) * (h - pad * 2);
    }

    var angPts = angles.map(function (a, i) { return xPos(i).toFixed(1) + "," + yAng(a).toFixed(1); }).join(" ");
    var painPts = pains.map(function (p, i) { return xPos(i).toFixed(1) + "," + yPain(p).toFixed(1); }).join(" ");

    var dotsHtml = valid.map(function (s, i) {
      return '<circle cx="' + xPos(i).toFixed(1) + '" cy="' + yAng(angles[i]).toFixed(1) + '" r="4" fill="#2dd4bf" />' +
             '<circle cx="' + xPos(i).toFixed(1) + '" cy="' + yPain(pains[i]).toFixed(1) + '" r="3.5" fill="#f87171" />';
    }).join("");

    var firstAng = angles[0], lastAng = angles[angles.length - 1];
    var deltaAng = lastAng - firstAng;

    chartCard.innerHTML =
      '<h2>Your Recovery Progress Curve</h2>' +
      '<div class="pt-chart-legend">' +
        '<span><b style="background:#2dd4bf"></b>Peak Range (' + lastAng + '°)</span>' +
        '<span><b style="background:#f87171"></b>Pain Score (' + pains[pains.length - 1] + '/10)</span>' +
      '</div>' +
      '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;height:auto;background:var(--navy);border-radius:10px;border:1px solid var(--line)">' +
        '<polyline fill="none" stroke="#2dd4bf" stroke-width="2.5" points="' + angPts + '" />' +
        '<polyline fill="none" stroke="#f87171" stroke-width="2" stroke-dasharray="4,3" points="' + painPts + '" />' +
        dotsHtml +
      '</svg>' +
      '<p class="small" style="margin-top:6px">Range change across last ' + valid.length + ' sessions: <b style="color:var(--teal)">' + (deltaAng >= 0 ? "+" : "") + deltaAng + '°</b></p>';
  }

  window.addEventListener("physiotrack:saved", renderRecoveryChart);
  setTimeout(renderRecoveryChart, 400);

  // =========================================================================
  // 4. 1-TAP GUIDED ROUTINE RUNNER IN PROGRAM TAB
  // =========================================================================
  var routineIndex = -1;

  function injectGuidedRoutineBanner() {
    var progCard = document.querySelector(".pt-prog-card");
    if (!progCard || progCard.querySelector(".pt-routine-banner")) return;

    var stepBtns = progCard.querySelectorAll("button[data-step]");
    if (!stepBtns.length) return;

    var banner = document.createElement("div");
    banner.className = "pt-routine-banner";
    banner.innerHTML =
      '<div style="font-weight:700;font-size:1rem;color:var(--teal)">Guided Daily Routine (' + stepBtns.length + ' Exercises)</div>' +
      '<p class="small" style="margin:4px 0 10px">Automatically steps through your prescribed exercises one by one after each saved set.</p>' +
      '<button type="button" id="ptStartRoutineBtn" class="main full">Start 1-Tap Guided Routine</button>';

    progCard.insertBefore(banner, progCard.firstChild);

    document.getElementById("ptStartRoutineBtn").addEventListener("click", function () {
      routineIndex = 0;
      var btns = progCard.querySelectorAll("button[data-step]");
      if (btns[0]) {
        btns[0].click();
        if (window.PT_voice && window.PT_voice.speak) {
          window.PT_voice.speak("Starting your guided routine. Exercise 1 loaded. Tap Start Camera when ready.", true);
        }
      }
    });
  }

  // Advance to next prescribed exercise automatically whenever a set is saved during Guided Routine
  window.addEventListener("physiotrack:saved", function () {
    if (routineIndex < 0) return;
    var progCard = document.querySelector(".pt-prog-card");
    if (!progCard) return;
    var btns = progCard.querySelectorAll("button[data-step]");
    routineIndex++;
    if (routineIndex < btns.length) {
      setTimeout(function () {
        btns[routineIndex].click();
        if (window.PT_voice && window.PT_voice.speak) {
          window.PT_voice.speak("Great job! Next exercise loaded: Exercise " + (routineIndex + 1) + " of " + btns.length + ".", true);
        }
      }, 1500);
    } else {
      routineIndex = -1;
      if (window.PT_voice && window.PT_voice.speak) {
        window.PT_voice.speak("Congratulations! You have completed your entire daily physiotherapy routine.", true);
      }
    }
  });

  var domObs = new MutationObserver(injectGuidedRoutineBanner);
  domObs.observe(document.body, { childList: true, subtree: true });
})();
