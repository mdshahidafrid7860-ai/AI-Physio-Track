// regional-exercise-workflow.js - Guided Pacing, Removable Trial Pills, Best/Avg & Rich Report Payload
(function () {
  var HISTORY_KEY = "physiotrack:sessions";
  var BASELINE_KEY = "physiotrack:regional_baselines";

  var css = document.createElement("style");
  css.textContent =
    ".pt-rew-wrap{margin-top:10px;padding-top:10px;border-top:1px solid var(--line)}" +
    ".pt-rew-pace{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;background:var(--navy);border:1px solid var(--line);border-radius:10px;padding:8px 10px}" +
    ".pt-rew-phase{font-size:.82rem;font-weight:700;color:var(--teal);min-width:120px}" +
    ".pt-rew-pills{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}" +
    ".pt-rew-pill{display:inline-flex;align-items:center;gap:6px;font-size:.74rem;padding:4px 9px;border-radius:999px;background:var(--navy);border:1px solid var(--line);color:var(--text);cursor:pointer}" +
    ".pt-rew-pill:hover{border-color:var(--amber)}" +
    ".pt-rew-pill span{color:var(--muted);font-weight:700}" +
    ".pt-rew-stats{display:flex;gap:12px;flex-wrap:wrap;margin-top:8px;font-size:.78rem;color:var(--muted)}" +
    ".pt-rew-stats b{color:var(--teal);font-variant-numeric:tabular-nums}" +
    ".pt-rew-btn{min-height:34px;padding:0 10px;font-size:.76rem;border-radius:8px;border:1px solid var(--line);background:var(--panel);color:var(--text);cursor:pointer}" +
    ".pt-rew-btn.active{background:var(--teal);color:#041318;border-color:var(--teal);font-weight:700}";
  document.head.appendChild(css);

  var box = document.createElement("div");
  box.className = "pt-rew-wrap";
  box.innerHTML =
    '<div class="pt-rew-pace">' +
      '<span class="pt-rew-phase" id="ptRewPhase">Pacer: Off</span>' +
      '<div style="display:flex;gap:6px;align-items:center">' +
        '<button type="button" class="pt-rew-btn" id="ptRewPaceBtn">Start 3-1-3 Pacer</button>' +
        '<button type="button" class="pt-rew-btn active" id="ptRewVoiceBtn">Voice: On</button>' +
      '</div>' +
    '</div>' +
    '<div class="pt-rew-stats">' +
      '<span>Best Trial: <b id="ptRewBest">—</b></span>' +
      '<span>Average: <b id="ptRewAvg">—</b></span>' +
      '<span>vs. Baseline: <b id="ptRewDelta">—</b></span>' +
    '</div>' +
    '<div class="pt-rew-pills" id="ptRewPills"></div>';

  function mount() {
    var card = document.getElementById("ptRegionalExerciseCard");
    if (card && !card.contains(box)) {
      var actions = card.querySelector(".pt-re-actions");
      if (actions) card.insertBefore(box, actions);
      else card.appendChild(box);
      return true;
    }
    return false;
  }

  if (!mount()) {
    var obs = new MutationObserver(function () {
      if (mount()) obs.disconnect();
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  var voiceOn = true;
  var paceTimer = null;
  var phases = [
    { label: "Lift / Move Up (3s)", sec: 3, speak: "Move up slowly" },
    { label: "Hold Peak (1s)", sec: 1, speak: "Hold" },
    { label: "Return Down (3s)", sec: 3, speak: "Lower smoothly" }
  ];
  var phaseIdx = 0;
  var phaseLeft = 3;

  function say(txt) {
    if (!voiceOn) return;
    try {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(txt));
      }
    } catch (e) {}
  }

  var phaseEl = box.querySelector("#ptRewPhase");
  var paceBtn = box.querySelector("#ptRewPaceBtn");
  var voiceBtn = box.querySelector("#ptRewVoiceBtn");
  var bestEl = box.querySelector("#ptRewBest");
  var avgEl = box.querySelector("#ptRewAvg");
  var deltaEl = box.querySelector("#ptRewDelta");
  var pillsEl = box.querySelector("#ptRewPills");

  voiceBtn.addEventListener("click", function () {
    voiceOn = !voiceOn;
    voiceBtn.classList.toggle("active", voiceOn);
    voiceBtn.textContent = voiceOn ? "Voice: On" : "Voice: Off";
  });

  paceBtn.addEventListener("click", function () {
    if (paceTimer) {
      clearInterval(paceTimer);
      paceTimer = null;
      paceBtn.textContent = "Start 3-1-3 Pacer";
      paceBtn.classList.remove("active");
      phaseEl.textContent = "Pacer: Off";
      return;
    }
    phaseIdx = 0;
    phaseLeft = phases[0].sec;
    paceBtn.textContent = "Stop Pacer";
    paceBtn.classList.add("active");
    phaseEl.textContent = phases[0].label + " • " + phaseLeft + "s";
    say(phases[0].speak);

    paceTimer = setInterval(function () {
      phaseLeft -= 1;
      if (phaseLeft <= 0) {
        phaseIdx = (phaseIdx + 1) % phases.length;
        phaseLeft = phases[phaseIdx].sec;
        say(phases[phaseIdx].speak);
      }
      phaseEl.textContent = phases[phaseIdx].label + " • " + phaseLeft + "s";
    }, 1000);
  });

  function getBaselines() {
    try { return JSON.parse(localStorage.getItem(BASELINE_KEY) || "{}"); }
    catch (e) { return {}; }
  }

  function saveBaselineIfNew(key, val) {
    if (val === null || val === undefined || val <= 0) return null;
    var map = getBaselines();
    if (map[key] === undefined) {
      map[key] = val;
      try { localStorage.setItem(BASELINE_KEY, JSON.stringify(map)); } catch (e) {}
    }
    return val - map[key];
  }

  // Local editable trials synced with regional card
  var trials = [];
  function renderTrials() {
    var regSel = document.getElementById("ptReRegion");
    var modeSel = document.getElementById("ptReMode");
    var key = (regSel ? regSel.value : "shoulder") + ":" + (modeSel ? modeSel.value : "abduction");

    if (!trials.length) {
      bestEl.textContent = "—";
      avgEl.textContent = "—";
      deltaEl.textContent = "—";
      pillsEl.innerHTML = "";
      return;
    }

    var best = Math.max.apply(null, trials);
    var avg = Math.round(trials.reduce(function (a, b) { return a + b; }, 0) / trials.length);
    var baseMap = getBaselines();
    var delta = baseMap[key] !== undefined ? (best - baseMap[key]) : null;

    bestEl.textContent = best + "°";
    avgEl.textContent = avg + "°";
    deltaEl.textContent = delta !== null ? ((delta >= 0 ? "+" : "") + delta + "°") : "Baseline";

    pillsEl.innerHTML = trials.map(function (deg, i) {
      return '<button type="button" class="pt-rew-pill" data-idx="' + i + '" title="Tap to remove">' +
        'Trial ' + (i + 1) + ': ' + deg + '° <span>×</span>' +
      '</button>';
    }).join("");
  }

  pillsEl.addEventListener("click", function (e) {
    var btn = e.target.closest(".pt-rew-pill");
    if (!btn) return;
    var idx = Number(btn.getAttribute("data-idx"));
    if (!isNaN(idx)) {
      trials.splice(idx, 1);
      renderTrials();
    }
  });

  // Hook into Log Trial / Reset buttons of regional-exercise.js
  document.addEventListener("click", function (e) {
    if (e.target && e.target.id === "ptReTrialBtn") {
      var peakText = (document.getElementById("ptRePeak") || {}).textContent || "";
      var peakNum = parseInt(peakText, 10);
      if (!isNaN(peakNum)) {
        trials.push(peakNum);
        renderTrials();
      }
    } else if (e.target && e.target.id === "ptReResetBtn") {
      trials = [];
      renderTrials();
    }
  });

  // Enrich the saved session payload with best/avg/baselineDelta & biomarkers
  window.addEventListener("physiotrack:saved", function () {
    try {
      var list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      if (!list.length || !list[0].regionalMotion) return;
      var rm = list[0].regionalMotion;
      var key = rm.region + ":" + (rm.subMode || "default");
      var best = trials.length ? Math.max.apply(null, trials) : rm.peakRom;
      var avg = trials.length
        ? Math.round(trials.reduce(function (a, b) { return a + b; }, 0) / trials.length)
        : rm.peakRom;
      var delta = saveBaselineIfNew(key, best);

      rm.trials = trials.slice();
      rm.bestTrial = best;
      rm.avgTrial = avg;
      rm.baselineDelta = delta;

      if (window.PT_biomarkers) {
        list[0].biomarkers = Object.assign({}, list[0].biomarkers || {}, window.PT_biomarkers);
      }
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
    } catch (e) {}
  });
})();
