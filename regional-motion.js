// regional-motion.js - Enhanced Regional Body-Part ROM, L/R Symmetry, Target Progress & Session Persistence
(function () {
  var HISTORY_KEY = "physiotrack:sessions";

  var REGION_CONFIG = {
    shoulder: {
      label: "Shoulder Elevation",
      targetDeg: 150,
      higherIsMore: true,
      cue: "Raise arm smoothly; watch for trunk lean or shoulder hiking."
    },
    elbow: {
      label: "Elbow Flexion",
      targetDeg: 45,
      higherIsMore: false,
      cue: "Bend forearm toward shoulder smoothly; lower angle indicates deeper flexion."
    },
    hip: {
      label: "Hip Abduction / Leg Lift",
      targetDeg: 40,
      higherIsMore: true,
      cue: "Lift leg steadily while keeping pelvis level and torso upright."
    },
    knee: {
      label: "Knee Flexion",
      targetDeg: 90,
      higherIsMore: false,
      cue: "Bend knee with control; lower angle indicates deeper knee flexion."
    },
    trunk: {
      label: "Trunk / Spine Tilt",
      targetDeg: 35,
      higherIsMore: true,
      cue: "Tilt trunk from vertical with steady control; watch shoulder levelness."
    },
    neck: {
      label: "Head & Neck Tilt",
      targetDeg: 30,
      higherIsMore: true,
      cue: "Move head/neck gently from vertical without straining or shrugging."
    }
  };

  var css = document.createElement("style");
  css.textContent =
    ".pt-rm-card{margin-top:12px}" +
    ".pt-rm-top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}" +
    ".pt-rm-pill{font-size:.72rem;font-weight:700;padding:3px 9px;border-radius:999px;background:rgba(45,212,191,.15);color:var(--teal)}" +
    ".pt-rm-pill.warn{background:rgba(255,149,0,.18);color:var(--amber)}" +
    ".pt-rm-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0}" +
    ".pt-rm-row select,.pt-rm-row input{min-height:40px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--navy);color:var(--text)}" +
    ".pt-rm-row select{flex:1;min-width:180px}" +
    ".pt-rm-row input[type='number']{width:88px;text-align:center;font-variant-numeric:tabular-nums}" +
    ".pt-rm-lr{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}" +
    ".pt-rm-lr-box{background:var(--navy);border:1px solid var(--line);border-radius:10px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;font-size:.84rem}" +
    ".pt-rm-lr-box b{color:var(--text);font-variant-numeric:tabular-nums}" +
    ".pt-rm-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px}" +
    ".pt-rm-box{background:var(--navy);border:1px solid var(--line);border-radius:12px;padding:10px;text-align:center}" +
    ".pt-rm-box b{display:block;font-size:1.1rem;color:var(--teal);font-variant-numeric:tabular-nums}" +
    ".pt-rm-box span{font-size:.72rem;color:var(--muted)}" +
    ".pt-rm-prog-wrap{height:7px;background:var(--navy);border:1px solid var(--line);border-radius:999px;overflow:hidden;margin-top:10px}" +
    ".pt-rm-prog-bar{height:100%;width:0%;background:var(--teal);transition:width .18s ease}" +
    ".pt-rm-trials{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}" +
    ".pt-rm-trial{font-size:.72rem;padding:2px 8px;border-radius:999px;background:var(--navy);border:1px solid var(--line);color:var(--muted)}" +
    ".pt-rm-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}" +
    ".pt-rm-actions button{min-height:36px;padding:0 12px;font-size:.8rem}" +
    "@media(max-width:480px){.pt-rm-grid,.pt-rm-lr{grid-template-columns:1fr}}";
  document.head.appendChild(css);

  var card = document.createElement("div");
  card.className = "card pt-rm-card";
  card.innerHTML =
    '<div class="pt-rm-top">' +
      '<div>' +
        '<h3 style="margin:0;font-size:1rem;color:var(--teal)">Regional Body-Part Motion</h3>' +
        '<p class="small" style="margin:2px 0 0">Live ROM, left/right symmetry, target progress &amp; trial peaks</p>' +
      '</div>' +
      '<span class="pt-rm-pill" id="ptRmStatus">Tracking Ready</span>' +
    '</div>' +

    '<div class="pt-rm-row">' +
      '<label for="ptRmRegion" class="small" style="margin:0">Region:</label>' +
      '<select id="ptRmRegion">' +
        '<option value="shoulder">Shoulder Elevation</option>' +
        '<option value="elbow">Elbow Flexion</option>' +
        '<option value="hip">Hip Abduction / Lift</option>' +
        '<option value="knee">Knee Flexion</option>' +
        '<option value="trunk">Trunk / Spine Tilt</option>' +
        '<option value="neck">Head &amp; Neck Tilt</option>' +
      '</select>' +
      '<label for="ptRmTarget" class="small" style="margin:0">Target (°):</label>' +
      '<input id="ptRmTarget" type="number" min="5" max="180" value="150" />' +
    '</div>' +

    '<div class="pt-rm-lr">' +
      '<div class="pt-rm-lr-box"><span>Left Side</span><b id="ptRmLeft">—</b></div>' +
      '<div class="pt-rm-lr-box"><span>Right Side</span><b id="ptRmRight">—</b></div>' +
    '</div>' +

    '<div class="pt-rm-grid">' +
      '<div class="pt-rm-box"><b id="ptRmCur">—</b><span>Current ROM</span></div>' +
      '<div class="pt-rm-box"><b id="ptRmPeak">—</b><span>Peak ROM</span></div>' +
      '<div class="pt-rm-box"><b id="ptRmSym">—</b><span>L / R Symmetry Diff</span></div>' +
    '</div>' +

    '<div class="pt-rm-prog-wrap"><div class="pt-rm-prog-bar" id="ptRmProgBar"></div></div>' +
    '<div class="pt-rm-trials" id="ptRmTrials"></div>' +
    '<p class="small" id="ptRmCue" style="margin-top:8px">' + REGION_CONFIG.shoulder.cue + '</p>' +

    '<div class="pt-rm-actions">' +
      '<button type="button" id="ptRmRecordTrialBtn">Record Trial Peak</button>' +
      '<button type="button" id="ptRmResetBtn">Reset Peak</button>' +
    '</div>';

  function mountCard() {
    var target = document.getElementById("exSec") || document.querySelector("#exerciseTab, .wrap");
    if (target && !target.contains(card)) {
      target.appendChild(card);
      return true;
    }
    return false;
  }

  if (!mountCard()) {
    var obs = new MutationObserver(function () {
      if (mountCard()) obs.disconnect();
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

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

  var stateByRegion = {};
  var regionSel = card.querySelector("#ptRmRegion");
  var targetInput = card.querySelector("#ptRmTarget");
  var leftEl = card.querySelector("#ptRmLeft");
  var rightEl = card.querySelector("#ptRmRight");
  var curEl = card.querySelector("#ptRmCur");
  var peakEl = card.querySelector("#ptRmPeak");
  var symEl = card.querySelector("#ptRmSym");
  var progBar = card.querySelector("#ptRmProgBar");
  var trialsEl = card.querySelector("#ptRmTrials");
  var cueEl = card.querySelector("#ptRmCue");
  var statusEl = card.querySelector("#ptRmStatus");

  window.PT_regionalState = {
    region: "shoulder",
    currentAngle: null,
    peakRom: null,
    symmetryDiff: null,
    trials: []
  };

  function getRegionBucket(reg) {
    if (!stateByRegion[reg]) {
      stateByRegion[reg] = { peak: null, trials: [] };
    }
    return stateByRegion[reg];
  }

  function renderTrials(reg) {
    var b = getRegionBucket(reg);
    if (!b.trials.length) {
      trialsEl.innerHTML = "";
      return;
    }
    trialsEl.innerHTML = b.trials.map(function (val, idx) {
      return '<span class="pt-rm-trial">Trial ' + (idx + 1) + ': ' + val + '°</span>';
    }).join("");
  }

  function syncRegionUI() {
    var reg = regionSel.value;
    var cfg = REGION_CONFIG[reg] || REGION_CONFIG.shoulder;
    var b = getRegionBucket(reg);
    targetInput.value = String(cfg.targetDeg);
    leftEl.textContent = "—";
    rightEl.textContent = "—";
    curEl.textContent = "—";
    symEl.textContent = "—";
    peakEl.textContent = (b.peak === null || b.peak === undefined) ? "—" : (b.peak + "°");
    progBar.style.width = "0%";
    cueEl.textContent = cfg.cue;
    renderTrials(reg);

    window.PT_regionalState = {
      region: reg,
      currentAngle: null,
      peakRom: b.peak,
      symmetryDiff: null,
      trials: b.trials.slice()
    };
  }

  regionSel.addEventListener("change", syncRegionUI);

  card.querySelector("#ptRmRecordTrialBtn").addEventListener("click", function () {
    var reg = regionSel.value;
    var b = getRegionBucket(reg);
    var val = b.peak !== null && b.peak !== undefined ? b.peak : window.PT_regionalState.currentAngle;
    if (val === null || val === undefined) {
      statusEl.textContent = "No angle captured yet";
      statusEl.className = "pt-rm-pill warn";
      return;
    }
    b.trials.push(val);
    window.PT_regionalState.trials = b.trials.slice();
    renderTrials(reg);
    statusEl.textContent = "Trial " + b.trials.length + " logged (" + val + "°)";
    statusEl.className = "pt-rm-pill";
  });

  card.querySelector("#ptRmResetBtn").addEventListener("click", function () {
    var reg = regionSel.value;
    stateByRegion[reg] = { peak: null, trials: [] };
    window.PT_regionalState.peakRom = null;
    window.PT_regionalState.trials = [];
    peakEl.textContent = "—";
    progBar.style.width = "0%";
    renderTrials(reg);
    statusEl.textContent = "Peak cleared";
    statusEl.className = "pt-rm-pill";
  });

  function getLandmarks() {
    var candidates = [
      window.latestPoseLandmarks,
      window.poseLandmarks,
      window.ptLandmarks,
      window.lastLandmarks
    ];
    for (var i = 0; i < candidates.length; i++) {
      if (Array.isArray(candidates[i]) && candidates[i].length >= 29) {
        return candidates[i];
      }
    }
    return null;
  }

  function updateReadout() {
    mountCard();
    var lm = getLandmarks();
    if (!lm) return;

    var reg = regionSel.value;
    var cfg = REGION_CONFIG[reg] || REGION_CONFIG.shoulder;
    var targetDeg = Math.max(1, Number(targetInput.value) || cfg.targetDeg);

    var leftVal = null;
    var rightVal = null;
    var curVal = null;
    var symDiff = null;
    var extraCue = "";

    if (reg === "shoulder") {
      leftVal = angle3Pts(lm[13], lm[11], lm[23]);
      rightVal = angle3Pts(lm[14], lm[12], lm[24]);
      if (leftVal !== null && rightVal !== null) {
        curVal = Math.max(leftVal, rightVal);
        symDiff = Math.abs(leftVal - rightVal);
      }
    } else if (reg === "elbow") {
      leftVal = angle3Pts(lm[11], lm[13], lm[15]);
      rightVal = angle3Pts(lm[12], lm[14], lm[16]);
      if (leftVal !== null && rightVal !== null) {
        curVal = Math.min(leftVal, rightVal);
        symDiff = Math.abs(leftVal - rightVal);
      }
    } else if (reg === "hip") {
      leftVal = angle3Pts(lm[11], lm[23], lm[25]);
      rightVal = angle3Pts(lm[12], lm[24], lm[26]);
      if (leftVal !== null && rightVal !== null) {
        // Deviation from straight standing hip extension (~175°)
        var lLift = Math.abs(175 - leftVal);
        var rLift = Math.abs(175 - rightVal);
        curVal = Math.max(lLift, rLift);
        symDiff = Math.abs(lLift - rLift);
        extraCue = " • Hip excursion L: " + lLift + "° / R: " + rLift + "°";
      }
    } else if (reg === "knee") {
      leftVal = angle3Pts(lm[23], lm[25], lm[27]);
      rightVal = angle3Pts(lm[24], lm[26], lm[28]);
      if (leftVal !== null && rightVal !== null) {
        curVal = Math.min(leftVal, rightVal);
        symDiff = Math.abs(leftVal - rightVal);
      }
    } else if (reg === "trunk") {
      var midHip = { x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2 };
      var midSh = { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2 };
      curVal = tiltFromVerticalDeg(midHip, midSh);
      symDiff = Math.round((Math.atan2(Math.abs(lm[11].y - lm[12].y), Math.max(0.01, Math.abs(lm[11].x - lm[12].x))) * 180) / Math.PI);
      leftVal = curVal;
      rightVal = curVal;
      extraCue = " • Shoulder level diff: " + symDiff + "°";
    } else if (reg === "neck") {
      var midSh2 = { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2 };
      var e7 = lm[7] || lm[2];
      var e8 = lm[8] || lm[5];
      var midEar = { x: (e7.x + e8.x) / 2, y: (e7.y + e8.y) / 2 };
      curVal = tiltFromVerticalDeg(midSh2, midEar);
      symDiff = Math.round((Math.atan2(Math.abs(e7.y - e8.y), Math.max(0.01, Math.abs(e7.x - e8.x))) * 180) / Math.PI);
      leftVal = curVal;
      rightVal = curVal;
      extraCue = " • Ear tilt diff: " + symDiff + "°";
    }

    if (curVal !== null) {
      var b = getRegionBucket(reg);
      var nextPeak = (b.peak === null || b.peak === undefined)
        ? curVal
        : (cfg.higherIsMore ? Math.max(b.peak, curVal) : Math.min(b.peak, curVal));
      b.peak = nextPeak;

      window.PT_regionalState = {
        region: reg,
        currentAngle: curVal,
        peakRom: nextPeak,
        symmetryDiff: symDiff,
        trials: b.trials.slice()
      };

      leftEl.textContent = leftVal !== null ? (leftVal + "°") : "—";
      rightEl.textContent = rightVal !== null ? (rightVal + "°") : "—";
      curEl.textContent = curVal + "°";
      peakEl.textContent = nextPeak + "°";
      symEl.textContent = symDiff !== null ? (symDiff + "°") : "—";

      // Progress toward target ROM
      var pct = 0;
      if (cfg.higherIsMore) {
        pct = Math.max(0, Math.min(100, Math.round((nextPeak / targetDeg) * 100)));
      } else {
        // For flexion where lower angle = deeper bend (e.g. from 170° down to targetDeg)
        var startDeg = 170;
        var span = Math.max(10, startDeg - targetDeg);
        pct = Math.max(0, Math.min(100, Math.round(((startDeg - nextPeak) / span) * 100)));
      }
      progBar.style.width = pct + "%";

      if (symDiff !== null && symDiff >= 15) {
        statusEl.textContent = "Asymmetry " + symDiff + "°";
        statusEl.className = "pt-rm-pill warn";
      } else if (pct >= 95) {
        statusEl.textContent = "Target Reached";
        statusEl.className = "pt-rm-pill";
      } else {
        statusEl.textContent = pct + "% of Target";
        statusEl.className = "pt-rm-pill";
      }

      cueEl.textContent = cfg.cue + extraCue;
    }
  }

  setInterval(updateReadout, 120);

  window.addEventListener("physiotrack:saved", function () {
    try {
      var st = window.PT_regionalState;
      if (!st || st.peakRom === null || st.peakRom === undefined) return;
      var list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      if (!list.length || list[0].regionalMotion) return;
      list[0].regionalMotion = {
        region: st.region,
        peakRom: st.peakRom,
        symmetryDiff: st.symmetryDiff,
        trials: Array.isArray(st.trials) ? st.trials : []
      };
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
    } catch (e) {}
  });
})();
