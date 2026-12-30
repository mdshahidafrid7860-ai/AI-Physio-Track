// mode-categories.js - Unified Dropdown Switcher for Exercise, Isometric Exercise & Regional Exercise
(function () {
  var HISTORY_KEY = "physiotrack:sessions";
  var MODE_KEY = "physiotrack:training_category";

  var ISOMETRIC_EXERCISES = [
    { name: "Isometric Quad Set Hold", holdSec: 15, cue: "Tighten the front thigh muscle and press the back of your knee gently toward the floor/bed without holding your breath." },
    { name: "Wall Sit Isometric Hold", holdSec: 25, cue: "Slide your back down a wall until knees are at ~60–90° flexion, keeping knees aligned over mid-foot." },
    { name: "Shoulder Abduction Isometric Press", holdSec: 15, cue: "Keep elbow at 90° by your side and press outward gently against a wall or doorway without shrugging." },
    { name: "Cervical Isometric Neck Hold", holdSec: 12, cue: "Keep chin tucked neutrally and press palm gently against forehead/temple without letting the head tilt." },
    { name: "Glute Bridge Isometric Hold", holdSec: 20, cue: "Lift hips until shoulders, hips, and knees form a straight line and hold steady without arching your lower back." },
    { name: "Forearm Plank Isometric Hold", holdSec: 30, cue: "Brace your core and keep ears, shoulders, hips, and ankles aligned in a neutral straight line." }
  ];

  var REGIONAL_EXERCISES = [
    { id: "shoulder", name: "Shoulder Elevation ROM & Symmetry", cue: "Raise one or both arms smoothly; tracks peak elevation angle and left/right shoulder symmetry." },
    { id: "elbow", name: "Elbow Flexion & Extension ROM", cue: "Bend and straighten the elbow smoothly; tracks minimum flexion angle and left/right balance." },
    { id: "knee", name: "Knee Flexion & Tracking ROM", cue: "Bend the knee smoothly while keeping hip and ankle aligned; tracks peak bend and left/right diff." },
    { id: "trunk", name: "Trunk & Spine Tilt Control", cue: "Perform controlled forward or lateral trunk movement; tracks tilt angle from vertical and shoulder level." },
    { id: "neck", name: "Head & Cervical Tilt Control", cue: "Perform slow neck flexion or lateral tilt; tracks cervical shift from vertical and ear-line balance." }
  ];

  var css = document.createElement("style");
  css.textContent =
    ".pt-mc-bar{margin-bottom:12px}" +
    ".pt-mc-select{width:100%;min-height:48px;border-radius:12px;border:1px solid var(--line);background:var(--navy);color:var(--text);font-size:1rem;font-weight:700;padding:0 12px;margin-top:4px;cursor:pointer}" +
    ".pt-mc-panel{margin-top:12px;background:var(--navy);border:1px solid var(--line);border-radius:12px;padding:12px;display:none}" +
    ".pt-mc-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px}" +
    ".pt-mc-box{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:9px;text-align:center}" +
    ".pt-mc-box b{display:block;font-size:1.1rem;color:var(--teal);font-variant-numeric:tabular-nums}" +
    ".pt-mc-box span{font-size:.72rem;color:var(--muted)}" +
    ".pt-mc-controls{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;align-items:center}" +
    ".pt-mc-controls select{flex:1;min-width:180px;min-height:40px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:var(--text)}" +
    ".pt-mc-controls button{min-height:40px;padding:0 14px;font-size:.84rem}" +
    "@media(max-width:480px){.pt-mc-grid{grid-template-columns:1fr}}";
  document.head.appendChild(css);

  var modeBar = document.createElement("div");
  modeBar.className = "pt-mc-bar";
  modeBar.innerHTML =
    '<div id="ptMcDropdownWrap">' +
      '<label for="trainingCategory" style="display:block;font-size:.86rem;color:var(--muted);font-weight:600">Training Category</label>' +
      '<select id="trainingCategory" class="pt-mc-select" aria-label="Training Category">' +
        '<option value="exercise">Exercise</option>' +
        '<option value="isometric">Isometric Exercise</option>' +
        '<option value="regional">Regional Exercise</option>' +
      '</select>' +
    '</div>' +

    // Isometric Exercise Sub-Panel
    '<div class="pt-mc-panel" id="ptIsoPanel">' +
      '<div class="pt-mc-controls" style="margin-top:0">' +
        '<select id="ptIsoSelect">' +
          ISOMETRIC_EXERCISES.map(function (ex, idx) {
            return '<option value="' + idx + '">' + ex.name + ' (' + ex.holdSec + 's hold)</option>';
          }).join("") +
        '</select>' +
        '<button type="button" class="main" id="ptIsoStartBtn">Start Hold</button>' +
        '<button type="button" id="ptIsoSaveBtn">Save Hold</button>' +
      '</div>' +
      '<div class="pt-mc-grid">' +
        '<div class="pt-mc-box"><b id="ptIsoClock">00:15</b><span>Hold Countdown</span></div>' +
        '<div class="pt-mc-box"><b id="ptIsoStability">—</b><span>Posture Steadiness</span></div>' +
        '<div class="pt-mc-box"><b id="ptIsoSets">0</b><span>Completed Holds</span></div>' +
      '</div>' +
      '<p class="small" id="ptIsoCue" style="margin:8px 0 0">' + ISOMETRIC_EXERCISES[0].cue + '</p>' +
    '</div>' +

    // Regional Exercise Sub-Panel
    '<div class="pt-mc-panel" id="ptRegPanel">' +
      '<div class="pt-mc-controls" style="margin-top:0">' +
        '<select id="ptRegSelect">' +
          REGIONAL_EXERCISES.map(function (r) {
            return '<option value="' + r.id + '">' + r.name + '</option>';
          }).join("") +
        '</select>' +
        '<button type="button" id="ptRegResetBtn">Reset Peak</button>' +
        '<button type="button" class="main" id="ptRegSaveBtn">Save Regional Log</button>' +
      '</div>' +
      '<div class="pt-mc-grid">' +
        '<div class="pt-mc-box"><b id="ptRegCur">—</b><span>Current Angle</span></div>' +
        '<div class="pt-mc-box"><b id="ptRegPeak">—</b><span>Peak ROM</span></div>' +
        '<div class="pt-mc-box"><b id="ptRegSym">—</b><span>L / R Symmetry Diff</span></div>' +
      '</div>' +
      '<p class="small" id="ptRegCue" style="margin:8px 0 0">' + REGIONAL_EXERCISES[0].cue + '</p>' +
    '</div>';

  var standardGridRow = null;
  var activeMode = "exercise";
  var isoPanel = modeBar.querySelector("#ptIsoPanel");
  var regPanel = modeBar.querySelector("#ptRegPanel");
  var modeSelect = null;

  function setMode(mode) {
    if (mode !== "exercise" && mode !== "isometric" && mode !== "regional") {
      mode = "exercise";
    }
    activeMode = mode;

    if (modeSelect && modeSelect.value !== mode) {
      modeSelect.value = mode;
    }

    if (standardGridRow) {
      standardGridRow.style.display = mode === "exercise" ? "" : "none";
    }
    isoPanel.style.display = mode === "isometric" ? "block" : "none";
    regPanel.style.display = mode === "regional" ? "block" : "none";

    try { localStorage.setItem(MODE_KEY, mode); } catch (e) {}
    window.PT_trainingCategory = mode;
    window.dispatchEvent(new CustomEvent("physiotrack:mode_change", {
      detail: { mode: mode }
    }));
  }

  function mountModeBar() {
    if (modeBar.parentNode) return true;

    // Locate the card containing Category & Exercise dropdowns
    var selects = Array.from(document.querySelectorAll("select"));
    var catSelect = selects.find(function (s) {
      if (s.id === "trainingCategory") return false;
      var prev = s.previousElementSibling;
      return (prev && /category/i.test(prev.textContent || "")) || s.id === "category";
    });
    if (!catSelect) return false;

    var card = catSelect.closest(".card") || catSelect.parentElement.parentElement;
    if (!card) return false;

    standardGridRow = catSelect.closest(".grid, .row") || catSelect.parentElement.parentElement;

    // If index.html already has a #trainingCategory select, reuse it and hide our duplicate dropdown
    var existingSelect = document.getElementById("trainingCategory");
    if (existingSelect && !modeBar.contains(existingSelect)) {
      modeSelect = existingSelect;
      var ownWrap = modeBar.querySelector("#ptMcDropdownWrap");
      if (ownWrap) ownWrap.style.display = "none";
      card.insertBefore(modeBar, standardGridRow.nextSibling);
    } else {
      modeSelect = modeBar.querySelector("#trainingCategory");
      card.insertBefore(modeBar, standardGridRow);
    }

    modeSelect.addEventListener("change", function () {
      setMode(this.value);
    });

    try {
      var savedMode = localStorage.getItem(MODE_KEY);
      if (savedMode && modeSelect.querySelector('option[value="' + savedMode + '"]')) {
        setMode(savedMode);
      } else {
        setMode(modeSelect.value || "exercise");
      }
    } catch (e) {
      setMode(modeSelect.value || "exercise");
    }

    return true;
  }

  if (!mountModeBar()) {
    var obs = new MutationObserver(function () {
      if (mountModeBar()) obs.disconnect();
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  // --- Isometric Exercise Logic ---
  var isoSelect = modeBar.querySelector("#ptIsoSelect");
  var isoStartBtn = modeBar.querySelector("#ptIsoStartBtn");
  var isoSaveBtn = modeBar.querySelector("#ptIsoSaveBtn");
  var isoClockEl = modeBar.querySelector("#ptIsoClock");
  var isoStabEl = modeBar.querySelector("#ptIsoStability");
  var isoSetsEl = modeBar.querySelector("#ptIsoSets");
  var isoCueEl = modeBar.querySelector("#ptIsoCue");

  var isoTimer = null;
  var isoRemaining = ISOMETRIC_EXERCISES[0].holdSec;
  var isoCompleted = 0;
  var prevHipMid = null;

  function fmtSec(sec) {
    var s = Math.max(0, sec);
    return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  }

  function speak(text) {
    try {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(text);
        window.speechSynthesis.speak(u);
      }
    } catch (e) {}
  }

  isoSelect.addEventListener("change", function () {
    if (isoTimer) {
      clearInterval(isoTimer);
      isoTimer = null;
      isoStartBtn.textContent = "Start Hold";
    }
    var item = ISOMETRIC_EXERCISES[Number(this.value)] || ISOMETRIC_EXERCISES[0];
    isoRemaining = item.holdSec;
    isoClockEl.textContent = fmtSec(isoRemaining);
    isoCueEl.textContent = item.cue;
  });

  isoStartBtn.addEventListener("click", function () {
    var item = ISOMETRIC_EXERCISES[Number(isoSelect.value)] || ISOMETRIC_EXERCISES[0];
    if (isoTimer) {
      clearInterval(isoTimer);
      isoTimer = null;
      isoStartBtn.textContent = "Resume Hold";
      return;
    }
    if (isoRemaining <= 0) isoRemaining = item.holdSec;
    isoStartBtn.textContent = "Pause Hold";
    speak("Hold " + item.name + " for " + isoRemaining + " seconds");

    isoTimer = setInterval(function () {
      isoRemaining -= 1;
      isoClockEl.textContent = fmtSec(isoRemaining);
      if (isoRemaining <= 0) {
        clearInterval(isoTimer);
        isoTimer = null;
        isoCompleted += 1;
        isoSetsEl.textContent = String(isoCompleted);
        isoStartBtn.textContent = "Start Again";
        isoRemaining = item.holdSec;
        speak("Hold complete. Relax.");
      }
    }, 1000);
  });

  function saveSessionEntry(entry) {
    try {
      var list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      list.unshift(entry);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
      window.dispatchEvent(new CustomEvent("physiotrack:saved", { detail: entry }));
    } catch (e) {}
  }

  isoSaveBtn.addEventListener("click", function () {
    var item = ISOMETRIC_EXERCISES[Number(isoSelect.value)] || ISOMETRIC_EXERCISES[0];
    var holds = Math.max(1, isoCompleted);
    saveSessionEntry({
      exercise: item.name,
      category: "Isometric Exercise",
      reps: holds + " x " + item.holdSec + "s hold",
      peakAngle: item.holdSec + "s",
      formScore: 95,
      date: new Date().toLocaleDateString(),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    });
    isoCueEl.textContent = "✓ Saved " + item.name + " (" + holds + " hold" + (holds > 1 ? "s" : "") + ") to History.";
  });

  // --- Regional Exercise Logic ---
  var regSelect = modeBar.querySelector("#ptRegSelect");
  var regResetBtn = modeBar.querySelector("#ptRegResetBtn");
  var regSaveBtn = modeBar.querySelector("#ptRegSaveBtn");
  var regCurEl = modeBar.querySelector("#ptRegCur");
  var regPeakEl = modeBar.querySelector("#ptRegPeak");
  var regSymEl = modeBar.querySelector("#ptRegSym");
  var regCueEl = modeBar.querySelector("#ptRegCue");

  var peakByRegion = {};
  window.PT_regionalState = { region: "shoulder", currentAngle: null, peakRom: null, symmetryDiff: null };

  regSelect.addEventListener("change", function () {
    var id = this.value;
    var meta = REGIONAL_EXERCISES.find(function (r) { return r.id === id; }) || REGIONAL_EXERCISES[0];
    var p = peakByRegion[id];
    window.PT_regionalState = { region: id, currentAngle: null, peakRom: p !== undefined ? p : null, symmetryDiff: null };
    regCurEl.textContent = "—";
    regSymEl.textContent = "—";
    regPeakEl.textContent = (p !== null && p !== undefined) ? (p + "°") : "—";
    regCueEl.textContent = meta.cue;
  });

  regResetBtn.addEventListener("click", function () {
    var id = regSelect.value;
    peakByRegion[id] = null;
    window.PT_regionalState.peakRom = null;
    regPeakEl.textContent = "—";
  });

  regSaveBtn.addEventListener("click", function () {
    var id = regSelect.value;
    var meta = REGIONAL_EXERCISES.find(function (r) { return r.id === id; }) || REGIONAL_EXERCISES[0];
    var st = window.PT_regionalState || {};
    var peakVal = st.peakRom !== null && st.peakRom !== undefined ? st.peakRom : 0;
    saveSessionEntry({
      exercise: meta.name,
      category: "Regional Exercise",
      reps: "ROM Check",
      peakAngle: peakVal + "°",
      formScore: st.symmetryDiff !== null && st.symmetryDiff !== undefined ? Math.max(60, 100 - st.symmetryDiff) : 90,
      regionalMotion: {
        region: id,
        peakRom: peakVal,
        symmetryDiff: st.symmetryDiff
      },
      date: new Date().toLocaleDateString(),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    });
    regCueEl.textContent = "✓ Saved " + meta.name + " (Peak: " + peakVal + "°) to History.";
  });

  function angle3Pts(a, b, c) {
    if (!a || !b || !c) return null;
    var abx = a.x - b.x, aby = a.y - b.y;
    var cbx = c.x - b.x, cby = c.y - b.y;
    var dot = abx * cbx + aby * cby;
    var magA = Math.hypot(abx, aby);
    var magC = Math.hypot(cbx, cby);
    if (!magA || !magC) return null;
    return Math.round((Math.acos(Math.max(-1, Math.min(1, dot / (magA * magC)))) * 180) / Math.PI);
  }

  function tiltFromVerticalDeg(fromPt, toPt) {
    if (!fromPt || !toPt) return null;
    var dx = toPt.x - fromPt.x;
    var dy = fromPt.y - toPt.y;
    if (Math.hypot(dx, dy) < 0.001) return 0;
    return Math.round((Math.atan2(Math.abs(dx), Math.max(0.0001, Math.abs(dy))) * 180) / Math.PI);
  }

  setInterval(function () {
    mountModeBar();
    var lm = window.latestPoseLandmarks || window.poseLandmarks;
    if (!Array.isArray(lm) || lm.length < 29) return;

    if (activeMode === "isometric" && lm[23] && lm[24]) {
      var hipMid = { x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2 };
      if (prevHipMid) {
        var sway = Math.hypot(hipMid.x - prevHipMid.x, hipMid.y - prevHipMid.y);
        var steadiness = Math.max(50, Math.min(100, Math.round(100 - sway * 900)));
        isoStabEl.textContent = steadiness + "%";
      }
      prevHipMid = hipMid;
    }

    if (activeMode === "regional") {
      var reg = regSelect.value;
      var curVal = null;
      var symDiff = null;

      if (reg === "shoulder") {
        var lSh = angle3Pts(lm[13], lm[11], lm[23]);
        var rSh = angle3Pts(lm[14], lm[12], lm[24]);
        if (lSh !== null && rSh !== null) {
          curVal = Math.max(lSh, rSh);
          symDiff = Math.abs(lSh - rSh);
        }
      } else if (reg === "elbow") {
        var lElb = angle3Pts(lm[11], lm[13], lm[15]);
        var rElb = angle3Pts(lm[12], lm[14], lm[16]);
        if (lElb !== null && rElb !== null) {
          curVal = Math.min(lElb, rElb);
          symDiff = Math.abs(lElb - rElb);
        }
      } else if (reg === "knee") {
        var lKn = angle3Pts(lm[23], lm[25], lm[27]);
        var rKn = angle3Pts(lm[24], lm[26], lm[28]);
        if (lKn !== null && rKn !== null) {
          curVal = Math.min(lKn, rKn);
          symDiff = Math.abs(lKn - rKn);
        }
      } else if (reg === "trunk") {
        var midHip = { x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2 };
        var midSh = { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2 };
        curVal = tiltFromVerticalDeg(midHip, midSh);
        symDiff = Math.round((Math.atan2(Math.abs(lm[11].y - lm[12].y), Math.max(0.01, Math.abs(lm[11].x - lm[12].x))) * 180) / Math.PI);
      } else if (reg === "neck") {
        var midSh2 = { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2 };
        var e7 = lm[7] || lm[2];
        var e8 = lm[8] || lm[5];
        var midEar = { x: (e7.x + e8.x) / 2, y: (e7.y + e8.y) / 2 };
        curVal = tiltFromVerticalDeg(midSh2, midEar);
        symDiff = Math.round((Math.atan2(Math.abs(e7.y - e8.y), Math.max(0.01, Math.abs(e7.x - e8.x))) * 180) / Math.PI);
      }

      if (curVal !== null) {
        var prev = peakByRegion[reg];
        var nextPeak = (prev === null || prev === undefined)
          ? curVal
          : ((reg === "elbow" || reg === "knee") ? Math.min(prev, curVal) : Math.max(prev, curVal));
        peakByRegion[reg] = nextPeak;

        window.PT_regionalState = {
          region: reg,
          currentAngle: curVal,
          peakRom: nextPeak,
          symmetryDiff: symDiff
        };

        regCurEl.textContent = curVal + "°";
        regPeakEl.textContent = nextPeak + "°";
        regSymEl.textContent = symDiff !== null ? (symDiff + "°") : "—";
      }
    }
  }, 120);
})();
