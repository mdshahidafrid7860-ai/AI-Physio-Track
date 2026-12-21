// regional-exercise.js - Enhanced Regional Exercise Engine (Planes, Visibility Gate, Compensation & Sync)
(function () {
  var HISTORY_KEY = "physiotrack:sessions";
  var MIN_VISIBILITY = 0.55;

  var REGIONS = {
    shoulder: {
      label: "Shoulder",
      modes: [
        { id: "abduction", name: "Abduction (Side Raise)", targetDeg: 150, higherIsBetter: true },
        { id: "flexion", name: "Flexion (Front Raise)", targetDeg: 160, higherIsBetter: true }
      ]
    },
    elbow: {
      label: "Elbow",
      modes: [
        { id: "flexion", name: "Flexion / Curl", targetDeg: 45, higherIsBetter: false },
        { id: "extension", name: "Extension Control", targetDeg: 170, higherIsBetter: true }
      ]
    },
    hip: {
      label: "Hip",
      modes: [
        { id: "abduction", name: "Abduction / Leg Lift", targetDeg: 40, higherIsBetter: true },
        { id: "flexion", name: "Hip Flexion / March", targetDeg: 85, higherIsBetter: true }
      ]
    },
    knee: {
      label: "Knee",
      modes: [
        { id: "flexion", name: "Knee Flexion", targetDeg: 90, higherIsBetter: false },
        { id: "tracking", name: "Frontal Alignment", targetDeg: 100, higherIsBetter: true }
      ]
    },
    trunk: {
      label: "Trunk & Spine",
      modes: [
        { id: "lateral", name: "Lateral Side-Bend", targetDeg: 30, higherIsBetter: true },
        { id: "forward", name: "Forward Hinge", targetDeg: 45, higherIsBetter: true }
      ]
    },
    neck: {
      label: "Cervical / Neck",
      modes: [
        { id: "tilt", name: "Lateral Ear Tilt", targetDeg: 35, higherIsBetter: true },
        { id: "shift", name: "Forward Head Offset", targetDeg: 20, higherIsBetter: false }
      ]
    }
  };

  var css = document.createElement("style");
  css.textContent =
    ".pt-re-card{margin-top:12px;border:1px solid var(--line);background:var(--panel);border-radius:14px;padding:14px}" +
    ".pt-re-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}" +
    ".pt-re-tag{font-size:.72rem;font-weight:700;padding:3px 9px;border-radius:999px;background:rgba(45,212,191,.15);color:var(--teal)}" +
    ".pt-re-tag.warn{background:rgba(255,149,0,.18);color:var(--amber)}" +
    ".pt-re-grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}" +
    ".pt-re-card select{width:100%;min-height:40px;border-radius:10px;border:1px solid var(--line);background:var(--navy);color:var(--text);padding:0 10px}" +
    ".pt-re-metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px}" +
    ".pt-re-box{background:var(--navy);border:1px solid var(--line);border-radius:11px;padding:9px;text-align:center}" +
    ".pt-re-box b{display:block;font-size:1.05rem;color:var(--teal);font-variant-numeric:tabular-nums}" +
    ".pt-re-box span{font-size:.7rem;color:var(--muted)}" +
    ".pt-re-bar-wrap{height:7px;background:var(--navy);border:1px solid var(--line);border-radius:999px;overflow:hidden;margin-top:10px}" +
    ".pt-re-bar{height:100%;width:0%;background:var(--teal);transition:width .16s ease}" +
    ".pt-re-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}" +
    ".pt-re-actions button{min-height:36px;padding:0 12px;font-size:.8rem}" +
    "@media(max-width:560px){.pt-re-metrics{grid-template-columns:repeat(2,1fr)}.pt-re-grid2{grid-template-columns:1fr}}";
  document.head.appendChild(css);

  var card = document.createElement("div");
  card.className = "pt-re-card";
  card.id = "ptRegionalExerciseCard";
  card.innerHTML =
    '<div class="pt-re-head">' +
      '<div>' +
        '<h3 style="margin:0;font-size:1rem;color:var(--teal)">Regional Exercise Precision</h3>' +
        '<p class="small" style="margin:2px 0 0">Plane-aware ROM, visibility gate &amp; compensation alerts</p>' +
      '</div>' +
      '<span class="pt-re-tag" id="ptReBadge">Ready</span>' +
    '</div>' +
    '<div class="pt-re-grid2">' +
      '<select id="ptReRegion">' +
        Object.keys(REGIONS).map(function (k) {
          return '<option value="' + k + '">' + REGIONS[k].label + '</option>';
        }).join("") +
      '</select>' +
      '<select id="ptReMode"></select>' +
    '</div>' +
    '<div class="pt-re-metrics">' +
      '<div class="pt-re-box"><b id="ptReLeft">—</b><span>Left</span></div>' +
      '<div class="pt-re-box"><b id="ptReRight">—</b><span>Right</span></div>' +
      '<div class="pt-re-box"><b id="ptRePeak">—</b><span>Peak ROM</span></div>' +
      '<div class="pt-re-box"><b id="ptReSym">—</b><span>L/R Diff</span></div>' +
    '</div>' +
    '<div class="pt-re-bar-wrap"><div class="pt-re-bar" id="ptReBar"></div></div>' +
    '<p class="small" id="ptReAlert" style="margin-top:8px">Align full region in frame to begin.</p>' +
    '<div class="pt-re-actions">' +
      '<button type="button" id="ptReTrialBtn">Log Trial</button>' +
      '<button type="button" id="ptReResetBtn">Reset</button>' +
      '<button type="button" class="main" id="ptReSaveBtn">Save Regional Exercise</button>' +
    '</div>';

  function mount() {
    var regPanel = document.getElementById("ptRegPanel");
    var target = (regPanel && regPanel.offsetParent !== null)
      ? regPanel
      : (document.getElementById("exSec") || document.querySelector("#exerciseTab, .wrap"));
    if (target && !target.contains(card)) {
      target.appendChild(card);
    }
  }

  var regSel = card.querySelector("#ptReRegion");
  var modeSel = card.querySelector("#ptReMode");
  var badgeEl = card.querySelector("#ptReBadge");
  var leftEl = card.querySelector("#ptReLeft");
  var rightEl = card.querySelector("#ptReRight");
  var peakEl = card.querySelector("#ptRePeak");
  var symEl = card.querySelector("#ptReSym");
  var barEl = card.querySelector("#ptReBar");
  var alertEl = card.querySelector("#ptReAlert");

  var peakStore = {};
  var trialStore = {};

  function keyFor() {
    return regSel.value + ":" + modeSel.value;
  }

  function populateModes() {
    var cfg = REGIONS[regSel.value] || REGIONS.shoulder;
    modeSel.innerHTML = cfg.modes.map(function (m) {
      return '<option value="' + m.id + '">' + m.name + '</option>';
    }).join("");
    syncReadout();
  }

  function syncReadout() {
    var k = keyFor();
    var p = peakStore[k];
    peakEl.textContent = (p === undefined || p === null) ? "—" : (p + "°");
    barEl.style.width = "0%";
  }

  regSel.addEventListener("change", populateModes);
  modeSel.addEventListener("change", syncReadout);

  card.querySelector("#ptReResetBtn").addEventListener("click", function () {
    var k = keyFor();
    peakStore[k] = null;
    trialStore[k] = [];
    syncReadout();
    badgeEl.textContent = "Reset";
    badgeEl.className = "pt-re-tag";
  });

  card.querySelector("#ptReTrialBtn").addEventListener("click", function () {
    var k = keyFor();
    var p = peakStore[k];
    if (p === undefined || p === null) {
      alertEl.textContent = "Capture a movement peak before logging a trial.";
      return;
    }
    trialStore[k] = (trialStore[k] || []).concat(p);
    alertEl.textContent = "Logged Trial " + trialStore[k].length + " (" + p + "°) for " + REGIONS[regSel.value].label + ".";
  });

  card.querySelector("#ptReSaveBtn").addEventListener("click", function () {
    var k = keyFor();
    var regCfg = REGIONS[regSel.value] || REGIONS.shoulder;
    var modeCfg = regCfg.modes.find(function (m) { return m.id === modeSel.value; }) || regCfg.modes[0];
    var peakVal = peakStore[k] != null ? peakStore[k] : 0;
    var symNum = parseInt(symEl.textContent, 10);

    var entry = {
      exercise: regCfg.label + " — " + modeCfg.name,
      category: "Regional Exercise",
      reps: (trialStore[k] && trialStore[k].length ? trialStore[k].length : 1) + " trial(s)",
      peakAngle: peakVal + "°",
      formScore: !isNaN(symNum) ? Math.max(55, 100 - symNum) : 90,
      regionalMotion: {
        region: regSel.value,
        subMode: modeCfg.id,
        peakRom: peakVal,
        symmetryDiff: !isNaN(symNum) ? symNum : null,
        trials: trialStore[k] || []
      },
      date: new Date().toLocaleDateString(),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };

    try {
      var list = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      list.unshift(entry);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
      window.dispatchEvent(new CustomEvent("physiotrack:saved", { detail: entry }));
      alertEl.textContent = "✓ Saved " + entry.exercise + " (Peak " + peakVal + "°).";
    } catch (e) {}
  });

  function visible(pt) {
    return pt && (typeof pt.visibility !== "number" || pt.visibility >= MIN_VISIBILITY);
  }

  function angle3(a, b, c) {
    if (!visible(a) || !visible(b) || !visible(c)) return null;
    var abx = a.x - b.x, aby = a.y - b.y;
    var cbx = c.x - b.x, cby = c.y - b.y;
    var m1 = Math.hypot(abx, aby), m2 = Math.hypot(cbx, cby);
    if (!m1 || !m2) return null;
    return Math.round((Math.acos(Math.max(-1, Math.min(1, (abx * cbx + aby * cby) / (m1 * m2)))) * 180) / Math.PI);
  }

  function tiltDeg(p1, p2) {
    if (!visible(p1) || !visible(p2)) return null;
    return Math.round((Math.atan2(Math.abs(p2.x - p1.x), Math.max(0.001, Math.abs(p1.y - p2.y))) * 180) / Math.PI);
  }

  function detectTrunkCompensation(lm) {
    if (!visible(lm[11]) || !visible(lm[12]) || !visible(lm[23]) || !visible(lm[24])) return "";
    var midHip = { x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2 };
    var midSh = { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2 };
    var lean = tiltDeg(midHip, midSh);
    if (lean !== null && lean > 18) return "Trunk lean detected (" + lean + "°)";
    return "";
  }

  populateModes();

  setInterval(function () {
    mount();
    var lm = window.PT_normalizedLandmarks || window.latestPoseLandmarks || window.poseLandmarks;
    if (!Array.isArray(lm) || lm.length < 29) return;

    var reg = regSel.value;
    var mode = modeSel.value;
    var regCfg = REGIONS[reg] || REGIONS.shoulder;
    var modeCfg = regCfg.modes.find(function (m) { return m.id === mode; }) || regCfg.modes[0];

    var lVal = null, rVal = null;
    if (reg === "shoulder") {
      lVal = angle3(lm[13], lm[11], lm[23]);
      rVal = angle3(lm[14], lm[12], lm[24]);
    } else if (reg === "elbow") {
      lVal = angle3(lm[11], lm[13], lm[15]);
      rVal = angle3(lm[12], lm[14], lm[16]);
    } else if (reg === "hip") {
      var lh = angle3(lm[11], lm[23], lm[25]);
      var rh = angle3(lm[12], lm[24], lm[26]);
      lVal = lh !== null ? Math.abs(175 - lh) : null;
      rVal = rh !== null ? Math.abs(175 - rh) : null;
    } else if (reg === "knee") {
      lVal = angle3(lm[23], lm[25], lm[27]);
      rVal = angle3(lm[24], lm[26], lm[28]);
    } else if (reg === "trunk") {
      var t = tiltDeg(
        { x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2, visibility: Math.min(lm[23].visibility || 1, lm[24].visibility || 1) },
        { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2, visibility: Math.min(lm[11].visibility || 1, lm[12].visibility || 1) }
      );
      lVal = rVal = t;
    } else if (reg === "neck") {
      var eL = lm[7] || lm[2], eR = lm[8] || lm[5];
      var n = tiltDeg(
        { x: (lm[11].x + lm[12].x) / 2, y: (lm[11].y + lm[12].y) / 2, visibility: Math.min(lm[11].visibility || 1, lm[12].visibility || 1) },
        { x: (eL.x + eR.x) / 2, y: (eL.y + eR.y) / 2, visibility: Math.min(eL.visibility || 1, eR.visibility || 1) }
      );
      lVal = rVal = n;
    }

    if (lVal === null || rVal === null) {
      badgeEl.textContent = "Low Visibility";
      badgeEl.className = "pt-re-tag warn";
      return;
    }

    var activeVal = modeCfg.higherIsBetter ? Math.max(lVal, rVal) : Math.min(lVal, rVal);
    var symDiff = Math.abs(lVal - rVal);
    var k = keyFor();
    var prev = peakStore[k];
    var peak = (prev === undefined || prev === null)
      ? activeVal
      : (modeCfg.higherIsBetter ? Math.max(prev, activeVal) : Math.min(prev, activeVal));
    peakStore[k] = peak;

    leftEl.textContent = lVal + "°";
    rightEl.textContent = rVal + "°";
    peakEl.textContent = peak + "°";
    symEl.textContent = symDiff + "°";

    var pct = modeCfg.higherIsBetter
      ? Math.max(0, Math.min(100, Math.round((peak / modeCfg.targetDeg) * 100)))
      : Math.max(0, Math.min(100, Math.round(((170 - peak) / Math.max(10, 170 - modeCfg.targetDeg)) * 100)));
    barEl.style.width = pct + "%";

    var comp = (reg === "shoulder" || reg === "hip") ? detectTrunkCompensation(lm) : "";
    if (comp) {
      badgeEl.textContent = "Compensation";
      badgeEl.className = "pt-re-tag warn";
      alertEl.textContent = comp + " — keep torso upright for a clean ROM read.";
    } else if (symDiff >= 15) {
      badgeEl.textContent = "Asymmetry " + symDiff + "°";
      badgeEl.className = "pt-re-tag warn";
      alertEl.textContent = "Left/right difference is above 15°; compare sides carefully.";
    } else {
      badgeEl.textContent = pct + "% Target";
      badgeEl.className = "pt-re-tag";
      alertEl.textContent = "Tracking " + modeCfg.name + " smoothly.";
    }
  }, 120);
})();
